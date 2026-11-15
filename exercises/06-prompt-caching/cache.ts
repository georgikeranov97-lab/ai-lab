import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { generateText, type LanguageModelUsage, type SystemModelMessage } from 'ai';
import { anthropic } from '@ai-sdk/anthropic';

const MODEL = 'claude-haiku-4-5';
// Под този брой токени Haiku 4.5 НЕ кешира – без грешка, просто тихо пропуска.
const MIN_CACHE_TOKENS = 4096;
// $ за 1M токена за Haiku 4.5 (кеш за 5 минути) – провери в Pricing
const PRICE = { input: 1, cacheWrite: 1.25, cacheRead: 0.1, output: 5 };

const handbook = await readFile('knowledge.md', 'utf-8');

// Дългият system prompt: еднакъв при всяка заявка → идеален за кеширане
const SYSTEM = `Ти си асистентът на туристическа агенция Viaje Sol. Отговаряй на въпросите на клиентите само въз основа на наръчника по-долу.
Отговаряй на български с 2–3 кратки изречения. Ако отговорът го няма в наръчника, кажи, че служител ще се свърже с клиента.

<handbook>
${handbook}
</handbook>`;

// Различни въпроси – само тази част се сменя между заявките
const QUESTIONS = [
  'Какво е времето в Севиля през юли и какво препоръчвате?',
  'До кога мога да откажа пътуване без голяма неустойка?',
  'Валидна ли е ЕЗОК на Канарските острови?',
  'Какво да облека за Гранада и Сиера Невада през март?',
  'Мога ли да платя пакет от 2000 € на вноски?',
];

// Отделяме входните токени на трите вида, защото се таксуват различно
function breakdown(usage: LanguageModelUsage) {
  const read = usage.inputTokenDetails.cacheReadTokens ?? 0;
  const write = usage.inputTokenDetails.cacheWriteTokens ?? 0;
  const noCache =
    usage.inputTokenDetails.noCacheTokens ?? (usage.inputTokens ?? 0) - read - write;
  const output = usage.outputTokens ?? 0;
  const usd =
    (noCache * PRICE.input +
      write * PRICE.cacheWrite +
      read * PRICE.cacheRead +
      output * PRICE.output) /
    1_000_000;
  return { noCache, write, read, output, usd };
}

async function runSeries(useCache: boolean) {
  const rows = [];

  for (const [i, question] of QUESTIONS.entries()) {
    // В AI SDK 7 system съобщението отива в `instructions`, не в `messages`
    const instructions: SystemModelMessage = {
      role: 'system',
      content: SYSTEM,
      // Единствената разлика между двата опита е този ред:
      // „кеширай всичко до тук включително“
      ...(useCache && {
        providerOptions: { anthropic: { cacheControl: { type: 'ephemeral' } } },
      }),
    };

    const started = Date.now();
    const { usage, text } = await generateText({
      model: anthropic(MODEL),
      temperature: 0,
      maxOutputTokens: 300,
      instructions,
      prompt: question,
    });
    const ms = Date.now() - started;
    const b = breakdown(usage);

    // При първата заявка проверяваме дали prompt-ът изобщо е над минимума
    if (i === 0 && !useCache && (usage.inputTokens ?? 0) < MIN_CACHE_TOKENS) {
      console.warn(
        `⚠ Prompt-ът е само ${usage.inputTokens} токена – под минимума ${MIN_CACHE_TOKENS} за ${MODEL}. Кешът няма да се активира. Удължи knowledge.md.\n`,
      );
    }
    if (i === 0) console.log(`Примерен отговор: ${text}\n`);

    rows.push({
      '#': i + 1,
      noCache: b.noCache,
      cacheWrite: b.write,
      cacheRead: b.read,
      output: b.output,
      costUsd: b.usd.toFixed(5),
      ms,
    });
  }

  return rows;
}

const total = (rows: { costUsd: string }[]) =>
  rows.reduce((s, r) => s + Number(r.costUsd), 0);
const avgMs = (rows: { ms: number }[]) =>
  Math.round(rows.reduce((s, r) => s + r.ms, 0) / rows.length);

console.log('=== Без кеш ===');
const withoutCache = await runSeries(false);
console.table(withoutCache);

console.log('=== С кеш ===');
const withCache = await runSeries(true);
console.table(withCache);

if (withCache.every((r) => r.cacheWrite === 0 && r.cacheRead === 0)) {
  console.warn('⚠ Няма нито запис, нито четене от кеша – провери дължината на prompt-а.');
}

const before = total(withoutCache);
const after = total(withCache);

console.log('\n=== Обобщение ===');
console.log(`Без кеш: $${before.toFixed(5)}   средно ${avgMs(withoutCache)} ms на заявка`);
console.log(`С кеш:   $${after.toFixed(5)}   средно ${avgMs(withCache)} ms на заявка`);
console.log(`Спестено: ${Math.round((1 - after / before) * 100)}%`);