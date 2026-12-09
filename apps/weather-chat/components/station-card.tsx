import type { StationObservation } from '@/lib/stations';

const timeFormat = new Intl.DateTimeFormat('bg-BG', {
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Sofia',
});

export function StationCard({ data }: { data: StationObservation }) {
  const { station } = data;

  return (
    <section
      aria-label={`Измерено на станция ${station.name}`}
      className="my-2 w-full max-w-md rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-4 shadow-sm"
    >
      <header className="flex items-start justify-between">
        <div>
          <h3 className="text-lg font-semibold">{station.name}</h3>
          <p className="text-xs text-gray-500">
            {station.neighborhood} · {station.elevation} м н.в. · {station.id}
          </p>
        </div>
        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white">
          Измерено
        </span>
      </header>

      <div className="mt-2 flex items-end gap-3">
        <p className="text-5xl font-light">{data.temperature.toFixed(1)}°</p>
        <div className="pb-1 text-sm text-gray-600">
          <p>Усеща се като {data.feelsLike?.toFixed(1)}°</p>
          <p>Точка на оросяване {data.dewPoint?.toFixed(1)}°</p>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm text-gray-700">
        <dt className="text-gray-500">Вятър</dt>
        <dd>
          {data.windDirection} {data.windSpeed?.toFixed(1)} km/h (пориви {data.windGust?.toFixed(1)})
        </dd>
        <dt className="text-gray-500">Влажност</dt>
        <dd>{data.humidity}%</dd>
        <dt className="text-gray-500">Налягане</dt>
        <dd>{data.pressure?.toFixed(1)} hPa</dd>
        <dt className="text-gray-500">Валеж</dt>
        <dd>
          {data.precipTotal?.toFixed(1)} mm днес ({data.precipRate?.toFixed(1)} mm/h)
        </dd>
        {data.uv != null && (
          <>
            <dt className="text-gray-500">UV индекс</dt>
            <dd>{data.uv}</dd>
          </>
        )}
      </dl>

      <footer className="mt-3 border-t pt-2 text-xs text-gray-500">
        Измерено в {timeFormat.format(new Date(data.observedAt))} ({data.minutesAgo} мин. преди
        заявката)
        {data.qualityWarning && (
          <p className="mt-1 text-amber-700">
            ⚠️ Проверката за качество на Weather Underground отчита съмнителни стойности.
          </p>
        )}
      </footer>
    </section>
  );
}