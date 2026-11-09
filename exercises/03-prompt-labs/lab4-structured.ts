import 'dotenv/config';
import {generateText, Output} from 'ai';
import {anthropic} from '@ai-sdk/anthropic';
import {z} from 'zod';

const TripSchema = z.object({
    city: z.string(),
    country: z.string(),
    bestMonths: z
        .array(z.string())
        .describe('Най-подходящите месеци за посещение, на български'),
    budget: z
        .enum(['нисък', 'среден', 'висок']),
        // .describe('Типичен бюджет за турист'),
    mustSee: z
        .array(z.string())
        .max(3)
        .describe('До 3 забележителности, които не бива да се пропускат'),
    rainyDayTip: z
        .string()
        .nullable()
        .describe('Какво да се прави при дъжд; null ако не е приложимо')
});

const {output} = await generateText({
    model: anthropic('claude-haiku-4-5'),
    output: Output.object({schema: TripSchema}),
    prompt: 'Опиши Гранада като туристическа дестинация.'
});

console.log(output);
console.log('\nБюджетът е:', output.budget); // TypeScript знае точния тип!