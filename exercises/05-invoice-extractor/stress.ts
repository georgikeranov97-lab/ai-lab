import 'dotenv/config';
import {readdir, readFile} from 'node:fs/promises';
import {extractInvoice} from './extractor.js';

// pnpm tsx stress.ts      → по 20 пъти всяка фактура
// pnpm tsx stress.ts 5    → по 5 пъти (за бърза проба)

const RUNS = Number(process.argv[2] ?? 20);
const PRICE = {input: 1, output: 5}; // $ за 1M токена – провери в Pricing

const files = (await readdir('invoices')).filter((f) => f.endsWith('.txt')).sort();
console.log(`${files.length} фактури × ${RUNS} пъти = ${files.length * RUNS} извличания...\n`);

const started = Date.now();

// Фактурите вървят паралелно, а повторенията за една фактура – последователно

const rows = await Promise.all(
    files.map(async (file) => {
        const text = await readFile(`invoices/${file}`, 'utf-8');
        let firstTry = 0;
        let afterRetry = 0;
        let failed = 0;
        let apiErrors = 0;
        let inputTokens = 0;
        let outputTokens = 0;
        const totals = new Set<number>();

        for (let i = 0; i < RUNS; i++) {
            try {
                const r = await extractInvoice(text);
                inputTokens += r.inputTokens;
                outputTokens += r.outputTokens;
                if (r.errors.length > 0) failed++;
                else if (r.attempts === 1) firstTry++;
                else afterRetry++;
                if (r.invoice) totals.add(r.invoice.total);
            } catch {
                apiErrors++; // мрежа, претоварване и т.н. – не е грешка на извличането
            }
        }
        return {
            file,
            firstTry,
            afterRetry,
            failed,
            apiErrors,
            // ако тук има повече от една стойност, моделът е непоследователен
            totals: [...totals].join(' | '),
            costUsd: ((inputTokens * PRICE.input + outputTokens * PRICE.output) / 1_000_000).toFixed(4),
        };
    }),
);

console.table(rows);
 
const sum = (key: 'firstTry' | 'afterRetry' | 'failed' | 'apiErrors') => rows.reduce((s, r) => s + r[key], 0);
const ok = sum('firstTry') + sum('afterRetry');
const attempted = files.length * RUNS - sum('apiErrors');
 
console.log(`\nУспешни: ${ok}/${attempted}`);
console.log(`  от първия опит:      ${sum('firstTry')}`);
console.log(`  след повторен опит:  ${sum('afterRetry')}`);
console.log(`Неуспешни:             ${sum('failed')}`);
console.log(`API грешки:            ${sum('apiErrors')}`);
console.log(`Време: ${((Date.now() - started) / 1000).toFixed(1)} s`);