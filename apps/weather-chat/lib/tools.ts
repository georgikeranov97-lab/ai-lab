import { tool, type InferUITools, type ToolSet, type UIDataTypes, type UIMessage } from 'ai';
import { z } from 'zod';
import { getWeather } from './weather';
import { getStationObservation, MY_STATIONS, STATION_IDS } from './stations';

export const tools = {
  showWeather: tool({
    // Описанието е инструкция за модела: КОГА да ползва tool-а
    description:
      'Показва текущото време и прогноза за конкретен град като карта в чата. ' +
      'Използвай го винаги, когато потребителят пита за времето, температура, ' +
      'валежи или дали да вземе чадър/яке. За няколко града извикай tool-а по веднъж за всеки.',
    inputSchema: z.object({
      city: z
        .string()
        .describe('Име на града на английски или на местния език, напр. "Sevilla", "Madrid".'),
      days: z
        .number()
        .int()
        .min(1)
        .max(7)
        .optional()
        .describe('Брой дни прогноза (1–7). По подразбиране 3.'),
    }),
    execute: async ({ city, days }) => {
      console.log(`[showWeather] city=${city} days=${days ?? 3}`);
      return getWeather(city, days ?? 3);
    },
  }),
getStationObservation: tool({
    description:
      'Връща РЕАЛНО ИЗМЕРЕНИТЕ стойности (до 60 минути назад) от личните метеостанции ' +
      'на потребителя в мрежата Weather Underground: температура, вятър, валеж, налягане, влажност. ' +
      'Използвай го, когато питат за „моята станция“, „вилата“ или за измерено в момента време ' +
      'на някое от местата по-долу. НЕ дава прогноза. Налични станции:\n' +
      MY_STATIONS.map((s) => `- ${s.id}: ${s.name} (${s.place})`).join('\n'),
    inputSchema: z.object({
      stationId: z.enum(STATION_IDS).describe('ID на станцията от списъка в описанието.'),
    }),
    execute: async ({ stationId }) => {
      console.log(`[getStationObservation] stationId=${stationId}`);
      return getStationObservation(stationId);
    },
  }),
} satisfies ToolSet;

// Типове, които клиентът ще ползва – така part.input и part.output са типизирани
export type ChatTools = InferUITools<typeof tools>;
export type ChatMessage = UIMessage<never, UIDataTypes, ChatTools>;