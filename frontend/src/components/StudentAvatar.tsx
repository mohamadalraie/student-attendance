interface StudentAvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'default' | 'present' | 'absent';
}

const PALETTES = [
  'bg-indigo-100 text-indigo-700 ring-indigo-200/70',
  'bg-sky-100 text-sky-700 ring-sky-200/70',
  'bg-violet-100 text-violet-700 ring-violet-200/70',
  'bg-teal-100 text-teal-700 ring-teal-200/70',
  'bg-amber-100 text-amber-800 ring-amber-200/70',
  'bg-cyan-100 text-cyan-700 ring-cyan-200/70',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '؟';
  if (parts.length === 1) return parts[0].slice(0, 1);
  return `${parts[0].slice(0, 1)}${parts[parts.length - 1].slice(0, 1)}`;
}

function hashName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return hash;
}

export function StudentAvatar({
  name,
  size = 'md',
  tone = 'default',
}: StudentAvatarProps) {
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-12 w-12 text-base'
        : 'h-10 w-10 text-sm';

  const toneClass =
    tone === 'present'
      ? 'bg-emerald-100 text-emerald-700 ring-emerald-200'
      : tone === 'absent'
        ? 'bg-rose-100 text-rose-700 ring-rose-200'
        : PALETTES[hashName(name) % PALETTES.length];

  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-xl font-bold ring-1 ${sizeClass} ${toneClass}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
}

