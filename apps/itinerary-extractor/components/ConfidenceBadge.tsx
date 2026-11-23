import type { Segment } from '@/lib/schema';

const STYLES: Record<Segment['confidence'], { label: string; className: string }> = {
  high: { label: 'висока увереност', className: 'bg-green-100 text-green-800' },
  medium: { label: 'средна увереност', className: 'bg-amber-100 text-amber-800' },
  low: { label: 'ниска увереност', className: 'bg-red-100 text-red-800' },
};

export function ConfidenceBadge({ confidence }: { confidence: Segment['confidence'] }) {
  const { label, className } = STYLES[confidence];
  return <span className={`rounded-full px-2 py-0.5 text-xs ${className}`}>{label}</span>;
}