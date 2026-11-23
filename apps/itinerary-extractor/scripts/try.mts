// Пробно извличане в терминала, без UI.
//
//   pnpm try               → всички примери с Haiku
//   pnpm try 02            → само примерите, чието име започва с "02"
//   pnpm try 02 sonnet     → пример 02 със Sonnet
//   pnpm try all sonnet    → всички примери със Sonnet

import {readdir, readFile, writeFile, mkdir} from 'node:fs/promises';
import {extractItinerary, MODELS, type ModelKey} from '../lib/extract';
import type {Segment} from '../lib/schema';

console.log(process.argv);

const filter = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : '';
const model = (process.argv[3] ?? 'haiku') as ModelKey;
if (!(model in MODELS)) {
    throw new Error(`Непознат модел "${model}". Избери: ${Object.keys(MODELS).join(', ')}`);
}

// Един ред за сегмент. switch по `type` → TypeScript знае точните полета.
function describe(s: Segment): string {
    switch (s.type) {
    case 'flight':
      return `${s.departure} → ${s.arrival}   ${s.flightNumber} ${s.from.code ?? s.from.city} → ${s.to.code ?? s.to.city}`;
    case 'hotel':
      return `${s.checkIn} → ${s.checkOut}   ${s.name}, ${s.city}`;
    case 'car_rental':
      return `${s.pickUp.time} → ${s.dropOff.time}   ${s.company} (${s.pickUp.location})`;
    case 'train':
      return `${s.departure} → ${s.arrival}   ${s.trainNumber ?? s.operator} ${s.from.city} → ${s.to.city}`;
    case 'activity':
      return `${s.start}${s.end ? ` → ${s.end}` : ''}   ${s.name}, ${s.city}`;
  }
};

const files = (await readdir('samples'))
    .filter((f) => f.endsWith('.txt') && f.includes(filter))
    .sort();

if (files.length === 0) {
    throw new Error(`Няма примери, започващи с "${filter}"`);
}

await mkdir('output', { recursive: true });

for (const file of files) {
    const text = await readFile(`samples/${file}`, 'utf-8');
    console.log(`\n=== ${file} (${model}) ===`);

    const r = await extractItinerary(text, model);
    const it = r.itinerary;

    console.log(`Пътуване: ${it.tripName} (${it.startDate} → ${it.endDate})`);
    console.log(`Пътници:  ${it.travelers.join(', ') || '—'}`);
    console.log(`Сегменти (${it.segments.length}):`);

    for (const s of it.segments) {
        const unsure = s.uncertainFields.length ? `  ⚠ несигурни: ${s.uncertainFields.join(', ')}` : '';
        console.log(`  ${s.type.padEnd(11)} ${describe(s)}  [${s.confidence}]${unsure}`);
    }

    for (const i of r.issues) {
        const icon = i.severity === 'error' ? '✗' : '⚠';
        console.log(`  ${icon} ${i.segmentId ? `[${i.segmentId}] ` : ''}${i.message}`);
    }

    if (it.ignoredContent.length) {
        console.log('Игнорирано:');
        for (const item of it.ignoredContent) console.log(`  - ${item}`);
    }
    console.log(
        `Токени: ${r.inputTokens} вх. / ${r.outputTokens} изх.   Цена: $${r.costUsd.toFixed(4)}   Време: ${(r.ms / 1000).toFixed(1)} s   Опити: ${r.attempts}`,
    );

    const name = file.replace('.txt', '');
    await writeFile(`output/${name}.${model}.json`, JSON.stringify(it, null, 2));
}

console.log('\nПълните JSON-и → output/<пример>.<модел>.json');