import { useId } from 'react';
import type { ToolThumbnail } from '../tools/types';

export function ToolArtwork({ name }: { name?: ToolThumbnail }) {
  return (
    <div className="tool-artwork" data-artwork={name ?? 'soft-field'} aria-hidden="true">
      {name === 'form-studio' ? <FormStudioScene /> : null}
      {name === 'pdf-pages' ? <PdfPagesScene /> : null}
      {name !== 'form-studio' && name !== 'pdf-pages' ? <SoftFieldScene /> : null}
    </div>
  );
}

function FormStudioScene() {
  const rawId = useId().replace(/:/g, '');
  const wash = `${rawId}-wash`;
  const photo = `${rawId}-photo`;
  const sheen = `${rawId}-sheen`;

  return (
    <svg className="tool-artwork-svg" viewBox="0 0 640 420" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={wash} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--artwork-wash-start)" />
          <stop offset="52%" stopColor="var(--artwork-wash-middle)" />
          <stop offset="100%" stopColor="var(--artwork-wash-end)" />
        </linearGradient>
        <linearGradient id={photo} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--artwork-sky)" />
          <stop offset="100%" stopColor="var(--artwork-photo-end)" />
        </linearGradient>
        <linearGradient id={sheen} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--artwork-sheen)" stopOpacity="0.85" />
          <stop offset="100%" stopColor="var(--artwork-sheen)" stopOpacity="0" />
        </linearGradient>
      </defs>

      <rect width="640" height="420" fill={`url(#${wash})`} />
      <circle cx="86" cy="78" r="72" fill="var(--artwork-blob-a)" />
      <circle cx="560" cy="340" r="96" fill="var(--artwork-blob-b)" />
      <circle cx="470" cy="64" r="42" fill="var(--artwork-blob-c)" />

      <g transform="translate(36 168)">
        <rect width="168" height="78" rx="16" fill="var(--artwork-paper)" />
        <path
          d="M22 48c18-16 28-16 40-2 10 12 22 8 34-8 8-10 20-12 36-4"
          fill="none"
          stroke="var(--artwork-accent)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <text x="22" y="28" fill="var(--artwork-muted)" fontSize="12" fontFamily="inherit">
          Signature
        </text>
      </g>

      <g transform="translate(188 42)">
        <rect x="16" y="18" width="236" height="312" rx="22" fill="var(--artwork-shadow)" />
        <rect width="236" height="312" rx="22" fill="var(--artwork-frame)" />
        <rect x="16" y="16" width="204" height="280" rx="16" fill={`url(#${photo})`} />
        <path
          d="M48 214c18-28 34-42 54-42s36 14 54 42c14 22 28 34 48 42v40H28v-28c16-8 16-10 20-12z"
          fill="var(--artwork-jacket)"
        />
        <circle cx="118" cy="112" r="42" fill="var(--artwork-skin)" />
        <path
          d="M78 108c2-40 22-62 40-62 22 0 40 20 42 54-16 4-28-8-40-8-14 0-26 12-42 16z"
          fill="var(--artwork-hair)"
        />
        <rect x="16" y="16" width="204" height="70" rx="16" fill={`url(#${sheen})`} />
        <CropCorners x={28} y={28} width={180} height={246} />
      </g>

      <g transform="translate(458 168)">
        <rect width="146" height="92" rx="16" fill="var(--artwork-paper)" />
        <text x="16" y="34" fill="var(--artwork-muted)" fontSize="12" fontFamily="inherit">
          Passport
        </text>
        <text x="16" y="62" fill="var(--artwork-ink)" fontSize="20" fontFamily="inherit" fontWeight="650">
          200 × 230
        </text>
      </g>
    </svg>
  );
}

function CropCorners({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  const arm = 18;
  const corners = [
    `M ${x} ${y + arm} V ${y} H ${x + arm}`,
    `M ${x + width - arm} ${y} H ${x + width} V ${y + arm}`,
    `M ${x + width} ${y + height - arm} V ${y + height} H ${x + width - arm}`,
    `M ${x + arm} ${y + height} H ${x} V ${y + height - arm}`,
  ];
  return (
    <g fill="none" stroke="var(--artwork-accent)" strokeWidth="3" strokeLinecap="round">
      {corners.map((path) => (
        <path key={path} d={path} />
      ))}
    </g>
  );
}

function PdfPagesScene() {
  const rawId = useId().replace(/:/g, '');
  const wash = `${rawId}-pdf-wash`;
  const photo = `${rawId}-pdf-photo`;

  return (
    <svg className="tool-artwork-svg" viewBox="0 0 640 420" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={wash} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--artwork-wash-start)" />
          <stop offset="52%" stopColor="var(--artwork-wash-middle)" />
          <stop offset="100%" stopColor="var(--artwork-wash-end)" />
        </linearGradient>
        <linearGradient id={photo} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--artwork-sky)" />
          <stop offset="100%" stopColor="var(--artwork-photo-end)" />
        </linearGradient>
      </defs>

      <rect width="640" height="420" fill={`url(#${wash})`} />
      <circle cx="92" cy="86" r="70" fill="var(--artwork-blob-a)" />
      <circle cx="548" cy="332" r="92" fill="var(--artwork-blob-b)" />
      <circle cx="468" cy="70" r="38" fill="var(--artwork-blob-c)" />

      <g transform="translate(78 78) rotate(-8)">
        <rect width="168" height="214" rx="18" fill="var(--artwork-shadow)" />
        <rect width="168" height="214" rx="18" fill="var(--artwork-paper)" />
        <rect x="16" y="16" width="136" height="118" rx="12" fill={`url(#${photo})`} />
        <circle cx="52" cy="52" r="12" fill="var(--artwork-blob-c)" />
        <path d="M28 112c18-22 30-30 46-30s30 10 48 30v22H28z" fill="var(--artwork-jacket)" />
        <text x="18" y="168" fill="var(--artwork-muted)" fontSize="14" fontFamily="inherit">
          1
        </text>
      </g>

      <g transform="translate(236 58)">
        <rect x="14" y="16" width="188" height="248" rx="20" fill="var(--artwork-shadow)" />
        <rect width="188" height="248" rx="20" fill="var(--artwork-frame)" />
        <rect x="16" y="16" width="156" height="168" rx="14" fill={`url(#${photo})`} />
        <path d="M36 150c16-24 30-34 48-34s34 12 52 34v34H36z" fill="var(--artwork-jacket)" />
        <circle cx="86" cy="78" r="22" fill="var(--artwork-skin)" />
        <text x="18" y="214" fill="var(--artwork-ink)" fontSize="18" fontFamily="inherit" fontWeight="650">
          2
        </text>
      </g>

      <g transform="translate(430 118) rotate(7)">
        <rect width="150" height="196" rx="18" fill="var(--artwork-shadow)" />
        <rect width="150" height="196" rx="18" fill="var(--artwork-paper)" />
        <path
          d="M28 28h62l32 32v108H28z"
          fill="none"
          stroke="var(--artwork-accent)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M90 28v32h32" fill="none" stroke="var(--artwork-accent)" strokeWidth="3" strokeLinejoin="round" />
        <text x="40" y="118" fill="var(--artwork-ink)" fontSize="22" fontFamily="inherit" fontWeight="700">
          PDF
        </text>
      </g>
    </svg>
  );
}

function SoftFieldScene() {
  const rawId = useId().replace(/:/g, '');
  const wash = `${rawId}-field`;
  return (
    <svg className="tool-artwork-svg" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id={wash} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="var(--artwork-wash-start)" />
          <stop offset="100%" stopColor="var(--artwork-wash-end)" />
        </linearGradient>
      </defs>
      <rect width="640" height="360" rx="0" fill={`url(#${wash})`} />
      <circle cx="480" cy="120" r="70" fill="var(--artwork-blob-a)" />
      <circle cx="180" cy="240" r="88" fill="var(--artwork-blob-b)" />
    </svg>
  );
}
