// WMO кодовете, които Open-Meteo връща в weather_code
const WMO: Record<number, { label: string; icon: string }> = {
  0: { label: 'Ясно', icon: '☀️' },
  1: { label: 'Предимно ясно', icon: '🌤️' },
  2: { label: 'Променлива облачност', icon: '⛅' },
  3: { label: 'Облачно', icon: '☁️' },
  45: { label: 'Мъгла', icon: '🌫️' },
  48: { label: 'Мъгла със скреж', icon: '🌫️' },
  51: { label: 'Слаб ръмеж', icon: '🌦️' },
  53: { label: 'Ръмеж', icon: '🌦️' },
  55: { label: 'Силен ръмеж', icon: '🌦️' },
  61: { label: 'Слаб дъжд', icon: '🌧️' },
  63: { label: 'Дъжд', icon: '🌧️' },
  65: { label: 'Силен дъжд', icon: '🌧️' },
  71: { label: 'Слаб сняг', icon: '🌨️' },
  73: { label: 'Сняг', icon: '🌨️' },
  75: { label: 'Силен сняг', icon: '❄️' },
  80: { label: 'Краткотрайни валежи', icon: '🌦️' },
  81: { label: 'Валежи', icon: '🌧️' },
  82: { label: 'Силни валежи', icon: '⛈️' },
  95: { label: 'Гръмотевична буря', icon: '⛈️' },
  96: { label: 'Буря с градушка', icon: '⛈️' },
  99: { label: 'Силна буря с градушка', icon: '⛈️' },
};

function describe(code: number) {
  return WMO[code] ?? { label: 'Неизвестно', icon: '🌡️' };
}

export type WeatherResult = {
  location: {
    name: string;
    country: string;
    region?: string;
  };
  current: {
    temperature: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number; // km/h
    condition: string;
    icon: string;
  };
  daily: Array<{
    date: string; // YYYY-MM-DD
    max: number;
    min: number;
    precipitationChance: number; // %
    condition: string;
    icon: string;
  }>;
  fetchedAt: string;
};

export async function getWeather(city: string, days: number): Promise<WeatherResult> {
  // 1) Град → координати
  const geoUrl = new URL('https://geocoding-api.open-meteo.com/v1/search');
  geoUrl.search = new URLSearchParams({
    name: city,
    count: '1',
    language: 'bg',
    format: 'json',
  }).toString();

  const geoRes = await fetch(geoUrl);
  if (!geoRes.ok) throw new Error(`Geocoding грешка: ${geoRes.status}`);
  const geo = await geoRes.json();
  const place = geo.results?.[0];
  if (!place) throw new Error(`Не намерих място с име „${city}“.`);

  // 2) Координати → прогноза
  const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
  forecastUrl.search = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: String(days),
  }).toString();

  const res = await fetch(forecastUrl);
  if (!res.ok) throw new Error(`Open-Meteo грешка: ${res.status}`);
  const data = await res.json();

  const c = data.current;
  const d = data.daily;

  return {
    location: { name: place.name, country: place.country, region: place.admin1 },
    current: {
      temperature: Math.round(c.temperature_2m),
      feelsLike: Math.round(c.apparent_temperature),
      humidity: c.relative_humidity_2m,
      windSpeed: Math.round(c.wind_speed_10m),
      ...pick(describe(c.weather_code)),
    },
    daily: d.time.map((date: string, i: number) => ({
      date,
      max: Math.round(d.temperature_2m_max[i]),
      min: Math.round(d.temperature_2m_min[i]),
      precipitationChance: d.precipitation_probability_max[i] ?? 0,
      ...pick(describe(d.weather_code[i])),
    })),
    fetchedAt: new Date().toISOString(),
  };
}

function pick(w: { label: string; icon: string }) {
  return { condition: w.label, icon: w.icon };
}