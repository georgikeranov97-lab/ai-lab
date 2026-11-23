import type { Itinerary } from '../lib/schema';

// Какво очакваме за един пример. Всички полета са по желание.
export type Expectation = {
  /** Видовете сегменти в точния ред (след подреждане по време) */
  segmentTypes: Array<Itinerary['segments'][number]['type']>;
  /** Път → очаквана стойност. 'flight[0].departure' = първият полет, поле departure */
  fields?: Record<string, string | number | boolean>;
  /** Полета, които ТРЯБВА да са null – иначе моделът е измислил стойност */
  nullFields?: string[];
  /** Текст, който не бива да се появява в маршрута (без цитатите и ignoredContent) */
  mustNotContain?: string[];
  /** Поне толкова неща в ignoredContent */
  ignoredContentMin?: number;
  /** Предупрежденията от checks.ts трябва да съдържат тези текстове */
  warningsContain?: string[];
  /** Най-много толкова предупреждения (0 = чист маршрут) */
  maxWarnings?: number;
};

export type AssertionResult = { name: string; pass: boolean; expected: unknown; got: unknown };

// ---------- четене по път ----------

/**
 * 'startDate'              → it.startDate
 * 'travelers.length'       → it.travelers.length
 * 'hotel[1].checkIn'       → вторият хотел по ред, поле checkIn
 * 'car_rental[0].pickUp.time'
 */
export function getValue(it: Itinerary, key: string): unknown {
  const m = /^([a-z_]+)\[(\d+)\]\.(.+)$/.exec(key);
  if (m) {
    const [, type, index, path] = m;
    const segment = it.segments.filter((s) => s.type === type)[Number(index)];
    if (!segment) return '(няма такъв сегмент)';
    return readPath(segment, path);
  }
  return readPath(it, key);
}

function readPath(obj: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((o, k) => (o as Record<string, unknown> | null | undefined)?.[k], obj);
}

// ---------- сравнение ----------

/** 'VI 2214' = 'vi2214', 'Málaga' = 'Malaga' – дребните разлики не са грешка */
function normalize(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  return v
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // маха ударенията
    .toLowerCase()
    .replace(/\s+/g, '');
}

export function runAssertions(
  it: Itinerary,
  warnings: string[],
  exp: Expectation,
): AssertionResult[] {
  const results: AssertionResult[] = [];
  const add = (name: string, pass: boolean, expected: unknown, got: unknown) =>
    results.push({ name, pass, expected, got });

  const types = it.segments.map((s) => s.type);
  add('segmentTypes', types.join(',') === exp.segmentTypes.join(','), exp.segmentTypes.join(', '), types.join(', '));

  for (const [key, expected] of Object.entries(exp.fields ?? {})) {
    const got = getValue(it, key);
    add(key, normalize(got) === normalize(expected), expected, got);
  }

  for (const key of exp.nullFields ?? []) {
    const got = getValue(it, key);
    add(`${key} = null`, got === null, null, got);
  }

  if (exp.mustNotContain?.length) {
    // Без цитатите и ignoredContent: там е нормално да се споменава отхвърленото
    const content = JSON.stringify({
      ...it,
      ignoredContent: [],
      segments: it.segments.map((s) => ({ ...s, sourceQuote: '' })),
    }).toLowerCase();
    for (const text of exp.mustNotContain) {
      add(`няма „${text}“`, !content.includes(text.toLowerCase()), 'липсва', content.includes(text.toLowerCase()) ? 'има го' : 'липсва');
    }
  }

  if (exp.ignoredContentMin !== undefined) {
    add('ignoredContent', it.ignoredContent.length >= exp.ignoredContentMin, `≥ ${exp.ignoredContentMin}`, it.ignoredContent.length);
  }

  for (const text of exp.warningsContain ?? []) {
    add(`предупреждение „${text}“`, warnings.some((w) => w.includes(text)), 'има го', warnings.some((w) => w.includes(text)) ? 'има го' : 'липсва');
  }

  if (exp.maxWarnings !== undefined) {
    add('брой предупреждения', warnings.length <= exp.maxWarnings, `≤ ${exp.maxWarnings}`, warnings.length);
  }

  return results;
}
