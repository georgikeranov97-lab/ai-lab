import type { ModelKey } from '@/lib/extract';
 
export type Sample = { name: string; text: string };
 
type Props = {
  text: string;
  onTextChange: (text: string) => void;
  samples: Sample[];
  model: ModelKey;
  onModelChange: (model: ModelKey) => void;
  loading: boolean;
  onSubmit: () => void;
};
 
const MAX_LENGTH = 30_000; // същото ограничение като в route.ts
 
export function EmailInput({
  text,
  onTextChange,
  samples,
  model,
  onModelChange,
  loading,
  onSubmit,
}: Props) {
  const tooShort = text.trim().length < 20;
 
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {samples.map((s) => (
          <button
            key={s.name}
            onClick={() => onTextChange(s.text)}
            className="rounded-full border px-3 py-1 text-xs hover:bg-gray-100"
          >
            {s.name}
          </button>
        ))}
      </div>
 
      <textarea
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        maxLength={MAX_LENGTH}
        rows={22}
        placeholder="Постави тук един или няколко имейла за полети, хотели, коли, влакове или билети…"
        className="w-full rounded-lg border p-3 font-mono text-xs leading-relaxed"
      />
 
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm">
          {(['haiku', 'sonnet'] as const).map((m) => (
            <label key={m} className="flex items-center gap-1">
              <input
                type="radio"
                name="model"
                checked={model === m}
                onChange={() => onModelChange(m)}
              />
              {m === 'haiku' ? 'Haiku (бърз)' : 'Sonnet (по-точен)'}
            </label>
          ))}
        </div>
        <span className="text-xs text-gray-400">
          {text.length.toLocaleString('bg-BG')} / {MAX_LENGTH.toLocaleString('bg-BG')}
        </span>
      </div>
 
      <button
        onClick={onSubmit}
        disabled={loading || tooShort}
        className="w-full rounded-lg bg-blue-600 py-2.5 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-gray-300"
      >
        {loading ? 'Извличане…' : 'Извлечи маршрута'}
      </button>
    </section>
  );
}
 