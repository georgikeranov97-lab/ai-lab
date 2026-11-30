'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { useState, type FormEvent } from 'react';
import { Streamdown } from 'streamdown';

export default function ChatPage() {
  // В AI SDK 5+ input-ът е твой state, не на useChat
  const [input, setInput] = useState('');

  const {
    messages,
    sendMessage,
    status,
    stop,
    regenerate,
    error
  } = useChat({
    transport: new DefaultChatTransport({ api: '/api/chat' }),
  });

  // submitted = чакаме първия токен; streaming = токените текат
  const isBusy = status === 'submitted' || status === 'streaming';
  const lastMessage = messages.at(-1);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isBusy) return;
    sendMessage({ text });
    setInput('');
  }

  return (
    <main className="mx-auto flex h-dvh max-w-2xl flex-col p-4">
      <h1 className="mb-4 text-xl font-semibold">Weather Chat</h1>

      {/* role="log" казва на екранните четци, че тук се добавят съобщения */}
      <div role="log" className="flex-1 space-y-4 overflow-y-auto">
        {messages.map((message) => (
          <div
            key={message.id}
            className={
              message.role === 'user'
                ? 'ml-auto max-w-[80%] rounded-2xl bg-blue-600 px-4 py-2 text-white'
                : 'max-w-[90%]'
            }
          >
            {message.parts.map((part, i) => {
              if (part.type === 'text') {
                return message.role === 'user' ? (
                  <p key={i} className="whitespace-pre-wrap">{part.text}</p>
                ) : (
                  <Streamdown
                    key={i}
                    // анимираме само съобщението, което се стриймва в момента
                    isAnimating={status === 'streaming' && message.id === lastMessage?.id}
                  >
                    {part.text}
                  </Streamdown>
                );
              }
              return null; // tool частите идват в упражнение 2
            })}
          </div>
        ))}

        {status === 'submitted' && (
          <p className="animate-pulse text-sm text-gray-500">Мисля…</p>
        )}

        {error && (
          <div className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-800">
            Нещо се обърка.{' '}
            <button type="button" onClick={() => regenerate()} className="underline">
              Опитай пак
            </button>
          </div>
        )}
      </div>

      {/* Regenerate: само когато е готово и последното е отговор на AI */}
      {status === 'ready' && lastMessage?.role === 'assistant' && (
        <button
          type="button"
          onClick={() => regenerate()}
          className="mb-2 self-start text-sm text-gray-600 underline"
        >
          ↻ Генерирай отново
        </button>
      )}

      <form onSubmit={handleSubmit} className="flex gap-2 border-t pt-4">
        <label htmlFor="chat-input" className="sr-only">
          Съобщение
        </label>
        <input
          id="chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Какво е времето в Севиля този уикенд?"
          disabled={error != null}
          className="flex-1 rounded-lg border px-3 py-2"
        />
        {isBusy ?
          <button type="button" onClick={() => stop()} className="rounded-lg border px-4 py-2">
            Стоп
          </button>
          :
          <button
            type="submit"
            disabled={!input.trim()}
            className="rounded-lg bg-blue-600 px-4 py-2 text-white disabled:opacity-50"
          >
            Изпрати
          </button>
        }
      </form>
    </main>
  );
}