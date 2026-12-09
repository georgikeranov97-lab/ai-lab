'use client';

import { useCompletion } from '@ai-sdk/react';
import { useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';

const DELAYS = [0, 150, 300, 500, 800];
const MIN_CHARS = 10;

type Measurement = { ttft: number; total: number };

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

const ms = (v: number | null) => (v == null ? '—' : `${Math.round(v)} ms`);

export default function AutocompletePage() {
  const [text, setText] = useState('');
  const [delay, setDelay] = useState(300);
  const [keystrokes, setKeystrokes] = useState(0);
  const [requests, setRequests] = useState(0);
  const [measurements, setMeasurements] = useState<Measurement[]>([]);

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<number | null>(null); // кога тръгна заявката
  const ttftRef = useRef<number | null>(null); // кога дойде първият текст

  const { completion, complete, isLoading, stop, setCompletion } = useCompletion({
    api: '/api/complete',
    streamProtocol: 'text',
    onFinish: () => {
      if (startRef.current != null && ttftRef.current != null) {
        const total = performance.now() - startRef.current;
        const ttft = ttftRef.current;
        setMeasurements((prev) => [...prev.slice(-19), { ttft, total }]); // последните 20
      }
      startRef.current = null;
    },
  });

  // TTFT: първият път, когато пристигне непразен текст
  if (completion && startRef.current != null && ttftRef.current == null) {
    ttftRef.current = performance.now() - startRef.current;
  }

  function cancelSuggestion() {
    if (timerRef.current) clearTimeout(timerRef.current);
    startRef.current = null; // преди stop(), за да не запишем прекъснато измерване
    stop(); // прекъсва заявката, ако има такава
    setCompletion('');
  }

  function requestSuggestion(value: string) {
    if (value.trim().length < MIN_CHARS) return;
    timerRef.current = setTimeout(() => {
      startRef.current = performance.now();
      ttftRef.current = null;
      setRequests((n) => n + 1);
      complete(value);
    }, delay);
  }

  function handleChange(e: ChangeEvent<HTMLTextAreaElement>) {
    const value = e.target.value;
    setText(value);
    setKeystrokes((n) => n + 1);
    cancelSuggestion(); // всяко ново натискане прави старото предложение невалидно

    // Предлагаме само когато курсорът е в края на текста
    if (e.target.selectionStart === value.length) {
      requestSuggestion(value);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Tab' && completion) {
      e.preventDefault(); // иначе фокусът отива на следващия елемент
      const accepted = text + completion;
      cancelSuggestion();
      setText(accepted);
      requestSuggestion(accepted); // веднага подготвяме следващото
    } else if (e.key === 'Escape' && completion) {
      e.preventDefault();
      cancelSuggestion();
    }
  }

  const ttfts = measurements.map((m) => m.ttft);
  const totals = measurements.map((m) => m.total);
  const saved = keystrokes > 0 ? Math.round((1 - requests / keystrokes) * 100) : 0;

  // Общи класове: textarea-та и „огледалото“ отдолу трябва да са с еднакви размери
  const box = 'h-72 w-full rounded-lg border p-3 font-sans text-base leading-relaxed';

  return (
    <main className="mx-auto grid max-w-5xl gap-6 p-6 md:grid-cols-[1fr_16rem]">
      <section>
        <h1 className="mb-1 text-xl font-semibold">Autocomplete</h1>
        <p className="mb-3 text-sm text-gray-500">
          Пиши и спри за момент. <kbd>Tab</kbd> приема, <kbd>Esc</kbd> отхвърля.
        </p>

        <div className="relative rounded-lg bg-white dark:bg-gray-900">
          {/* Огледалото: същият текст + сивото предложение, ПОД textarea-та */}
          <div
            aria-hidden="true"
            className={`${box} pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words border-transparent text-gray-900 dark:text-gray-100`}
          >
            {text}
            <span className="text-gray-400 dark:text-gray-500">{completion}</span>
          </div>

          {/* Истинското поле: прозрачен текст, видим курсор */}
          <label htmlFor="ac-input" className="sr-only">
            Текст
          </label>
          <textarea
            id="ac-input"
            value={text}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            aria-describedby="ac-suggestion"
            spellCheck={false}
            className={`${box} relative resize-none bg-transparent text-transparent caret-gray-900 dark:caret-gray-100`}
            placeholder="Утре заминавам за Севиля и планирам да..."
          />
        </div>

        {/* За екранни четци: сивият текст не се чете, затова го казваме тук */}
        <p id="ac-suggestion" aria-live="polite" className="sr-only">
          {completion && !isLoading ? `Предложение: ${completion}. Натисни Tab, за да го приемеш.` : ''}
        </p>
      </section>

      <aside className="h-fit rounded-lg border p-4 text-sm">
        <h2 className="mb-3 font-medium">Измервания</h2>

        <label className="mb-4 block">
          <span className="text-gray-500">Debounce</span>
          <select
            value={delay}
            onChange={(e) => setDelay(Number(e.target.value))}
            className="mt-1 block w-full rounded border bg-transparent px-2 py-1"
          >
            {DELAYS.map((d) => (
              <option key={d} value={d}>
                {d} ms
              </option>
            ))}
          </select>
        </label>

        <dl className="grid grid-cols-[1fr_auto] gap-y-1">
          <dt className="text-gray-500">Натискания</dt>
          <dd>{keystrokes}</dd>
          <dt className="text-gray-500">Заявки</dt>
          <dd>{requests}</dd>
          <dt className="text-gray-500">Спестени</dt>
          <dd>{saved}%</dd>
          <dt className="mt-2 text-gray-500">TTFT медиана</dt>
          <dd className="mt-2">{ms(median(ttfts))}</dd>
          <dt className="text-gray-500">Общо медиана</dt>
          <dd>{ms(median(totals))}</dd>
          <dt className="text-gray-500">Усетено*</dt>
          <dd>{ms(median(ttfts) == null ? null : delay + median(ttfts)!)}</dd>
          <dt className="text-gray-500">Измервания</dt>
          <dd>{measurements.length}</dd>
        </dl>
        <p className="mt-3 text-xs text-gray-500">
          * debounce + TTFT: колко чака потребителят от последния клавиш до първата сива буква.
        </p>

        <button
          type="button"
          onClick={() => {
            setKeystrokes(0);
            setRequests(0);
            setMeasurements([]);
          }}
          className="mt-3 text-xs underline"
        >
          Нулирай
        </button>
      </aside>
    </main>
  );
}