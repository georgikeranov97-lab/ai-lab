import {z} from "zod";

export const EmailClassification = z.object({
    reason: z.string().describe('Едно кратко изречение защо е избрана класификацията'),
    category: z.enum([
        'booking_confirmation',
        'flight_disruption',
        'booking_change',
        'invoice',
        'marketing',
        'weather_alert',
        'complaint',
        'other'
    ]).describe('Основната тема на имейла'),
    urgency: z.enum(['low', 'medium', 'high']),
    sentiment: z.enum(['positive', 'neutral', 'negative'])
});

export type EmailClassification = z.infer<typeof EmailClassification>;

export type Email = {id: string; from: string; subject: string; body: string};
export type Label = {
    id: string;
    category: EmailClassification['category'];
    urgency: EmailClassification['urgency'];
    sentiment: EmailClassification['sentiment'];
};
