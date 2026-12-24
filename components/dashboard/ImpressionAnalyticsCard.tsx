'use client';

import { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { aggregateDailyImpressions, ImpressionRecord } from '@/lib/analytics/impressions';

interface ImpressionAnalyticsCardProps {
  impressions: ImpressionRecord[];
  totalEvents: number;
  totalImpressions: number;
  timezone: string;
  isDemoMode: boolean;
}

export function ImpressionAnalyticsCard({
  impressions,
  totalEvents,
  totalImpressions,
  timezone,
  isDemoMode,
}: ImpressionAnalyticsCardProps) {
  const [range, setRange] = useState<7 | 30>(7);

  const summary = useMemo(
    () => aggregateDailyImpressions(impressions, range, timezone),
    [impressions, range, timezone],
  );

  const hasAnyImpressions = summary.totalInPeriod > 0 || totalImpressions > 0;

  return (
    <section
      aria-label="Gösterim Analitiği"
      className="rounded-lg border border-neutral-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-neutral-900">
              Olay ve Gösterim Analitiği
            </h2>
            {isDemoMode && (
              <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                Demo Modu
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-neutral-500">
            Yalnızca ölçülen mağaza olayları ve storefront bildirim gösterimleri raporlanır.
          </p>
        </div>

        <div
          role="group"
          aria-label="Zaman aralığı"
          className="flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-50 p-0.5"
        >
          <button
            type="button"
            aria-pressed={range === 7}
            onClick={() => setRange(7)}
            className={`rounded px-2.5 py-1 text-xs font-medium transition ${
              range === 7
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Son 7 Gün
          </button>
          <button
            type="button"
            aria-pressed={range === 30}
            onClick={() => setRange(30)}
            className={`rounded px-2.5 py-1 text-xs font-medium transition ${
              range === 30
                ? 'bg-white text-neutral-900 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            Son 30 Gün
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-md border border-neutral-200/80 bg-neutral-50/60 p-3.5">
          <p className="text-xs font-medium text-neutral-500">Toplam Olay</p>
          <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-neutral-900">
            {totalEvents}
          </p>
        </div>
        <div className="rounded-md border border-neutral-200/80 bg-neutral-50/60 p-3.5">
          <p className="text-xs font-medium text-neutral-500">Toplam Gösterim</p>
          <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-neutral-900">
            {totalImpressions}
          </p>
        </div>
        <div className="rounded-md border border-neutral-200/80 bg-neutral-50/60 p-3.5">
          <p className="text-xs font-medium text-neutral-500">Son {range} Gün Gösterimi</p>
          <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-neutral-900">
            {summary.totalInPeriod}
          </p>
        </div>
      </div>

      {!hasAnyImpressions ? (
        <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 px-4 py-8 text-center">
          <BarChart3 className="h-7 w-7 text-slate-400" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium text-slate-800">
            Henüz gösterim verisi yok
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-600">
            Storefront embed kodunu mağazanıza ekledikten sonra ziyaretçilere gösterilen her
            bildirim burada günlük grafik olarak izlenebilir.
          </p>
        </div>
      ) : (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-600">
            <span>Günlük Gösterimler ({range} gün)</span>
            <span>En yüksek günlük: {summary.maxCount}</span>
          </div>
          <div
            role="img"
            aria-label={`Son ${range} günlük bildirim gösterim grafiği, toplam ${summary.totalInPeriod} gösterim`}
            className="flex h-40 items-end gap-1 rounded-lg border border-slate-200 bg-slate-50/70 px-3 pb-2 pt-4"
          >
            {summary.points.map((point, index) => {
              const heightPct =
                summary.maxCount > 0 ? Math.max(4, Math.round((point.count / summary.maxCount) * 100)) : 4;
              const showLabel =
                range === 7 || index === 0 || index === summary.points.length - 1 || index % 5 === 0;

              return (
                <div
                  key={point.dateKey}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                  title={`${point.dateKey}: ${point.count} gösterim`}
                >
                  <div className="flex w-full flex-1 items-end justify-center">
                    <div
                      style={{ height: `${point.count > 0 ? heightPct : 3}%` }}
                      className={`w-full max-w-[28px] rounded-t transition-all ${
                        point.count > 0 ? 'bg-teal-700' : 'bg-slate-200'
                      }`}
                    />
                  </div>
                  <span className="h-4 text-[10px] text-slate-500">
                    {showLabel ? point.label : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
