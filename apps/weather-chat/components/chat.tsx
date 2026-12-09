'use client';

import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Streamdown } from 'streamdown';
import type { ChatMessage } from '@/lib/tools';
import { WeatherCard, WeatherSkeleton } from './weather-card';
import { StationCard } from './station-card';

type ChatProps = { id: string; initialMessages: ChatMessage[] };

export function Chat({ id, initialMessages }: ChatProps) {
  const router = useRouter();
  const [input, setInput] = useState('');

  const { messages, sendMessage, status, stop, regenerate, error } = useChat<ChatMessage>({
    id,                          // кой чат е това
    messages: initialMessages,   // историята от базата
    transport: new DefaultChatTransport({
      api: '/api/chat',
      // Пращаме само последното съобщение – историята е на сървъра
      prepareSendMessagesRequest({ messages, id }) {
        return { body: { message: messages[messages.length - 1], id } };
      },
    }),
    // Обновява страничното меню (заглавие, ред) след всеки отговор
    onFinish: () => router.refresh(),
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
    <main className="mx-auto flex h-dvh w-full max-w-2xl flex-1 flex-col p-4">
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
                switch (part.type) {
                    case 'text':
                    return message.role === 'user' ? (
                        <p key={i} className="whitespace-pre-wrap">{part.text}</p>
                    ) : (
                        <Streamdown
                        key={i}
                        isAnimating={status === 'streaming' && message.id === lastMessage?.id}
                        >
                        {part.text}
                        </Streamdown>
                    );

                    // Типизирано име: tool-${toolName}
                    case 'tool-showWeather':
                    switch (part.state) {
                        case 'input-streaming': // моделът още пише аргументите
                        case 'input-available': // аргументите са готови, execute() работи
                        return <WeatherSkeleton key={part.toolCallId} city={part.input?.city} />;
                        case 'output-available':
                        return <WeatherCard key={part.toolCallId} data={part.output} />;
                        case 'output-error':
                        return (
                            <p key={part.toolCallId} role="alert" className="text-sm text-red-700">
                            ⚠️ {part.errorText}
                            </p>
                        );
                        default:
                        return null;
                    }

                    case 'tool-getStationObservation':
                        switch (part.state) {
                            case 'input-streaming':
                            case 'input-available':
                            return (
                                <div
                                key={part.toolCallId}
                                role="status"
                                className="my-2 h-40 w-full max-w-md animate-pulse rounded-2xl border bg-emerald-50 p-4 text-sm text-gray-500"
                                >
                                Чета станцията{part.input?.stationId ? ` ${part.input.stationId}` : ''}…
                                </div>
                            );
                            case 'output-available':
                            return <StationCard key={part.toolCallId} data={part.output} />;
                            case 'output-error':
                            return (
                                <p key={part.toolCallId} role="alert" className="text-sm text-red-700">
                                ⚠️ {part.errorText}
                                </p>
                            );
                            default:
                            return null;
                        }

                    default:
                    return null; // step-start и др.
                }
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