import 'dotenv/config';
import {generateText} from 'ai';
import {anthropic} from '@ai-sdk/anthropic';

// Дълъг system prompt. Кешът работи само над определена дължина,
// затова го правим умишлено дълъг.
const longRules = 'Правило: отговаряй кратко, учтиво и точно. '.repeat(800);

const questions = [
  'Кое е най-високото място в Испания?',
  'Коя е най-дългата река в Испания?',
  'Колко автономни области има Испания?',
];

for (const [i, question] of questions.entries()) {

    const result = await generateText({
        model: anthropic('claude-haiku-4-5'),
        instructions: {
            role: 'system',
            content: longRules,
            providerOptions: {
                anthropic: {
                    cacheControl: { type: 'ephemeral'}
                },
            }, // ако се изтрие providerOptions, кешът няма да работи
        },
        messages: [
            {
                role: 'user',
                content: question
            }
        ]
    });

    console.log(`\n=== Заявка ${i + 1}: ${question} ===`);
    console.log('Отговор:', result.text);
    console.log('usage:', result.usage);
    console.log('anthropic', result.providerMetadata?.anthropic);
};