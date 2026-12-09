import { anthropic } from '@ai-sdk/anthropic';
import { createTextStreamResponse, streamText, toTextStream } from 'ai';

export const maxDuration = 10;

export async function POST(req: Request) {
  // useCompletion праща { prompt: "..." }
  const { prompt } = (await req.json()) as { prompt?: unknown };
  if (typeof prompt !== 'string' || prompt.trim().length === 0) {
    return new Response('Липсва текст', { status: 400 });
  }

  const result = streamText({
    model: anthropic('claude-haiku-4-5'),
    instructions:
      'Ти си autocomplete в текстов редактор. Продължи текста на потребителя с 3 до 8 думи ' +
      'на същия език и в същия стил. Върни САМО продължението: без кавички, без обяснения ' +
      'и без да повтаряш вече написаното. Ако текстът свършва по средата на дума, допиши думата ' +
      'без интервал. Ако продължението започва с нова дума, а текстът не завършва с интервал, ' +
      'започни отговора с един интервал.',
    // Последните 1000 знака стигат за контекст и пазят токените
    prompt: `<text>${prompt.slice(-1000)}</text>`,
    maxOutputTokens: 30, // кратко = бързо и евтино
    temperature: 0.3, // предвидимо, но не съвсем еднакво
  });

  return createTextStreamResponse({
    stream: toTextStream({ stream: result.stream }),
  });
}