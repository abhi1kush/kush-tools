import { describe, expect, it } from 'vitest';
import { isNightAt, resolveTheme } from './themeSchedule';

function at(hour: number, minute: number): Date {
  return new Date(2026, 5, 15, hour, minute, 0);
}

describe('auto theme schedule', () => {
  it('uses night from 6:00 PM until 6:00 AM', () => {
    expect(isNightAt(at(5, 59))).toBe(true);
    expect(isNightAt(at(6, 0))).toBe(false);
    expect(isNightAt(at(17, 59))).toBe(false);
    expect(isNightAt(at(18, 0))).toBe(true);
    expect(isNightAt(at(23, 0))).toBe(true);
    expect(isNightAt(at(0, 0))).toBe(true);
  });

  it('lets an explicit light or night choice override the clock', () => {
    expect(resolveTheme('auto', at(5, 59))).toBe('night');
    expect(resolveTheme('auto', at(6, 0))).toBe('light');
    expect(resolveTheme('auto', at(17, 59))).toBe('light');
    expect(resolveTheme('auto', at(18, 0))).toBe('night');
    expect(resolveTheme('auto', at(23, 0))).toBe('night');
    expect(resolveTheme('auto', at(0, 0))).toBe('night');
    expect(resolveTheme('light', at(23, 0))).toBe('light');
    expect(resolveTheme('night', at(12, 0))).toBe('night');
  });
});
