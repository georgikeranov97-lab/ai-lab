'use client';

// Главният клиентски компонент: държи цялото състояние.
// Всички компоненти, които импортира, също стават клиентски.

import { useMemo, useState } from 'react';
import type { ExtractResult, ModelKey } from '@/lib/extract';
import type { Itinerary } from '@/lib/schema';
import { checkItinerary } from '@/lib/checks';
import { EmailInput, type Sample } from './EmailInput';
import { ItineraryForm } from './ItineraryForm';
import { IssuesPanel } from './IssuesPanel';
import { Timeline } from './Timeline';
import { JsonView } from './JsonView';

type Meta = Omit<ExtractResult, 'itinerary' | 'issues'>;
type Tab = 'form' | 'timeline' | 'json';

const TABS: Array<{ key: Tab; label: string }> = [
  { key: 'form', label: 'Проверка' },
  { key: 'timeline', label: 'По дни' },
  { key: 'json', label: 'JSON' },
];

export function ItineraryApp({ samples }: { samples: Sample[] }) {
  const [text, setText] = useState('');
  const [model, setModel] = useState<ModelKey>('haiku');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [tab, setTab] = useState<Tab>('form');

  // Проверките се пускат наново при всяка редакция – в браузъра, без заявка.
  // checks.ts е чист TypeScript без сървърни зависимости, затова работи и тук.
  const issues = useMemo(() => (itinerary ? checkItinerary(itinerary) : []), [itinerary]);

  async function handleExtract() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, model }),
      });
      const data = await res.json();
      console.log('API отговор:', res.status, data);
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);

      // issues от сървъра не ни трябват – смятаме ги наново по-горе
      const { itinerary, issues: _serverIssues, ...rest } = data as ExtractResult;
      setItinerary(itinerary);
      setMeta(rest);
      setTab('form');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Неочаквана грешка');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl p-6">
      <header className="mb-6">
        <h1 className="text-2xl font-semibold">Itinerary Extractor</h1>
        <p className="text-sm text-gray-500">
          Постави имейли за полети, хотели и резервации – получаваш маршрут, който проверяваш и
          поправяш.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
        <EmailInput
          text={text}
          onTextChange={setText}
          samples={samples}
          model={model}
          onModelChange={setModel}
          loading={loading}
          onSubmit={handleExtract}
        />

        <section className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {!itinerary && !error && (
            <div className="rounded-lg border border-dashed p-10 text-center text-gray-400">
              {loading ? 'Извличане… (обикновено 5–15 секунди)' : 'Тук ще се появи маршрутът.'}
            </div>
          )}

          {itinerary && meta && (
            <>
              <p className="text-xs text-gray-500">
                {meta.model} · {meta.attempts} {meta.attempts === 1 ? 'опит' : 'опита'} ·{' '}
                {meta.inputTokens.toLocaleString('bg-BG')} вх. /{' '}
                {meta.outputTokens.toLocaleString('bg-BG')} изх. токена · $
                {meta.costUsd.toFixed(4)} · {(meta.ms / 1000).toFixed(1)} s
              </p>

              <IssuesPanel issues={issues} />

              <nav className="flex gap-1 border-b">
                {TABS.map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setTab(t.key)}
                    className={`-mb-px border-b-2 px-4 py-2 text-sm ${
                      tab === t.key
                        ? 'border-blue-600 font-medium text-blue-700'
                        : 'border-transparent text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </nav>

              {tab === 'form' && (
                <ItineraryForm itinerary={itinerary} issues={issues} onChange={setItinerary} />
              )}
              {tab === 'timeline' && <Timeline itinerary={itinerary} />}
              {tab === 'json' && <JsonView itinerary={itinerary} />}
            </>
          )}
        </section>
      </div>
    </main>
  );
}