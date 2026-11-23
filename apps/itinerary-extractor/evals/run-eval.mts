// Eval на извличането: пуска всеки пример и сравнява с очакваните стойности.
//
//   pnpm evals               → Haiku, по 1 път
//   pnpm evals sonnet        → Sonnet
//   pnpm evals all           → Haiku и Sonnet + сравнение
//   pnpm evals all 3         → всеки пример по 3 пъти (за стабилност)

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extractItinerary, MODELS, type ModelKey } from '../lib/extract';
import { checkItinerary } from '../lib/checks';
import { cases } from './cases';
import { runAssertions, type AssertionResult } from './assert';

const arg = process.argv[2] ?? 'haiku';
const runs = Number(process.argv[3] ?? 1);
const models: ModelKey[] = arg === 'all' ? ['haiku', 'sonnet'] : [arg as ModelKey];
for (const m of models) {
  if (!(m in MODELS)) throw new Error(`Непознат модел "${m}". Избери: haiku, sonnet, all`);
}

type CaseRun = {
  file: string;
  run: number;
  passed: number;
  total: number;
  failures: AssertionResult[];
  costUsd: number;
  ms: number;
  attempts: number;
  error?: string;
};

type ModelSummary = {
  model: ModelKey;
  passed: number;
  total: number;
  perfect: string; // колко пускания са минали 100%
  costPerCase: string;
  avgSeconds: string;
  retries: number; // колко пъти е трябвал повторен опит
};

const summaries: ModelSummary[] = [];
const details: Record<string, CaseRun[]> = {};

for (const model of models) {
  console.log(`\n========== ${model} (${MODELS[model]}) ==========`);
  const caseRuns: CaseRun[] = [];

  for (const { file, expect } of cases) {
    const text = await readFile(`samples/${file}`, 'utf-8');

    for (let run = 1; run <= runs; run++) {
      try {
        const r = await extractItinerary(text, model);
        const warnings = checkItinerary(r.itinerary)
          .filter((i) => i.severity === 'warning')
          .map((i) => i.message);
        const results = runAssertions(r.itinerary, warnings, expect);
        const failures = results.filter((x) => !x.pass);

        caseRuns.push({
          file,
          run,
          passed: results.length - failures.length,
          total: results.length,
          failures,
          costUsd: r.costUsd,
          ms: r.ms,
          attempts: r.attempts,
        });

        const icon = failures.length === 0 ? '✓' : '✗';
        const runLabel = runs > 1 ? ` #${run}` : '';
        console.log(
          `${icon} ${(file + runLabel).padEnd(34)} ${String(results.length - failures.length).padStart(2)}/${results.length}   $${r.costUsd.toFixed(4)}   ${(r.ms / 1000).toFixed(1)} s   опити: ${r.attempts}`,
        );
        for (const f of failures) {
          console.log(`    ✗ ${f.name}: очаквано ${JSON.stringify(f.expected)}, получено ${JSON.stringify(f.got)}`);
        }
      } catch (e) {
        // Грешка при извличането (претоварване, невалиден обект) = 0 точки
        const total = runAssertions(
          { tripName: '', travelers: [], startDate: '', endDate: '', segments: [], ignoredContent: [] },
          [],
          expect,
        ).length;
        const message = e instanceof Error ? e.message : String(e);
        caseRuns.push({ file, run, passed: 0, total, failures: [], costUsd: 0, ms: 0, attempts: 0, error: message });
        console.log(`✗ ${file.padEnd(34)} ГРЕШКА: ${message.slice(0, 120)}`);
      }
    }
  }

  const ok = caseRuns.filter((c) => !c.error);
  const passed = caseRuns.reduce((s, c) => s + c.passed, 0);
  const total = caseRuns.reduce((s, c) => s + c.total, 0);
  const cost = ok.reduce((s, c) => s + c.costUsd, 0);
  const ms = ok.reduce((s, c) => s + c.ms, 0);

  summaries.push({
    model,
    passed,
    total,
    perfect: `${caseRuns.filter((c) => c.passed === c.total).length}/${caseRuns.length}`,
    costPerCase: `$${(cost / Math.max(ok.length, 1)).toFixed(4)}`,
    avgSeconds: (ms / Math.max(ok.length, 1) / 1000).toFixed(1),
    retries: ok.filter((c) => c.attempts > 1).length,
  });
  details[model] = caseRuns;
}

// ---------- Обобщение ----------

console.log('\n========== Обобщение ==========');
console.table(
  summaries.map((s) => ({
    модел: s.model,
    точност: `${Math.round((s.passed / s.total) * 100)}% (${s.passed}/${s.total})`,
    'без грешка': s.perfect,
    'цена/пример': s.costPerCase,
    'сек./пример': s.avgSeconds,
    'с повторен опит': s.retries,
  })),
);

// ---------- Запис: пълни детайли + таблица за README ----------

await mkdir('evals/results', { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
await writeFile(`evals/results/${stamp}-${arg}.json`, JSON.stringify(details, null, 2));

const markdown = [
  `Eval: ${cases.length} примера × ${runs} ${runs === 1 ? 'пускане' : 'пускания'}, ${new Date().toISOString().slice(0, 10)}`,
  '',
  '| Модел | Точност | Без грешка | Цена / пример | Сек. / пример |',
  '|---|---|---|---|---|',
  ...summaries.map(
    (s) =>
      `| ${s.model} | ${Math.round((s.passed / s.total) * 100)}% (${s.passed}/${s.total}) | ${s.perfect} | ${s.costPerCase} | ${s.avgSeconds} |`,
  ),
].join('\n');
await writeFile('evals/results/latest.md', markdown + '\n');

console.log(`\nДетайли → evals/results/${stamp}-${arg}.json`);
console.log('Таблица за README → evals/results/latest.md');
