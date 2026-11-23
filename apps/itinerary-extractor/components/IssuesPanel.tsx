import type { Issue } from '@/lib/checks';

export function IssuesPanel({ issues }: { issues: Issue[] }) {
  if (issues.length === 0) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
        ✓ Проверките не откриха проблеми.
      </div>
    );
  }

  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');

  return (
    <div className="space-y-2 rounded-lg border p-3 text-sm">
      {[...errors, ...warnings].map((i, idx) => (
        <p key={idx} className={i.severity === 'error' ? 'text-red-700' : 'text-amber-700'}>
          {i.severity === 'error' ? '✗' : '⚠'}{' '}
          {i.segmentId && (
            // Линк към картата на сегмента във формата
            <a href={`#segment-${i.segmentId}`} className="font-mono text-xs underline">
              {i.segmentId}
            </a>
          )}{' '}
          {i.message}
        </p>
      ))}
    </div>
  );
}