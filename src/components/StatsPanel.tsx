"use client";

import type { ConstellationHourlyStat } from "@/lib/types";
import { CONSTELLATION_COLORS } from "@/lib/constellation";

interface StatsPanelProps {
  stats: ConstellationHourlyStat[];
  loading: boolean;
}

export function StatsPanel({ stats, loading }: StatsPanelProps) {
  const latestByConstellation = stats.reduce<Record<string, ConstellationHourlyStat>>(
    (accumulator, stat) => {
      if (!accumulator[stat.constellation]) {
        accumulator[stat.constellation] = stat;
      }
      return accumulator;
    },
    {},
  );

  const rows = Object.values(latestByConstellation);

  return (
    <div className="rounded-lg border border-white/10 bg-black/55 px-2.5 py-2 backdrop-blur-md">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h3 className="text-[10px] font-medium uppercase tracking-wide text-zinc-400">
          Hourly stats
        </h3>
        {loading ? <span className="text-[10px] text-zinc-600">…</span> : null}
      </div>

      {rows.length === 0 ? (
        <p className="text-[10px] leading-snug text-zinc-600">
          Stats appear after snapshot ingestion.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {rows.map((stat) => (
            <li key={stat.constellation}>
              <div className="flex items-center gap-1 text-[10px]">
                <span
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: CONSTELLATION_COLORS[stat.constellation] }}
                />
                <span className="font-medium text-zinc-300">{stat.constellation}</span>
              </div>
              <p className="mt-0.5 pl-2.5 text-[10px] leading-snug text-zinc-500">
                {stat.satelliteCount} sats · {stat.avgAltitudeKm.toFixed(0)} km ·{" "}
                {stat.avgVelocityKmS.toFixed(2)} km/s
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
