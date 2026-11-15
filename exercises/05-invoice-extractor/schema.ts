import { z } from 'zod';

const LineItem = z.object({
    description: z.string().describe('Описание на реда, както е във фактурата'),
    quantity: z.number().describe('Количество'),
    unitPrice: z.number().describe('Единична цена без валута; отрицателна при отстъпка'),
    total: z.number().describe('Стойност на реда; отрицателна при отстъпка')
});

export const Invoice = z.object({
    supplier: z.object({
        name: z.string().describe('Фирмата, която е издала фактурата'),
        vatNumber: z.string().nullable().describe('ДДС или данъчен номер (CIF, NIF, ЕИК). null, ако липсва в текста'),
        address: z.string().nullable().describe('Адрес на фирмата; null, ако липсва')
    }),
    invoiceNumber: z.string(),
    issueDate: z.string().describe('Дата на издаване във формат YYYY-MM-DD'),
    dueDate: z.string().nullable().describe('Краен срок за плащане във формат YYYY-MM-DD. null, ако липсва'),
    currency: z.string().describe('ISO код на валутата, напр. EUR'),
    lineItems: z.array(LineItem).describe('Всички редове от фактурата, включително отстъпки'),
    subtotal: z.number().describe('Сума без ДДС'),
    vatAmount: z.number().nullable().describe('Сума на ДДС. null, ако не е посочена отделно (напр. „IVA incluido“)'),
    total: z.number().describe('Крайна сума по фактурата'),
    paymentStatus: z.enum(['paid', 'unpaid', 'unknown'])
});

export type Invoice = z.infer<typeof Invoice>;