// Праща пример към работещия dev сървър (pnpm dev трябва да е пуснат в друг терминал).
//
//   pnpm post 01           → samples/01*.txt с Haiku
//   pnpm post 02 sonnet    → samples/02*.txt със Sonnet

import {readdir, readFile} from "node:fs/promises";

const filter = process.argv[2] ?? '01';
const model = process.argv[3] ?? 'haiku';

const file = (await readdir('samples')).find(f => f.endsWith('.txt') && f.startsWith(filter));

if (!file) {
    throw new Error(`Няма пример, започващ с "${filter}"`);
}

const text = await readFile(`samples/${file}`, 'utf-8');
console.log(`POST /api/extract  ←  ${file} (${model})\n`);

const res = await fetch('http://localhost:3000/api/extract', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text, model })
});

console.log(`HTTP ${res.status}`);
console.log(JSON.stringify(await res.json(), null, 2));