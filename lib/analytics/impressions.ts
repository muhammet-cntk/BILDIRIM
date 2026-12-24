export interface ImpressionRecord {
  shown_at: string;
}

export interface DailyImpressionPoint {
  dateKey: string;
  label: string;
  count: number;
}

export interface DailyImpressionSummary {
  days: 7 | 30;
  points: DailyImpressionPoint[];
  totalInPeriod: number;
  maxCount: number;
}

function formatDateKey(date: Date, timeZone: string): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
    const month = parts.find((p) => p.type === 'month')?.value ?? '01';
    const day = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${year}-${month}-${day}`;
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function formatShortLabel(dateKey: string): string {
  const [, month, day] = dateKey.split('-');
  return `${day}.${month}`;
}

export function getRecentImpressionsStartIso(days = 30, now = new Date()): string {
  return new Date(now.getTime() - days * 86_400_000).toISOString();
}

export function aggregateDailyImpressions(
  impressions: ImpressionRecord[],
  days: 7 | 30,
  timeZone = 'Europe/Istanbul',
  now = new Date(),
): DailyImpressionSummary {
  const countsByDay = new Map<string, number>();
  const points: DailyImpressionPoint[] = [];

  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const d = new Date(now.getTime() - offset * 86_400_000);
    const key = formatDateKey(d, timeZone);
    if (!countsByDay.has(key)) {
      countsByDay.set(key, 0);
      points.push({
        dateKey: key,
        label: formatShortLabel(key),
        count: 0,
      });
    }
  }

  for (const record of impressions) {
    const parsed = new Date(record.shown_at);
    if (Number.isNaN(parsed.getTime())) continue;
    const key = formatDateKey(parsed, timeZone);
    if (countsByDay.has(key)) {
      countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
    }
  }

  let totalInPeriod = 0;
  let maxCount = 0;

  for (const point of points) {
    const value = countsByDay.get(point.dateKey) ?? 0;
    point.count = value;
    totalInPeriod += value;
    if (value > maxCount) {
      maxCount = value;
    }
  }

  return {
    days,
    points,
    totalInPeriod,
    maxCount,
  };
}
