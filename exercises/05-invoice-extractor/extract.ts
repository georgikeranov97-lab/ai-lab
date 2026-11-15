import 'dotenv/config';
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { extractInvoice } from './extractor.js';
 
const files = (await readdir('invoices')).filter((f) => f.endsWith('.txt')).sort();
await mkdir('output', { recursive: true });
 
for (const file of files) {
  const text = await readFile(`invoices/${file}`, 'utf-8');
  const result = await extractInvoice(text);
 
  const name = file.replace('.txt', '');
  await writeFile(`output/${name}.json`, JSON.stringify(result.invoice, null, 2));
 
  const status = result.errors.length === 0 ? '✓' : '✗';
  console.log(
    `${status} ${file.padEnd(30)} опити: ${result.attempts}   total: ${result.invoice?.total ?? '—'}`,
  );
  for (const e of result.errors) console.log(`    - ${e}`);
}
 
console.log('\nРезултатите → output/<фактура>.json');
 