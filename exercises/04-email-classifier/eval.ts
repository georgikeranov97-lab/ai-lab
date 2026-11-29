import 'dotenv/config';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {generateText, Output} from 'ai';
import {anthropic} from '@ai-sdk/anthropic';
import {EmailClassification, type Email, type Label } from './schema.js';
import {PROMPTS, type PromptVersion } from './prompts.js';

const MODEL = 'claude-haiku-4-5';
const PRICE = {input: 1, output: 5};
const FIELDS = ['category', 'urgency', 'sentiment'] as const;

const emails: Email[] = JSON.parse(await readFile('./emails.json', 'utf-8'));
const labels: Label[] = JSON.parse(await readFile('./labels.json', 'utf-8'));
const labelById = new Map(labels.map((l) => [l.id, l]));

const only = process.argv[2];
const versions = (Object.keys(PROMPTS) as PromptVersion[]).filter(
    (v) => !only || v === only,
);

await mkdir('runs', {recursive: true});
const summary = [];

for (const version of versions) {

    const {system, buildPrompt} = PROMPTS[version];
    const correct = {category: 0, urgency: 0, sentiment: 0};
    const mistakes = [] as any;
    let inputTokens = 0;
    let outputTokens = 0;
    const started = Date.now();

    console.log(`\n=== ${version} ===`);

    for (const email of emails) {
        const label = labelById.get(email.id);
        if (!label) throw new Error(`Няма етикет за ${email.id} в labels.json`);

        const { output, usage } = await generateText({
            model: anthropic(MODEL),
            temperature: 0,
            system,
            prompt: buildPrompt(email),
            output: Output.object({ schema: EmailClassification }),
        });

        inputTokens += usage.inputTokens ?? 0;
        outputTokens += usage.outputTokens ?? 0;
    
        // Сравняваме всяко поле с ръчния етикет
        const marks = FIELDS.map((field) => {
        if (output[field] === label[field]) {
            correct[field]++;
            return '✓';
        }
        mistakes.push({
            id: email.id,
            field,
            expected: label[field],
            got: output[field],
            reason: output.reason,
        });
        return '✗';
        });
    
        console.log(`${email.id}  ${marks.join(' ')}`);
    }

    const n = emails.length;
    const cost = (inputTokens * PRICE.input + outputTokens * PRICE.output) / 1_000_000;
    const allCorrect = correct.category + correct.urgency + correct.sentiment;
    
    summary.push({
        version,
        category: `${correct.category}/${n}`,
        urgency: `${correct.urgency}/${n}`,
        sentiment: `${correct.sentiment}/${n}`,
        total: `${Math.round((allCorrect / (n * 3)) * 100)}%`,
        inputTokens,
        outputTokens,
        costUsd: cost.toFixed(4),
        seconds: ((Date.now() - started) / 1000).toFixed(1),
    });
    
    await writeFile(`runs/${version}-mistakes.json`, JSON.stringify(mistakes, null, 2));
    
}

console.log('\n');
console.table(summary);
 
// Същата таблица като CSV (отваря се в Excel / Numbers)
const header = Object.keys(summary[0]).join(',');
const rows = summary.map((row) => Object.values(row).join(','));
await writeFile('eval-summary.csv', [header, ...rows].join('\n'));
 
console.log('Грешките по версии → runs/<версия>-mistakes.json');
console.log('Обобщение → eval-summary.csv');