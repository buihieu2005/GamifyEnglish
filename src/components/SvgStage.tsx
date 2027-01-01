import { useMemo } from 'react';
import { ImageOff } from 'lucide-react';
import { sanitizeSvg } from '../lib/svg';

interface SvgStageProps {
  svg: string;
  className?: string;
  emptyLabel?: string;
}

export function SvgStage({
  svg,
  className = '',
  emptyLabel = 'No vector visual yet',
}: SvgStageProps) {
  const sanitized = useMemo(() => sanitizeSvg(svg).svg, [svg]);

  if (!sanitized) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/80 p-6 text-slate-400 ${className}`}
      >
        <ImageOff className="h-8 w-8 stroke-[1.6]" />
        <span className="text-xs font-medium">{emptyLabel}</span>
      </div>
    );
  }

  return (
    <div
      className={`vector-stage flex items-center justify-center overflow-hidden ${className}`}
      aria-label="Flashcard vector illustration"
      dangerouslySetInnerHTML={{ __html: sanitized }}
    />
  );
}
