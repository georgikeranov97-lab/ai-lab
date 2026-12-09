import type { UIMessage } from 'ai';
import { sql } from './db';

export type ChatSummary = {
    id: string;
    title: string;
    updated_at: string
};

/** Връща записаните съобщения или [] за нов чат. */
export async function loadChat(id: string): Promise<UIMessage[]> {
  const rows = await sql`SELECT messages FROM chats WHERE id = ${id}`;
  return rows.length > 0 ? (rows[0].messages as UIMessage[]) : [];
}

/** Записва целия разговор. Създава реда, ако чатът е нов (upsert). */
export async function saveChat({ id, messages }: { id: string; messages: UIMessage[] }) {
  const title = makeTitle(messages);
  await sql`
    INSERT INTO chats (id, title, messages)
    VALUES (${id}, ${title}, ${JSON.stringify(messages)}::jsonb)
    ON CONFLICT (id) DO UPDATE
      SET messages = EXCLUDED.messages,
          updated_at = now()
  `;
}

/** Последните 20 разговора за страничното меню. */
export async function listChats(): Promise<ChatSummary[]> {
  const rows = await sql`
    SELECT id, title, updated_at FROM chats
    ORDER BY updated_at DESC
    LIMIT 20
  `;
  return rows as ChatSummary[];
}

/** Заглавие от първото потребителско съобщение. */
function makeTitle(messages: UIMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user');
  const text = firstUser?.parts.find((p) => p.type === 'text')?.text ?? 'Нов разговор';
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
}