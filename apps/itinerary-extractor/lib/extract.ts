import { generateText, Output, NoObjectGeneratedError, type ModelMessage } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import { Itinerary } from './schema';
import { INSTRUCTIONS } from './prompt';
import { checkItinerary, type Issue } from './checks';
import { sortSegments, segmentStart, segmentEnd } from './timeline';

export const MODELS = {
  haiku: 'claude-haiku-4-5',
  sonnet: 'claude-sonnet-5-5',
} as const;
export type ModelKey = keyof typeof MODELS;

// $ за 1M токена – провери актуалните цени в Pricing на Anthropic
const PRICES: Record<ModelKey, { input: number; output: number }> = {
  haiku: { input: 1, output: 5 },
  sonnet: { input: 2, output: 10 },
};

// ---------- Как всеки модел връща структуриран изход ----------
//
// Схемата ни (union от 5 вида сегменти) е твърде голяма за строгия режим
// (outputFormat) → „The compiled grammar is too large“. Затова:
//
// - haiku:  'jsonTool' – JSON като аргумент на принудително извикан tool,
//           без компилирана граматика. SDK-то валидира със Zod.
// - sonnet: 'prompt'   – Sonnet 5.5 не приема принудително извикване на tool,
//           затова SDK-то тихо се връща към строгия режим и пак пада.
//           Искаме JSON чрез инструкциите и валидираме сами със Zod.
type Strategy = 'jsonTool' | 'prompt';
const STRATEGY: Record<ModelKey, Strategy> = {
  haiku: 'jsonTool',
  sonnet: 'prompt',
};

// Sonnet 5.5 не поддържа temperature (SDK-то я маха с предупреждение)
const SAMPLING: Record<ModelKey, { temperature?: number }> = {
  haiku: { temperature: 0 },
  sonnet: {},
};

// JSON Schema, генерирана от същата Zod схема – включва и описанията от .describe()
const PROMPT_INSTRUCTIONS = `${INSTRUCTIONS}

<output_format>
Върни САМО един JSON обект – без markdown, без \`\`\` и без обяснения преди или след него.
Обектът трябва да отговаря точно на тази JSON Schema:
${JSON.stringify(z.toJSONSchema(Itinerary))}
</output_format>`;

/** Взима JSON от текст, дори ако моделът го е обвил в ```json … ``` */
export function parseJsonText(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end <= start) return undefined;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return undefined;
  }
}

type Attempt =
  | { ok: true; output: Itinerary; inputTokens: number; outputTokens: number }
  | { ok: false; feedback: ModelMessage[]; inputTokens: number; outputTokens: number };

/** Едно извикване на модела според стратегията му */
async function callModel(model: ModelKey, messages: ModelMessage[]): Promise<Attempt> {
  if (STRATEGY[model] === 'jsonTool') {
    try {
      const result = await generateText({
        model: anthropic(MODELS[model]),
        ...SAMPLING[model],
        instructions: INSTRUCTIONS,
        messages,
        output: Output.object({ schema: Itinerary }),
        providerOptions: { anthropic: { structuredOutputMode: 'jsonTool' } },
      });
      return {
        ok: true,
        output: result.output,
        inputTokens: result.usage.inputTokens ?? 0,
        outputTokens: result.usage.outputTokens ?? 0,
      };
    } catch (error) {
      // Невалиден обект → нов опит. Всичко друго (мрежа, ключ) → нагоре.
      if (!NoObjectGeneratedError.isInstance(error)) throw error;
      return {
        ok: false,
        feedback: [],
        inputTokens: error.usage?.inputTokens ?? 0,
        outputTokens: error.usage?.outputTokens ?? 0,
      };
    }
  }

  // STRATEGY === 'prompt'
  const result = await generateText({
    model: anthropic(MODELS[model]),
    ...SAMPLING[model],
    instructions: PROMPT_INSTRUCTIONS,
    messages,
  });
  const inputTokens = result.usage.inputTokens ?? 0;
  const outputTokens = result.usage.outputTokens ?? 0;

  const parsed = Itinerary.safeParse(parseJsonText(result.text));
  if (parsed.success) return { ok: true, output: parsed.data, inputTokens, outputTokens };

  // Връщаме на модела точно какво не е наред – като retry-я в упражнение 3
  return {
    ok: false,
    feedback: [
      { role: 'assistant', content: result.text },
      {
        role: 'user',
        content: `Отговорът не е валиден JSON по схемата:
${z.prettifyError(parsed.error)}

Върни отново целия маршрут – само JSON обекта, поправен.`,
      },
    ],
    inputTokens,
    outputTokens,
  };
}

// ---------- Изчисления в кода ----------

// Датите на пътуването се смятат от сегментите – не ги оставяме на модела.
// Иначе при нощен полет той слага датата на излитане, а не на кацане.
function tripDates(itinerary: Itinerary): Pick<Itinerary, 'startDate' | 'endDate'> {
  const { segments } = itinerary;
  if (segments.length === 0) {
    return { startDate: itinerary.startDate, endDate: itinerary.endDate };
  }
  const starts = segments.map((s) => segmentStart(s).slice(0, 10)).sort();
  const ends = segments.map((s) => (segmentEnd(s) ?? segmentStart(s)).slice(0, 10)).sort();
  return { startDate: starts[0], endDate: ends[ends.length - 1] };
}

// ---------- Главната функция ----------

const MAX_ATTEMPTS = 3;

export type ExtractResult = {
  itinerary: Itinerary;
  issues: Issue[]; // грешки (ако не са поправени и след последния опит) и предупреждения
  model: ModelKey;
  attempts: number;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  ms: number;
};

export async function extractItinerary(
  emailsText: string,
  model: ModelKey = 'haiku',
): Promise<ExtractResult> {
  const started = Date.now();
  let inputTokens = 0;
  let outputTokens = 0;

  // Разговорът расте при всеки опит: моделът вижда предишния си отговор и грешките в него
  const messages: ModelMessage[] = [
    { role: 'user', content: `<emails>\n${emailsText}\n</emails>` },
  ];

  const finish = (itinerary: Itinerary, issues: Issue[], attempts: number): ExtractResult => {
    const price = PRICES[model];
    return {
      itinerary,
      issues,
      model,
      attempts,
      inputTokens,
      outputTokens,
      costUsd: (inputTokens * price.input + outputTokens * price.output) / 1_000_000,
      ms: Date.now() - started,
    };
  };

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const result = await callModel(model, messages);
    inputTokens += result.inputTokens;
    outputTokens += result.outputTokens;

    if (!result.ok) {
      messages.push(...result.feedback);
      continue;
    }

    // Подреждане и датите на пътуването – в кода, не от модела
    const sorted: Itinerary = { ...result.output, segments: sortSegments(result.output.segments) };
    const itinerary: Itinerary = { ...sorted, ...tripDates(sorted) };

    const issues = checkItinerary(itinerary);
    const errors = issues.filter((i) => i.severity === 'error');

    // Без грешки, или опитите свършиха → връщаме каквото имаме (UI-ят ще покаже грешките)
    if (errors.length === 0 || attempt === MAX_ATTEMPTS) {
      return finish(itinerary, issues, attempt);
    }

    // Има грешки → връщаме ги на модела и опитваме пак.
    // Предупрежденията НЕ ги пращаме: те може да са верни (напр. нощ при приятели).
    messages.push(
      { role: 'assistant', content: JSON.stringify(result.output) },
      {
        role: 'user',
        content: `Проверката на маршрута намери грешки:
${errors.map((e) => `- ${e.segmentId ? `[${e.segmentId}] ` : ''}${e.message}`).join('\n')}

Прочети имейлите отново и върни целия коригиран маршрут. Поправи само грешките; останалото остави както е.`,
      },
    );
  }

  throw new NoObjectGeneratedError({
    message: `Моделът не върна валиден маршрут след ${MAX_ATTEMPTS} опита.`,
    text: undefined,
    response: { id: '', timestamp: new Date(), modelId: MODELS[model] },
    usage: {
      inputTokens,
      outputTokens,
      totalTokens: inputTokens + outputTokens,
      inputTokenDetails: { noCacheTokens: undefined, cacheReadTokens: undefined, cacheWriteTokens: undefined },
      outputTokenDetails: { textTokens: undefined, reasoningTokens: undefined },
    },
    finishReason: 'error',
  });
}