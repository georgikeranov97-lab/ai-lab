import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { ItineraryApp } from '@/components/ItineraryApp';

// Примерите са статични файлове – четем ги веднъж и кешираме резултата.
// С включени Cache Components (cacheComponents: true в next.config.ts)
// Next.js изисква всеки достъп до данни при prerender да е кеширан
// или обвит в <Suspense>. Тук кешът е правилният избор: файловете не се менят.
async function getSamples() {
  'use cache';
  const dir = path.join(process.cwd(), 'samples');
  const files = (await readdir(dir)).filter((f) => f.endsWith('.txt')).sort();

  return Promise.all(
    files.map(async (file) => ({
      name: file.replace('.txt', ''),
      text: await readFile(path.join(dir, file), 'utf-8'),
    })),
  );
}

// Server Component: подава примерите на клиентския компонент.
// Браузърът няма достъп до файловата система, затова ги четем тук.
export default async function Page() {
  const samples = await getSamples();
  return <ItineraryApp samples={samples} />;
}