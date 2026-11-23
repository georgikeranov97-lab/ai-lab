import { useState } from 'react';
import type { Itinerary } from '@/lib/schema';

export function JsonView({ itinerary }: { itinerary: Itinerary }) {
  const [copied, setCopied] = useState(false);
  const json = JSON.stringify(itinerary, null, 2);

  async function copy() {
    await navigator.clipboard.writeText(json);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-2">
      <button onClick={copy} className="rounded border px-3 py-1 text-xs hover:bg-gray-100">
        {copied ? '✓ Копирано' : 'Копирай JSON'}
      </button>
      <pre className="max-h-[70vh] overflow-auto rounded-lg bg-gray-900 p-4 text-xs text-gray-100">
        {json}
      </pre>
    </div>
  );
}