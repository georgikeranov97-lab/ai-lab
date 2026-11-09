import 'dotenv/config';
import {generateText} from 'ai';
import {anthropic} from '@ai-sdk/anthropic';

const model = anthropic('claude-haiku-4-5');

const vague = 'Tell me more about Seville.';

const clear = `I am writing a small guide for travelers visiting Spain for the first time
    Write me a short guide about Seville in exactly 3 sentences.
    1. What is famous in Seville?
    2. When is the best time to visit?
    3. One practical advice for travelers
    Without adding any extra information.
`;

for (const [name, prompt] of  [['Vague', vague], ['Clear', clear]]) {
    const {text, usage} = await generateText({model, prompt});
    console.log(`\n=== ${name} (${usage.outputTokens} output tokens) ===\n${text}`);
}