import type { ToolIconName } from '../tools/types';

export function ToolIcon({ name }: { name: ToolIconName }) {
  if (name === 'image') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <circle cx="9" cy="10" r="1.4" fill="currentColor" />
        <path d="M6.5 16.5 10 13l2.2 2.1 2.3-2.6 3 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    );
  }
  return null;
}
