import { useState } from 'react';
import { Itinerary, type Segment } from '@/lib/schema';
import type { Issue } from '@/lib/checks';
import { SegmentFields } from './SegmentFields';

type Props = {
  itinerary: Itinerary;
  issues: Issue[];
  onChange: (itinerary: Itinerary) => void;
};

const inputClass = 'w-full rounded border px-2 py-1 text-sm';

export function ItineraryForm({ itinerary, issues, onChange }: Props) {
  const [confirmed, setConfirmed] = useState<string | null>(null);

  const update = (patch: Partial<Itinerary>) => {
    setConfirmed(null);
    onChange({ ...itinerary, ...patch });
  };

  const updateSegment = (next: Segment) =>
    update({ segments: itinerary.segments.map((s) => (s.id === next.id ? next : s)) });

  const removeSegment = (id: string) =>
    update({ segments: itinerary.segments.filter((s) => s.id !== id) });

  const unsureCount = itinerary.segments.reduce((n, s) => n + s.uncertainFields.length, 0);
  const errorCount = issues.filter((i) => i.severity === 'error').length;

  function handleConfirm() {
    // Последна проверка със същата Zod схема, с която валидирахме отговора на модела
    const result = Itinerary.safeParse(itinerary);
    setConfirmed(result.success ? 'ok' : result.error.issues.map((i) => i.message).join('; '));
  }

  return (
    <div className="space-y-4">
      {/* Общи данни за пътуването */}
      <div className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
        <label className="text-xs text-gray-500 sm:col-span-2">
          Име на пътуването
          <input
            className={inputClass}
            value={itinerary.tripName}
            onChange={(e) => update({ tripName: e.target.value })}
          />
        </label>
        <label className="text-xs text-gray-500">
          От
          <input
            type="date"
            className={inputClass}
            value={itinerary.startDate}
            onChange={(e) => update({ startDate: e.target.value })}
          />
        </label>
        <label className="text-xs text-gray-500">
          До
          <input
            type="date"
            className={inputClass}
            value={itinerary.endDate}
            onChange={(e) => update({ endDate: e.target.value })}
          />
        </label>
        <label className="text-xs text-gray-500 sm:col-span-2">
          Пътници (разделени със запетая)
          <input
            className={inputClass}
            value={itinerary.travelers.join(', ')}
            onChange={(e) =>
              update({
                travelers: e.target.value
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
      </div>

      {/* Сегментите */}
      {itinerary.segments.map((s) => (
        <SegmentFields
          key={s.id}
          segment={s}
          issues={issues.filter((i) => i.segmentId === s.id)}
          onChange={updateSegment}
          onRemove={() => removeSegment(s.id)}
        />
      ))}

      {/* Какво е пропуснал моделът */}
      {itinerary.ignoredContent.length > 0 && (
        <div className="rounded-lg bg-gray-50 p-3 text-xs text-gray-600">
          <p className="mb-1 font-medium">Пропуснато от модела (не е част от маршрута):</p>
          <ul className="list-disc pl-5">
            {itinerary.ignoredContent.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Потвърждение */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleConfirm}
          disabled={errorCount > 0}
          className="rounded-lg bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 disabled:bg-gray-300"
        >
          Потвърди маршрута
        </button>
        <span className="text-xs text-gray-500">
          {errorCount > 0
            ? `Първо поправи ${errorCount} ${errorCount === 1 ? 'грешка' : 'грешки'}.`
            : unsureCount > 0
              ? `Остават ${unsureCount} несигурни полета (в жълто).`
              : 'Всички полета са проверени.'}
        </span>
      </div>
      {confirmed === 'ok' && (
        <p className="text-sm text-green-700">✓ Маршрутът е валиден. Виж го в раздел „JSON“.</p>
      )}
      {confirmed && confirmed !== 'ok' && (
        <p className="text-sm text-red-700">Невалиден маршрут: {confirmed}</p>
      )}
    </div>
  );
}