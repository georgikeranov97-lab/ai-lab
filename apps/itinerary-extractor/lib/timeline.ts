import type {Segment} from './schema';

// Хотелите имат само дати. За подреждане ползваме типичните часове
// за настаняване и напускане – така хотелът застава след сутрешния полет.

const HOTEL_CHECK_IN_TIME = '14:00';
const HOTEL_CHECK_OUT_TIME = '11:00';

/** Началото на сегмента като YYYY-MM-DDTHH:mm */

export function segmentStart(s: Segment): string {
    switch(s.type) {
        case 'flight':
        case 'train':
            return s.departure;
        case 'hotel':
            return `${s.checkIn}T${HOTEL_CHECK_IN_TIME}`;
        case 'car_rental':
            return s.pickUp.time;
        case 'activity':
            return s.start;
    }
};

/** Краят на сегмента като YYYY-MM-DDTHH:mm, или null, ако не е известен */
export function segmentEnd(s: Segment): string | null {
    switch(s.type) {
        case 'flight':
        case 'train':
            return s.arrival;
        case 'hotel':
            return `${s.checkOut}T${HOTEL_CHECK_OUT_TIME}`;
        case 'car_rental':
            return s.dropOff.time;
        case 'activity':
            return s.end;
    }
};

/** Хронологично подреждане. Не разчитаме на реда, който е върнал моделът. */
export function sortSegments(segments: Segment[]): Segment[] {
    // ISO низовете се сравняват правилно като текст: '2027-03-12T06:40' < '2027-03-12T14:00'
    return [...segments].sort((a, b) => segmentStart(a).localeCompare(segmentStart(b)));
};

// ---------- Времева линия по дни (за UI-я) ----------

export type TimelineEvent = {
    day: string;
    time: string | null;
    sortKey: string;
    icon: string;
    title: string;
    detail: string;
    segmentId: string;
};

const hhmm = (dt: string) => dt.slice(11, 16);
const day = (dt: string) => dt.slice(0, 10);

/** Превръща сегментите в събития. Хотелът и колата дават по две: начало и край. */

export function timelineEvents(segments: Segment[]): TimelineEvent[] {

    const events: TimelineEvent[] = [];

    for (const s of segments) {
        switch(s.type) {
            case 'flight':
            case 'train': {
                const nextDay = day(s.arrival) !== day(s.departure) ? ' (+1)' : '';
                const route = 
                    s.type === 'flight'
                        ? `${s.flightNumber} ${s.from.code ?? s.from.city} → ${s.to.code ?? s.to.city}`
                        : `${s.trainNumber ?? s.operator} ${s.from.city} → ${s.to.city}`;
                
                events.push({
                    day: day(s.departure),
                    time: hhmm(s.departure),
                    sortKey: s.departure,
                    icon: s.type === 'flight' ? '✈️' : '🚆',
                    title: route,
                    detail: `пристига ${nextDay}`,
                    segmentId: s.id,
                });

                break;
            }
            case 'hotel': 
                events.push(
                    {
                        day: s.checkIn,
                        time: null,
                        sortKey: `${s.checkIn}T${HOTEL_CHECK_IN_TIME}`,
                        icon: '🏨',
                        title: `Настаняване: ${s.name}`,
                        detail: s.city,
                        segmentId: s.id,
                    },
                    {
                        day: s.checkOut,
                        time: null,
                        sortKey: `${s.checkOut}T${HOTEL_CHECK_OUT_TIME}`,
                        icon: '🏨',
                        title: `Напускане: ${s.name}`,
                        detail: s.city,
                        segmentId: s.id,
                    },
                );
                break;
            case 'car_rental':
                events.push(
                    {
                        day: day(s.pickUp.time),
                        time: hhmm(s.pickUp.time),
                        sortKey: s.pickUp.time,
                        icon: '🚗',
                        title: `Взимане на кола: ${s.company}`,
                        detail: s.pickUp.location,
                        segmentId: s.id,
                    },
                    {
                        day: day(s.dropOff.time),
                        time: hhmm(s.dropOff.time),
                        sortKey: s.dropOff.time,
                        icon: '🚗',
                        title: 'Връщане на колата',
                        detail: s.dropOff.location,
                        segmentId: s.id,
                    },
                );
                break;
            case 'activity':
                events.push({
                    day: day(s.start),
                    time: hhmm(s.start),
                    sortKey: s.start,
                    icon: '🎟️',
                    title: s.name,
                    detail: s.end ? `${s.city}, до ${hhmm(s.end)}` : s.city,
                    segmentId: s.id,
                });
                break;
        }
    }

    return events.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
}

/** Всички дни от startDate до endDate, всеки със своите събития (и празните дни) */
export function groupByDay(
    startDate: string,
    endDate: string,
    events: TimelineEvent[],
): Array<{ day: string; events: TimelineEvent[] }> {

    const days: Array<{ day: string; events: TimelineEvent[] }> = [];
    const d = new Date(`${startDate}T00:00:00Z`);

    for (let i = 0; i < 60 && d.toISOString().slice(0, 10) <= endDate; i++) {
        const key = d.toISOString().slice(0, 10);
        days.push({
            day: key,
            events: events.filter(e => e.day === key)
        });
        d.setUTCDate(d.getUTCDate() + 1);
    }
    // Събития извън датите на пътуването (напр. грешна година) – да не изчезнат
    const outside = events.filter(e => e.day < startDate || e.day > endDate);

    for (const e of outside) {
        const existing = days.find(d => d.day === e.day);

        if (existing) {
            existing.events.push(e);
        } else {
            days.push({
                day: e.day,
                events: [e]
            })
        }
    }

    return days.sort((a, b) => a.day.localeCompare(b.day));
}