import type { Itinerary, Segment } from './schema';
import { segmentStart, segmentEnd } from './timeline';

// error   → данните са невъзможни (грешен формат, кацане преди излитане).
//           Връщаме ги на модела за повторен опит.
// warning → данните са възможни, но подозрителни (нощ без хотел).
//           Показваме ги на човека – той решава.
export type Issue = {
  severity: 'error' | 'warning';
  segmentId: string | null;
  message: string;
};

// ---------- помощни функции за дати ----------

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

function isRealDate(y: number, m: number, d: number): boolean {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidDate(value: string): boolean {
  const m = DATE.exec(value);
  return m !== null && isRealDate(+m[1], +m[2], +m[3]);
}

function isValidDateTime(value: string): boolean {
  const m = DATE_TIME.exec(value);
  return m !== null && isRealDate(+m[1], +m[2], +m[3]) && +m[4] <= 23 && +m[5] <= 59;
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** '2027-03-27' → '27.03.2027' */
const bg = (date: string) => `${date.slice(8, 10)}.${date.slice(5, 7)}.${date.slice(0, 4)}`;
/** '2027-03-27T10:30' → '27.03.2027 10:30' */
const bgTime = (dt: string) => `${bg(dt.slice(0, 10))} ${dt.slice(11, 16)}`;

/** Всички полета с дата на сегмента: [име, стойност, вид] */
function dateFields(s: Segment): Array<[string, string | null, 'date' | 'datetime']> {
  switch (s.type) {
    case 'flight':
    case 'train':
      return [['departure', s.departure, 'datetime'], ['arrival', s.arrival, 'datetime']];
    case 'hotel':
      return [['checkIn', s.checkIn, 'date'], ['checkOut', s.checkOut, 'date']];
    case 'car_rental':
      return [['pickUp.time', s.pickUp.time, 'datetime'], ['dropOff.time', s.dropOff.time, 'datetime']];
    case 'activity':
      return [['start', s.start, 'datetime'], ['end', s.end, 'datetime']];
  }
}

// ---------- проверките ----------

export function checkItinerary(it: Itinerary): Issue[] {
  const issues: Issue[] = [];
  const error = (segmentId: string | null, message: string) =>
    issues.push({ severity: 'error', segmentId, message });
  const warning = (segmentId: string | null, message: string) =>
    issues.push({ severity: 'warning', segmentId, message });

  // 1. Формат на датите. Ако има грешки тук, другите проверки нямат смисъл.
  if (!isValidDate(it.startDate)) error(null, `startDate „${it.startDate}“ не е валидна дата YYYY-MM-DD.`);
  if (!isValidDate(it.endDate)) error(null, `endDate „${it.endDate}“ не е валидна дата YYYY-MM-DD.`);

  for (const s of it.segments) {
    for (const [field, value, kind] of dateFields(s)) {
      if (value === null) continue;
      const ok = kind === 'date' ? isValidDate(value) : isValidDateTime(value);
      if (!ok) {
        const format = kind === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DDTHH:mm';
        error(s.id, `${field} „${value}“ не е във формат ${format}.`);
      }
    }
  }
  if (issues.length > 0) return issues;

  // 2. Уникални id-та (ползват се като React key в UI-я)
  const seen = new Set<string>();
  for (const s of it.segments) {
    if (seen.has(s.id)) error(s.id, `id „${s.id}“ се повтаря – всеки сегмент трябва да има уникален id.`);
    seen.add(s.id);
  }

  // 3. Край преди начало – физически невъзможно
  for (const s of it.segments) {
    const start = segmentStart(s);
    const end = segmentEnd(s);
    if (end === null) continue;
    if (s.type === 'hotel' ? s.checkOut <= s.checkIn : end < start) {
      error(s.id, `Краят (${bgTime(end)}) е преди началото (${bgTime(start)}). Ако е на следващия ден, увеличи датата.`);
    }
  }

  // 4. Сегмент извън датите на пътуването – често значи грешна година
  for (const s of it.segments) {
    const startDay = segmentStart(s).slice(0, 10);
    const endDay = (segmentEnd(s) ?? segmentStart(s)).slice(0, 10);
    if (startDay < it.startDate || endDay > it.endDate) {
      warning(s.id, `Сегментът е извън датите на пътуването (${bg(it.startDate)} – ${bg(it.endDate)}). Провери датата и годината.`);
    }
  }

  // 5. Липсващ код на резервация
  for (const s of it.segments) {
    if (!s.confirmationCode) warning(s.id, 'Няма код на резервацията.');
  }

  // 6. Полети и влакове, които се застъпват
  const transport = it.segments
    .filter((s) => s.type === 'flight' || s.type === 'train')
    .sort((a, b) => segmentStart(a).localeCompare(segmentStart(b)));
  for (let i = 1; i < transport.length; i++) {
    const prevEnd = segmentEnd(transport[i - 1])!;
    if (segmentStart(transport[i]) < prevEnd) {
      warning(transport[i].id, `Тръгва преди ${transport[i - 1].id} да е пристигнал (${bgTime(prevEnd)}).`);
    }
  }

  // 7. Кола, взета преди полетът да е кацнал на същото летище
  for (const car of it.segments) {
    if (car.type !== 'car_rental') continue;
    for (const f of it.segments) {
      if (f.type !== 'flight' || !f.to.code) continue;
      const sameAirport = car.pickUp.location.toUpperCase().includes(f.to.code.toUpperCase());
      const sameDay = car.pickUp.time.slice(0, 10) === f.arrival.slice(0, 10);
      if (sameAirport && sameDay && car.pickUp.time < f.arrival) {
        warning(car.id, `Колата се взима в ${car.pickUp.time.slice(11)}, а полетът ${f.flightNumber} каца в ${f.arrival.slice(11)}.`);
      }
    }
  }

  // 8. Активност по време на полет или влак
  for (const a of it.segments) {
    if (a.type !== 'activity') continue;
    for (const t of transport) {
      if (segmentStart(t) <= a.start && a.start < segmentEnd(t)!) {
        warning(a.id, `Започва по време на ${t.id} (${bgTime(segmentStart(t))} – ${bgTime(segmentEnd(t)!)}).`);
      }
    }
  }

  // 8б. Подозрително дълго пътуване – обикновено значи грешна година в някой сегмент
  const tripDays = Math.round((Date.parse(it.endDate) - Date.parse(it.startDate)) / 86_400_000);
  if (tripDays > 30) {
    warning(null, `Пътуването е ${tripDays} дни (${bg(it.startDate)} – ${bg(it.endDate)}). Провери годините на датите.`);
    return issues; // без проверката за нощи – иначе ще са десетки предупреждения
  }

  // 9. Нощи без настаняване (хотел или нощен полет/влак)
  const MAX_NIGHTS = 60; // предпазител, ако моделът върне абсурдни дати
  let night = it.startDate;
  for (let i = 0; i < MAX_NIGHTS && night < it.endDate; i++, night = addDays(night, 1)) {
    const covered = it.segments.some((s) => {
      if (s.type === 'hotel') return s.checkIn <= night && night < s.checkOut;
      if (s.type === 'flight' || s.type === 'train') {
        return s.departure.slice(0, 10) <= night && s.arrival.slice(0, 10) > night;
      }
      return false;
    });
    if (!covered) {
      warning(null, `Няма настаняване за нощта ${bg(night)} → ${bg(addDays(night, 1))}.`);
    }
  }

  return issues;
}