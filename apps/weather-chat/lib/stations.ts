// Твоите станции – моделът може да избира САМО от тях
export const MY_STATIONS = [
  { id: 'IVARNAVA12', name: 'Varna-Akchelar', place: 'Varna' },
  { id: 'IVARNANE2', name: 'Varna-Borovets', place: 'Varna' },
  { id: 'IGENER497', name: 'Klimentovo', place: 'Klimentovo' },
  { id: 'IVARNA209', name: 'Varna-Ecopark', place: 'Varna' },
   { id: 'IOBZOR1', name: 'Obzor', place: 'Obzor' },
    { id: 'IBANYA15', name: 'Banya', place: 'Banya' },
] as const;

// Кортеж за z.enum (изисква поне един елемент)
export const STATION_IDS = MY_STATIONS.map((s) => s.id) as [string, ...string[]];

export type StationObservation = {
  station: { id: string; name: string; place: string; neighborhood: string; elevation: number };
  observedAt: string; // ISO, UTC
  minutesAgo: number; // колко минути преди заявката е измерено
  temperature: number;
  feelsLike: number;
  dewPoint: number;
  humidity: number;
  windSpeed: number; // km/h
  windGust: number; // km/h
  windDirection: string; // С, СИ, И...
  pressure: number; // hPa
  precipRate: number; // mm/h
  precipTotal: number; // mm от полунощ
  uv: number | null;
  qualityWarning: boolean; // проверката за качество на WU е отчела съмнителни данни
};

const COMPASS = ['С', 'СИ', 'И', 'ЮИ', 'Ю', 'ЮЗ', 'З', 'СЗ'];

function toCompass(deg: number | null): string {
  if (deg == null) return '—';
  return COMPASS[Math.round(deg / 45) % 8];
}

export async function getStationObservation(stationId: string): Promise<StationObservation> {
  const apiKey = process.env.WU_API_KEY;
  if (!apiKey) throw new Error('Липсва WU_API_KEY на сървъра.');

  const known = MY_STATIONS.find((s) => s.id === stationId);
  if (!known) throw new Error(`Непозната станция ${stationId}.`);

  const url = new URL('https://api.weather.com/v2/pws/observations/current');
  url.search = new URLSearchParams({
    stationId,
    format: 'json',
    units: 'm',
    numericPrecision: 'decimal',
    apiKey,
  }).toString();

  // Внимание: НЕ логвай url – съдържа ключа
  const res = await fetch(url, { cache: 'no-store' });

  if (res.status === 204) {
    throw new Error(`Станцията „${known.name}“ не е изпращала данни през последния час.`);
  }
  if (res.status === 401) throw new Error('Weather Underground отказа ключа (401).');
  if (!res.ok) throw new Error(`Weather Underground грешка: ${res.status}`);

  const data = await res.json();
  const o = data.observations?.[0];
  if (!o) throw new Error(`Няма наблюдения за станция „${known.name}“.`);

  const m = o.metric;
  // „Усеща се като“: при топло – heat index, при студено – wind chill
  const feelsLike = m.temp >= 27 ? m.heatIndex : m.temp <= 10 ? m.windChill : m.temp;

  return {
    station: {
      id: o.stationID,
      name: known.name,
      place: known.place,
      neighborhood: o.neighborhood,
      elevation: m.elev,
    },
    observedAt: o.obsTimeUtc,
    minutesAgo: Math.round((Date.now() - new Date(o.obsTimeUtc).getTime()) / 60_000),
    temperature: m.temp,
    feelsLike,
    dewPoint: m.dewpt,
    humidity: o.humidity,
    windSpeed: m.windSpeed,
    windGust: m.windGust,
    windDirection: toCompass(o.winddir),
    pressure: m.pressure,
    precipRate: m.precipRate,
    precipTotal: m.precipTotal,
    uv: o.uv,
    qualityWarning: o.qcStatus === 0,
  };
}