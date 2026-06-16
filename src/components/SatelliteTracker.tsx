"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { Globe } from "@/components/Globe";
import { SatellitePanel } from "@/components/SatellitePanel";
import { StatsPanel } from "@/components/StatsPanel";
import { TimelineSlider } from "@/components/TimelineSlider";
import { CONSTELLATION_COLORS } from "@/lib/constellation";
import type { ConstellationHourlyStat, SatelliteDetail, SatellitePosition } from "@/lib/types";

const MIN_YEAR = 2000;
const MAX_YEAR = 2026;

export function SatelliteTracker() {
  const [launchYear, setLaunchYear] = useState(MAX_YEAR);
  const [satellites, setSatellites] = useState<SatellitePosition[]>([]);
  const [stats, setStats] = useState<ConstellationHourlyStat[]>([]);
  const [selectedNoradId, setSelectedNoradId] = useState<number | null>(null);
  const [selectedSatellite, setSelectedSatellite] = useState<SatelliteDetail | null>(null);
  const [loadingSatellites, setLoadingSatellites] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filteredSatellites = useMemo(
    () =>
      satellites.filter((satellite) => {
        if (!satellite.launchDate) return true;
        const year = Number.parseInt(satellite.launchDate.slice(0, 4), 10);
        return year >= MIN_YEAR && year <= launchYear;
      }),
    [launchYear, satellites],
  );

  const loadSatellites = useCallback(async () => {
    setLoadingSatellites(true);
    setError(null);
    try {
      const response = await fetch(`/api/satellites?minYear=${MIN_YEAR}&maxYear=${MAX_YEAR}`);
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error ?? "Failed to load satellites");
      }
      setSatellites(payload.positions ?? []);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load satellites");
    } finally {
      setLoadingSatellites(false);
    }
  }, []);

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    try {
      const response = await fetch("/api/stats?hours=24");
      const payload = await response.json();
      setStats(payload.stats ?? []);
    } catch {
      setStats([]);
    } finally {
      setLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    void loadSatellites();
    void loadStats();

    const satelliteInterval = window.setInterval(() => {
      void loadSatellites();
    }, 60_000);

    const statsInterval = window.setInterval(() => {
      void loadStats();
    }, 5 * 60_000);

    return () => {
      window.clearInterval(satelliteInterval);
      window.clearInterval(statsInterval);
    };
  }, [loadSatellites, loadStats]);

  useEffect(() => {
    if (!selectedNoradId) {
      setSelectedSatellite(null);
      return;
    }

    const controller = new AbortController();
    setLoadingDetail(true);

    fetch(`/api/satellites/${selectedNoradId}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error ?? "Failed to load satellite details");
        }
        setSelectedSatellite(payload);
      })
      .catch((detailError) => {
        if (detailError instanceof Error && detailError.name === "AbortError") return;
        setSelectedSatellite(null);
      })
      .finally(() => setLoadingDetail(false));

    return () => controller.abort();
  }, [selectedNoradId]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#02040a] text-white">
      <Globe
        onSelect={setSelectedNoradId}
        satellites={filteredSatellites}
        selectedNoradId={selectedNoradId}
      />

      <div className="pointer-events-none absolute inset-0">
        <header className="pointer-events-auto absolute left-4 top-4 z-10 max-w-sm md:left-6 md:top-6 md:max-w-md">
          <p className="text-xs uppercase tracking-[0.35em] text-cyan-400/80">Real-time tracker</p>
          <h1 className="mt-1 text-2xl font-semibold text-white md:text-3xl">
            Satellite Constellation Globe
          </h1>
          <p className="mt-1 hidden text-sm text-zinc-400 sm:block">
            Live CelesTrak TLE positions with Tiger Cloud snapshots every 5 minutes.
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            {(Object.keys(CONSTELLATION_COLORS) as Array<keyof typeof CONSTELLATION_COLORS>)
              .filter((name) => name !== "Other")
              .map((name) => (
                <span className="flex items-center gap-1.5 text-zinc-300" key={name}>
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: CONSTELLATION_COLORS[name],
                      boxShadow: `0 0 10px ${CONSTELLATION_COLORS[name]}`,
                    }}
                  />
                  {name}
                </span>
              ))}
          </div>
          {error ? <p className="mt-2 text-sm text-red-400">{error}</p> : null}
          {loadingSatellites ? (
            <p className="mt-2 text-xs text-zinc-500">Loading satellite positions...</p>
          ) : (
            <p className="mt-2 text-xs text-zinc-500">
              Tracking {filteredSatellites.length.toLocaleString()} satellites
            </p>
          )}
        </header>

        <div className="pointer-events-auto absolute bottom-4 left-4 z-10 w-[min(100%,22rem)] md:bottom-6 md:left-6">
          <TimelineSlider
            maxYear={MAX_YEAR}
            minYear={MIN_YEAR}
            onChange={setLaunchYear}
            value={launchYear}
          />
        </div>

        <div className="pointer-events-auto absolute bottom-4 right-4 z-10 w-[min(100%,11.5rem)] md:bottom-6 md:right-6">
          <StatsPanel loading={loadingStats} stats={stats} />
        </div>

        <div className="pointer-events-none absolute right-4 top-24 z-20 md:right-6">
          <SatellitePanel
            loading={loadingDetail}
            onClose={() => setSelectedNoradId(null)}
            satellite={selectedSatellite}
          />
        </div>
      </div>
    </div>
  );
}
