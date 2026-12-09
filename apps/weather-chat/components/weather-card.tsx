import type { WeatherResult } from '@/lib/weather';

const dayFormat = new Intl.DateTimeFormat('bg-BG', { weekday: 'short', day: 'numeric' });

export function WeatherCard({ data }: { data: WeatherResult }) {
  const { location, current, daily } = data;

  return (
    <section
      aria-label={`Времето в ${location.name}`}
      className="my-2 w-full max-w-md rounded-2xl border bg-gradient-to-br from-sky-50 to-white p-4 shadow-sm"
    >
      <header className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold">{location.name}</h3>
          <p className="text-xs text-gray-500">
            {[location.region, location.country].filter(Boolean).join(', ')}
          </p>
        </div>
        <span className="text-4xl" aria-hidden="true">
          {current.icon}
        </span>
      </header>

      <div className="mt-2 flex items-end gap-3">
        <p className="text-5xl font-light">{current.temperature}°</p>
        <div className="pb-1 text-sm text-gray-600">
          <p>{current.condition}</p>
          <p>Усеща се като {current.feelsLike}°</p>
        </div>
      </div>

      <dl className="mt-3 flex gap-4 text-sm text-gray-600">
        <div>
          <dt className="sr-only">Вятър</dt>
          <dd>💨 {current.windSpeed} km/h</dd>
        </div>
        <div>
          <dt className="sr-only">Влажност</dt>
          <dd>💧 {current.humidity}%</dd>
        </div>
      </dl>

      <ul className="mt-4 grid grid-cols-3 gap-2 border-t pt-3 text-center text-sm sm:grid-cols-5">
        {daily.map((day) => (
          <li key={day.date}>
            <p className="text-xs text-gray-500">{dayFormat.format(new Date(day.date))}</p>
            <p className="text-xl" title={day.condition}>
              {day.icon}
            </p>
            <p>
              <span className="font-medium">{day.max}°</span>{' '}
              <span className="text-gray-400">{day.min}°</span>
            </p>
            {day.precipitationChance > 0 && (
              <p className="text-xs text-sky-700">☔ {day.precipitationChance}%</p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function WeatherSkeleton({ city }: { city?: string }) {
  return (
    <div
      role="status"
      className="my-2 h-48 w-full max-w-md animate-pulse rounded-2xl border bg-sky-50 p-4 text-sm text-gray-500"
    >
      Проверявам времето{city ? ` в ${city}` : ''}…
    </div>
  );
}