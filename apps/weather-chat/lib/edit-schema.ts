import {z} from 'zod';

export const ACTIONS = {
  shorten: {
    label: 'Скъси',
    instruction: 'Съкрати текста приблизително наполовина, като запазиш смисъла и ключовите факти.',
  },
  formal: {
    label: 'По-официално',
    instruction: 'Пренапиши текста в официален, учтив стил, подходящ за бизнес имейл.',
  },
  fix: {
    label: 'Поправи правописа',
    instruction:
      'Поправи само правописните, граматическите и пунктуационните грешки. ' +
      'Не променяй стила и думите без нужда.',
  },
  translate_es: {
    label: 'Преведи на испански',
    instruction: 'Преведи текста на испански, както се говори в Испания. Запази тона.',
  },
} as const;

export type Action = keyof typeof ACTIONS;

// Какво праща клиентът – валидира се на сървъра
export const editRequestSchema = z.object({
  text: z.string().min(1).max(4000),
  action: z.enum(Object.keys(ACTIONS) as [Action, ...Action[]]),
});

// Какво връща моделът. РЕДЪТ на полетата е редът, в който се генерират!
export const editResultSchema = z.object({
  result: z
    .string()
    .describe('Редактираният текст – само той, без кавички, заглавия и обяснения.'),
  changes: z
    .array(z.string())
    .describe('1 до 3 кратки бележки на български какво е променено и защо.'),
});