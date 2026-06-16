"use client";

import type { Constellation, SatelliteDetail } from "@/lib/types";
import { CONSTELLATION_COLORS } from "@/lib/constellation";

interface SatellitePanelProps {
  satellite: SatelliteDetail | null;
  loading: boolean;
  onClose: () => void;
}

function formatDate(value: string | null): string {
  if (!value) return "Unknown";
  return new Date(value).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatNumber(value: number | null, digits = 2, suffix = ""): string {
  if (value === null || Number.isNaN(value)) return "N/A";
  return `${value.toFixed(digits)}${suffix}`;
}

export function SatellitePanel({ satellite, loading, onClose }: SatellitePanelProps) {
  if (!satellite && !loading) return null;

  const constellation = (satellite?.constellation ?? "Other") as Constellation;
  const color = CONSTELLATION_COLORS[constellation];

  return (
    <div className="pointer-events-auto w-full max-w-md rounded-xl border border-white/10 bg-black/70 p-5 backdrop-blur-md">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-400">Selected satellite</p>
          <h2 className="mt-1 text-xl font-semibold text-white">
            {loading ? "Loading..." : satellite?.objectName}
          </h2>
        </div>
        <button
          aria-label="Close satellite details"
          className="rounded-md border border-white/10 px-2 py-1 text-sm text-zinc-300 transition hover:bg-white/10"
          onClick={onClose}
          type="button"
        >
          Close
        </button>
      </div>

      {satellite ? (
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-full shadow-[0_0_12px_currentColor]"
              style={{ backgroundColor: color, color }}
            />
            <span className="text-zinc-300">{satellite.constellation}</span>
          </div>

          <dl className="grid grid-cols-2 gap-3">
            <div>
              <dt className="text-zinc-500">NORAD ID</dt>
              <dd className="font-mono text-white">{satellite.noradId}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Country</dt>
              <dd className="text-white">{satellite.country ?? "Unknown"}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Launch date</dt>
              <dd className="text-white">{formatDate(satellite.launchDate)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Altitude</dt>
              <dd className="text-white">{formatNumber(satellite.altitudeKm, 1, " km")}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Velocity</dt>
              <dd className="text-white">{formatNumber(satellite.velocity, 2, " km/s")}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Latitude</dt>
              <dd className="text-white">{formatNumber(satellite.latitude, 4, "°")}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Longitude</dt>
              <dd className="text-white">{formatNumber(satellite.longitude, 4, "°")}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Inclination</dt>
              <dd className="text-white">{formatNumber(satellite.inclination, 2, "°")}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Eccentricity</dt>
              <dd className="text-white">{formatNumber(satellite.eccentricity, 6)}</dd>
            </div>
            <div>
              <dt className="text-zinc-500">Orbital period</dt>
              <dd className="text-white">{formatNumber(satellite.periodMin, 1, " min")}</dd>
            </div>
          </dl>

          <div className="rounded-lg border border-white/10 bg-white/5 p-3">
            <p className="mb-2 text-xs uppercase tracking-[0.18em] text-zinc-500">TLE</p>
            <p className="break-all font-mono text-xs text-zinc-300">{satellite.tleLine1}</p>
            <p className="mt-1 break-all font-mono text-xs text-zinc-300">{satellite.tleLine2}</p>
            <p className="mt-2 text-xs text-zinc-500">
              Updated {formatDate(satellite.tleUpdatedAt)}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
