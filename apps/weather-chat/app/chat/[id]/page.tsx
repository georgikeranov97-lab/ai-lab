import Link from 'next/link';
import { Chat } from '@/components/chat';
import { listChats, loadChat } from '@/lib/chat-store';
import type { ChatMessage } from '@/lib/tools';

export default async function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params; // в Next.js 15+ params е Promise
  const [messages, chats] = await Promise.all([loadChat(id), listChats()]);

  return (
    <div className="flex h-dvh">
      <aside className="w-64 shrink-0 overflow-y-auto border-r p-4">
        <Link href="/" className="mb-4 block rounded-lg border px-3 py-2 text-center">
          + Нов разговор
        </Link>
        <nav aria-label="Разговори">
          <ul className="space-y-1 text-sm">
            {chats.map((chat) => (
              <li key={chat.id}>
                <Link
                  href={`/chat/${chat.id}`}
                  aria-current={chat.id === id ? 'page' : undefined}
                  className={`block truncate rounded px-2 py-1 hover:bg-gray-100 ${
                    chat.id === id ? 'bg-gray-100 font-semibold' : ''
                  }`}
                >
                  {chat.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>

      {/* key={id}: при смяна на чата useChat започва на чисто */}
      <Chat
        key={id}
        id={id}
        initialMessages={messages as ChatMessage[]}
      />
    </div>
  );
}