import {anthropic} from '@ai-sdk/anthropic';
import {
    convertToModelMessages,
    createUIMessageStreamResponse,
    streamText,
    toUIMessageStream,
    type UIMessage,
} from 'ai';

// Позволява стрийм до 30 секунди (важно при деплой във Vercel)
export const maxDuration = 30;

export async function POST(req: Request) {

    // useChat изпраща целия разговор като UIMessage[]

    const {messages}: {messages: UIMessage[]} = await req.json();

    const INSTRUCTIONS = 'Ти си приятелски асистент за времето и пътуванията из Испания. ' +
      'Отговаряй на български, кратко и ясно. Използвай Markdown (списъци, таблици), когато помага.';

    const result = streamText({
        model: anthropic('claude-haiku-4-5'),
        instructions: INSTRUCTIONS,
        messages: await convertToModelMessages(messages),
    });

    return createUIMessageStreamResponse({
        stream: toUIMessageStream({stream: result.stream}),
    });
}