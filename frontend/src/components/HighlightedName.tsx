import { getHighlightSegments } from '../utils/arabic';

interface HighlightedNameProps {
  name: string;
  query: string;
}

export function HighlightedName({ name, query }: HighlightedNameProps) {
  const segments = getHighlightSegments(name, query);
  return (
    <span>
      {segments.map((seg, idx) =>
        seg.highlighted ? (
          <mark
            key={idx}
            className="rounded-[2px] bg-amber-200/80 text-slate-950"
          >
            {seg.text}
          </mark>
        ) : (
          <span key={idx}>{seg.text}</span>
        ),
      )}
    </span>
  );
}

