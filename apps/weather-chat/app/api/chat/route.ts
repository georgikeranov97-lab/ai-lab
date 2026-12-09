import { anthropic } from '@ai-sdk/anthropic';
import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
  type UIMessage,
} from 'ai';
import { loadChat, saveChat } from '@/lib/chat-store';
import { tools } from '@/lib/tools';

export const maxDuration = 30;

export async function POST(req: Request) {
  const { message, id }: { message: UIMessage; id: string } = await req.json();

  const stored = await loadChat(id);
  const index = stored.findIndex((m) => m.id === message.id);
  const history = index === -1 ? stored : stored.slice(0, index);

  // НОВО: подаваме tools, за да се валидират и tool частите в историята
  const messages = await validateUIMessages({ messages: [...history, message], tools });

  const result = streamText({
    model: anthropic('claude-haiku-4-5'),
    instructions:
      'Ти си приятелски асистент за времето и пътуванията из Испания и България. ' +
      'Отговаряй на български, кратко и ясно. Никога не измисляй числа за времето. ' +
      'Имаш два източника: ' +
      '(1) getStationObservation – РЕАЛНО ИЗМЕРЕНИ стойности от станциите на потребителя; ' +
      '(2) showWeather – данни от числен модел и прогноза за всеки град. ' +
      'За „сега“ на място, където има станция, предпочитай станцията. За прогноза ползвай showWeather. ' +
      'Когато сравняваш двата източника, казвай ясно кое е измерено и кое е моделно. ' +
      'Картите се показват автоматично – не повтаряй всички числа, добави 1–2 изречения коментар и съвет.',
    messages: await convertToModelMessages(messages),
    tools, // НОВО
    stopWhen: isStepCount(5), // НОВО: позволява стъпка „tool → отговор“
  });

  result.consumeStream();

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      generateMessageId: createIdGenerator({ prefix: 'msg', size: 16 }),
      onEnd: async ({ messages }) => {
        await saveChat({ id, messages });
      },
    }),
  });
}