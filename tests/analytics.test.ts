import { describe, expect, it } from 'vitest';
import { aggregateDailyImpressions } from '@/lib/analytics/impressions';

describe('aggregateDailyImpressions', () => {
  const fixedNow = new Date('2026-12-24T12:00:00Z');

  it('returns 7 zero-filled days when there are no impressions', () => {
    const summary = aggregateDailyImpressions([], 7, 'UTC', fixedNow);

    expect(summary.days).toBe(7);
    expect(summary.points).toHaveLength(7);
    expect(summary.totalInPeriod).toBe(0);
    expect(summary.maxCount).toBe(0);
    expect(summary.points[0]?.dateKey).toBe('2026-12-18');
    expect(summary.points[6]?.dateKey).toBe('2026-12-24');
  });

  it('aggregates daily counts for 7 and 30 day ranges and ignores out-of-range records', () => {
    const records = [
      { shown_at: '2026-12-24T08:00:00Z' },
      { shown_at: '2026-12-24T09:30:00Z' },
      { shown_at: '2026-12-20T15:00:00Z' },
      { shown_at: '2026-12-01T10:00:00Z' },
      { shown_at: '2026-10-01T10:00:00Z' },
    ];

    const summary7 = aggregateDailyImpressions(records, 7, 'UTC', fixedNow);
    expect(summary7.points).toHaveLength(7);
    expect(summary7.totalInPeriod).toBe(3);
    expect(summary7.maxCount).toBe(2);
    expect(summary7.points.find((p) => p.dateKey === '2026-12-24')?.count).toBe(2);
    expect(summary7.points.find((p) => p.dateKey === '2026-12-20')?.count).toBe(1);

    const summary30 = aggregateDailyImpressions(records, 30, 'UTC', fixedNow);
    expect(summary30.points).toHaveLength(30);
    expect(summary30.totalInPeriod).toBe(4);
    expect(summary30.points.find((p) => p.dateKey === '2026-12-01')?.count).toBe(1);
  });
});
