import type { Itinerary } from '@/lib/schema';
import { groupByDay, timelineEvents } from '@/lib/timeline';

// '2027-03-12' → 'петък, 12 март 2027'
const formatDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('bg-BG', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC', // датите ни нямат часова зона – не искаме браузърът да ги мести
  });

export function Timeline({ itinerary }: { itinerary: Itinerary }) {
  const days = groupByDay(
    itinerary.startDate,
    itinerary.endDate,
    timelineEvents(itinerary.segments),
  );

  return (
    <ol className="space-y-5">
      {days.map(({ day, events }) => (
        <li key={day}>
          <h3 className="mb-2 text-sm font-semibold capitalize">{formatDay(day)}</h3>
          {events.length === 0 ? (
            <p className="pl-4 text-xs text-gray-400">Свободен ден</p>
          ) : (
            <ul className="space-y-2 border-l-2 pl-4">
              {events.map((e, i) => (
                <li key={`${e.segmentId}-${i}`} className="text-sm">
                  <span className="mr-2 inline-block w-12 font-mono text-xs text-gray-500">
                    {e.time ?? '—'}
                  </span>
                  {e.icon} <span className="font-medium">{e.title}</span>
                  <span className="text-gray-500"> · {e.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ol>
  );
}