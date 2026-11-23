import { z } from 'zod';

// Местно време, без часова зона: полетите винаги са в местно време на летището
const LocalDateTime = z.string().describe('Местно време във формат YYYY-MM-DDTHH:mm');
const LocalDate = z.string().describe('Дата във формат YYYY-MM-DD');

// Общи полета за всеки сегмент
const base = {
  id: z.string().describe('Кратък уникален id, напр. "flight-1", "hotel-2"'),
  confirmationCode: z.string().nullable().describe('Код на резервацията. null, ако липсва'),
  confidence: z.enum(['high', 'medium', 'low']).describe('Колко сигурен си в този сегмент'),
  uncertainFields: z
    .array(z.string())
    .describe('Имената на полетата, в които не си сигурен, напр. ["arrival"]'),
  sourceQuote: z.string().describe('Кратък цитат от имейла, от който е взет сегментът'),
};

const Place = z.object({
  city: z.string(),
  code: z
    .string()
    .nullable()
    .describe('IATA код на летище, напр. SOF, MAD. null за гари и адреси'),
});

const Flight = z.object({
  type: z.literal('flight'),
  ...base,
  airline: z.string(),
  flightNumber: z.string(),
  from: Place,
  to: Place,
  departure: LocalDateTime,
  arrival: LocalDateTime,
  passengers: z.array(z.string()),
});

const Hotel = z.object({
  type: z.literal('hotel'),
  ...base,
  name: z.string(),
  city: z.string(),
  address: z.string().nullable(),
  checkIn: LocalDate,
  checkOut: LocalDate,
  guests: z.number().int().nullable(),
  breakfastIncluded: z.boolean().nullable(),
});

const CarRental = z.object({
  type: z.literal('car_rental'),
  ...base,
  company: z.string(),
  pickUp: z.object({ location: z.string(), time: LocalDateTime }),
  dropOff: z.object({ location: z.string(), time: LocalDateTime }),
  carClass: z.string().nullable(),
});

const Train = z.object({
  type: z.literal('train'),
  ...base,
  operator: z.string(),
  trainNumber: z.string().nullable(),
  from: Place,
  to: Place,
  departure: LocalDateTime,
  arrival: LocalDateTime,
});

const Activity = z.object({
  type: z.literal('activity'),
  ...base,
  name: z.string().describe('Напр. "Алхамбра – Насридски дворци"'),
  city: z.string(),
  start: LocalDateTime,
  end: LocalDateTime.nullable(),
});

export const Segment = z.discriminatedUnion('type', [Flight, Hotel, CarRental, Train, Activity]);

export const Itinerary = z.object({
  tripName: z.string().describe('Кратко име, напр. "Андалусия, март 2027"'),
  travelers: z.array(z.string()),
  startDate: LocalDate,
  endDate: LocalDate,
  segments: z.array(Segment),
  ignoredContent: z
    .array(z.string())
    .describe(
      'Кратко описание на части от текста, които не са част от маршрута (реклами, бюлетини)',
    ),
});

export type Itinerary = z.infer<typeof Itinerary>;
export type Segment = z.infer<typeof Segment>;