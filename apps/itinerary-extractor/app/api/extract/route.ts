import {z} from 'zod';
import {APICallError, NoObjectGeneratedError} from 'ai';
import {extractItinerary} from '@/lib/extract';

export const maxDuration = 60; // До 3 опита по няколко секунди – даваме на функцията до 60 s

// Валидираме и входа – той идва от браузъра, не му вярваме
const Body = z.object({
    text:
        z.string()
        .trim()
        .min(20, 'Текстът е твърде кратък – постави поне един имейл.')
        .max(30000, 'Текстът е твърде дълъг (максимум 30 000 знака).'),
    model: z.enum(['haiku', 'sonnet']).default('haiku'),
});

export async function POST(req: Request) {

    const json = await req.json().catch(() => null);
    const parsed = Body.safeParse(json);
    
    if (!parsed.success) {
        return Response.json({
            error: z.prettifyError(parsed.error)
        }, {status: 400});
    }

    try {
        const result = await extractItinerary(parsed.data.text, parsed.data.model);
        return Response.json(result);
    } catch (error) {

        console.error(error);

        if (NoObjectGeneratedError.isInstance(error)) {
            return Response.json(
                {error: 'Моделът не успя да върне валиден маршрут. Опитай отново или избери Sonnet.'},
                {status: 422},
            );
        }

        if (APICallError.isInstance(error) && (error.statusCode === 429 || error.statusCode === 529)) {
            return Response.json(
                {error: 'Прекалено много заявки. Опитай по-късно.'},
                {status: 503}
            )
        }
        return Response.json({error: 'Неочаквана грешка'}, {status: 500});
    }
}