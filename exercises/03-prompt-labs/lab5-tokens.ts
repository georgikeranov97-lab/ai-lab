import 'dotenv/config';
import {generateText, Output} from 'ai';
import {anthropic} from '@ai-sdk/anthropic';

const longRules = 'Правило: отговаряй кратко и учтиво. '.repeat(400);

for (let i = 1; i <= 2; i++) {
    const {usage} = await generateText({
        model: anthropic('claude-haiku-4-5'),
        system: longRules,
        prompt: 'Кое е най-високото място в Испания?',
    });
    console.log(`Заявка ${i}:`, usage);
}