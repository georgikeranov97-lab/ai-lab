import 'dotenv/config';
import {generateText} from 'ai';
import {anthropic} from '@ai-sdk/anthropic';

const model = anthropic('claude-haiku-4-5');
const review = 'Хотелът беше чист, но закуската разочарова, а персоналът не говореше английски.';
const zeroShot = `Оцени настроението на отзива: ${review}`;
const fewShot = `Оцени настроението на отзива. Отговори в същия формат като примерите.

<example>
Отзив: Прекрасна гледка и много любезен персонал!
Отговор: ПОЛОЖИТЕЛНО | 5/5 | гледка, персонал
</example>
<example>
Отзив: Шумно, мръсно и скъпо.
Отговор: ОТРИЦАТЕЛНО | 1/5 | шум, чистота, цена
</example>
<example>
Отзив: Добро място, но далеч от центъра.
Отговор: СМЕСЕНО | 3/5 | местоположение
</example>

Отзив: ${review}
Отговор:`;

for (const [name, prompt] of [['Без примери', zeroShot], ['С примери', fewShot]]) {
    const {text} = await generateText({model, prompt});
    console.log(`\n=== ${name} ===\n${text}`);
}