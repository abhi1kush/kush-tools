export type FormPreset = {
  id: string;
  name: string;
  widthPx: number | null;
  heightPx: number | null;
  maxKilobytes: number | null;
  detail: string;
};

export const formPresets: FormPreset[] = [
  {
    id: 'passport-photo',
    name: 'Passport Photo',
    widthPx: 200,
    heightPx: 230,
    maxKilobytes: 50,
    detail: '200 × 230 px, max 50 KB',
  },
  {
    id: 'passport-photo-hd',
    name: 'Passport Photo HD',
    widthPx: 276,
    heightPx: 354,
    maxKilobytes: null,
    detail: '3.5 × 4.5 cm at 200 DPI (276 × 354 px)',
  },
  {
    id: 'signature',
    name: 'Signature',
    widthPx: 140,
    heightPx: 60,
    maxKilobytes: 20,
    detail: '140 × 60 px, max 20 KB',
  },
  {
    id: 'signature-wide',
    name: 'Signature Wide',
    widthPx: 276,
    heightPx: 118,
    maxKilobytes: null,
    detail: '3.5 × 1.5 cm at 200 DPI (276 × 118 px)',
  },
  {
    id: 'pan-card-photo',
    name: 'PAN Card Photo',
    widthPx: 213,
    heightPx: 213,
    maxKilobytes: 50,
    detail: '213 × 213 px, max 50 KB',
  },
  {
    id: 'pan-card-signature',
    name: 'PAN Card Signature',
    widthPx: 400,
    heightPx: 200,
    maxKilobytes: 50,
    detail: '400 × 200 px, max 50 KB',
  },
  {
    id: 'custom',
    name: 'Custom',
    widthPx: null,
    heightPx: null,
    maxKilobytes: null,
    detail: 'Choose your own size',
  },
];

export function presetStillMatches(
  presetId: string,
  widthPx: number,
  heightPx: number,
  maxKilobytes: number | null,
): string {
  const preset = formPresets.find((item) => item.id === presetId);
  if (!preset || preset.id === 'custom' || preset.widthPx == null || preset.heightPx == null) {
    return 'custom';
  }
  if (preset.widthPx === widthPx && preset.heightPx === heightPx && preset.maxKilobytes === maxKilobytes) {
    return preset.id;
  }
  return 'custom';
}
