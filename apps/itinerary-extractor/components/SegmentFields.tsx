import type { Segment } from '@/lib/schema';
import type { Issue } from '@/lib/checks';
import { ConfidenceBadge } from './ConfidenceBadge';

// ---------- Описание на полетата за всеки вид сегмент ----------

type Kind = 'text' | 'date' | 'datetime' | 'number' | 'boolean';
type FieldDef = { path: string; label: string; kind: Kind; nullable?: boolean };

const CODE: FieldDef = { path: 'confirmationCode', label: 'Код на резервация', kind: 'text', nullable: true };

// path е пътят до полето в обекта: 'from.city' → segment.from.city
const FIELDS: { [K in Segment['type']]: FieldDef[] } = {
  flight: [
    { path: 'airline', label: 'Авиокомпания', kind: 'text' },
    { path: 'flightNumber', label: 'Полет', kind: 'text' },
    { path: 'from.city', label: 'От (град)', kind: 'text' },
    { path: 'from.code', label: 'От (летище)', kind: 'text', nullable: true },
    { path: 'to.city', label: 'До (град)', kind: 'text' },
    { path: 'to.code', label: 'До (летище)', kind: 'text', nullable: true },
    { path: 'departure', label: 'Излитане', kind: 'datetime' },
    { path: 'arrival', label: 'Кацане', kind: 'datetime' },
    CODE,
  ],
  hotel: [
    { path: 'name', label: 'Хотел', kind: 'text' },
    { path: 'city', label: 'Град', kind: 'text' },
    { path: 'address', label: 'Адрес', kind: 'text', nullable: true },
    { path: 'checkIn', label: 'Настаняване', kind: 'date' },
    { path: 'checkOut', label: 'Напускане', kind: 'date' },
    { path: 'guests', label: 'Гости', kind: 'number', nullable: true },
    { path: 'breakfastIncluded', label: 'Закуска', kind: 'boolean', nullable: true },
    CODE,
  ],
  car_rental: [
    { path: 'company', label: 'Фирма', kind: 'text' },
    { path: 'carClass', label: 'Клас', kind: 'text', nullable: true },
    { path: 'pickUp.location', label: 'Взимане (място)', kind: 'text' },
    { path: 'pickUp.time', label: 'Взимане (час)', kind: 'datetime' },
    { path: 'dropOff.location', label: 'Връщане (място)', kind: 'text' },
    { path: 'dropOff.time', label: 'Връщане (час)', kind: 'datetime' },
    CODE,
  ],
  train: [
    { path: 'operator', label: 'Превозвач', kind: 'text' },
    { path: 'trainNumber', label: 'Влак', kind: 'text', nullable: true },
    { path: 'from.city', label: 'От', kind: 'text' },
    { path: 'to.city', label: 'До', kind: 'text' },
    { path: 'departure', label: 'Тръгване', kind: 'datetime' },
    { path: 'arrival', label: 'Пристигане', kind: 'datetime' },
    CODE,
  ],
  activity: [
    { path: 'name', label: 'Активност', kind: 'text' },
    { path: 'city', label: 'Град', kind: 'text' },
    { path: 'start', label: 'Начало', kind: 'datetime' },
    { path: 'end', label: 'Край', kind: 'datetime', nullable: true },
    CODE,
  ],
};

const TITLES: Record<Segment['type'], string> = {
  flight: '✈️ Полет',
  hotel: '🏨 Хотел',
  car_rental: '🚗 Кола под наем',
  train: '🚆 Влак',
  activity: '🎟️ Активност',
};

// ---------- Четене и запис по път ('pickUp.time') ----------

function getPath(obj: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((o, key) => (o as Record<string, unknown> | null)?.[key], obj);
}

function setPath<T>(obj: T, path: string, value: unknown): T {
  const copy = structuredClone(obj) as Record<string, unknown>;
  const keys = path.split('.');
  let current = copy;
  for (const key of keys.slice(0, -1)) current = current[key] as Record<string, unknown>;
  current[keys[keys.length - 1]] = value;
  return copy as T;
}

// 'from' в uncertainFields маркира и 'from.city', и 'from.code'
const matches = (uncertain: string, path: string) =>
  uncertain === path || path.startsWith(`${uncertain}.`);

// ---------- Превръщане между стойност в JSON и стойност в <input> ----------

function toInputValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value); // true → 'true', 3 → '3'
}

function fromInputValue(raw: string, field: FieldDef): unknown {
  if (raw === '') return field.nullable ? null : '';
  if (field.kind === 'number') return Number(raw);
  if (field.kind === 'boolean') return raw === 'true';
  return raw;
}

// ---------- Компонентът ----------

type Props = {
  segment: Segment;
  issues: Issue[];
  onChange: (segment: Segment) => void;
  onRemove: () => void;
};

const baseInput = 'w-full rounded border px-2 py-1 text-sm';
const unsureInput = 'border-amber-400 bg-amber-50';

export function SegmentFields({ segment, issues, onChange, onRemove }: Props) {
  const isUnsure = (path: string) => segment.uncertainFields.some((u) => matches(u, path));

  function handleField(field: FieldDef, raw: string) {
    const next = setPath(segment, field.path, fromInputValue(raw, field));
    // Човекът е пипнал полето → вече не е несигурно
    next.uncertainFields = segment.uncertainFields.filter((u) => !matches(u, field.path));
    onChange(next);
  }

  return (
    <article id={`segment-${segment.id}`} className="scroll-mt-4 rounded-lg border p-4">
      <header className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-medium">{TITLES[segment.type]}</h3>
          <span className="text-xs text-gray-400">{segment.id}</span>
          <ConfidenceBadge confidence={segment.confidence} />
        </div>
        <button onClick={onRemove} className="text-xs text-gray-400 hover:text-red-600">
          Премахни
        </button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        {FIELDS[segment.type].map((field) => {
          const value = toInputValue(getPath(segment, field.path));
          const className = `${baseInput} ${isUnsure(field.path) ? unsureInput : ''}`;
          const title = isUnsure(field.path) ? 'Моделът не е сигурен – провери' : undefined;

          return (
            <label key={field.path} className="text-xs text-gray-500" title={title}>
              {field.label}
              {isUnsure(field.path) && <span className="ml-1 text-amber-600">⚠</span>}
              {field.kind === 'boolean' ? (
                <select
                  className={className}
                  value={value}
                  onChange={(e) => handleField(field, e.target.value)}
                >
                  <option value="">не е посочено</option>
                  <option value="true">да</option>
                  <option value="false">не</option>
                </select>
              ) : (
                <input
                  className={className}
                  // type="date" и "datetime-local" ползват точно нашите формати:
                  // YYYY-MM-DD и YYYY-MM-DDTHH:mm
                  type={
                    field.kind === 'datetime'
                      ? 'datetime-local'
                      : field.kind === 'number'
                        ? 'number'
                        : field.kind
                  }
                  value={value}
                  onChange={(e) => handleField(field, e.target.value)}
                />
              )}
            </label>
          );
        })}
      </div>

      {segment.type === 'flight' && segment.passengers.length > 0 && (
        <p className="mt-3 text-xs text-gray-500">Пътници: {segment.passengers.join(', ')}</p>
      )}

      <p className="mt-3 border-l-2 pl-2 text-xs italic text-gray-500">„{segment.sourceQuote}“</p>

      {issues.length > 0 && (
        <ul className="mt-3 space-y-1 text-xs">
          {issues.map((i, idx) => (
            <li key={idx} className={i.severity === 'error' ? 'text-red-700' : 'text-amber-700'}>
              {i.severity === 'error' ? '✗' : '⚠'} {i.message}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}