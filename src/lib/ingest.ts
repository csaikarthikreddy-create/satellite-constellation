import { classifyConstellation } from "./constellation";
import { fetchAllTrackedTles, fetchSatcatMap } from "./celestrak";
import { getPool } from "./db";
import { computeAllPositions } from "./satellite-positions";
import type { SatellitePosition, TleRecord } from "./types";

const BATCH_SIZE = 500;

export async function syncCatalog(records: TleRecord[]): Promise<void> {
  const pool = getPool();
  const satcatMap = await fetchSatcatMap();

  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);
    const values: unknown[] = [];
    const placeholders: string[] = [];

    batch.forEach((record, index) => {
      const offset = index * 7;
      const satcat = satcatMap.get(record.noradId);
      placeholders.push(
        `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7})`,
      );
      values.push(
        record.noradId,
        satcat?.objectName ?? record.objectName,
        satcat?.country ?? null,
        satcat?.launchDate ?? null,
        classifyConstellation(satcat?.objectName ?? record.objectName, record.group),
        record.line1,
        record.line2,
      );
    });

    await pool.query(
      `INSERT INTO satellite_catalog
        (norad_id, object_name, country, launch_date, constellation, tle_line1, tle_line2, tle_updated_at)
       VALUES ${placeholders
         .map((placeholder) => `${placeholder.slice(0, -1)}, NOW())`)
         .join(", ")}
       ON CONFLICT (norad_id) DO UPDATE SET
         object_name = EXCLUDED.object_name,
         country = EXCLUDED.country,
         launch_date = EXCLUDED.launch_date,
         constellation = EXCLUDED.constellation,
         tle_line1 = EXCLUDED.tle_line1,
         tle_line2 = EXCLUDED.tle_line2,
         tle_updated_at = NOW()`,
      values,
    );
  }
}

export async function insertSnapshots(positions: SatellitePosition[]): Promise<number> {
  const pool = getPool();
  let inserted = 0;

  for (let i = 0; i < positions.length; i += BATCH_SIZE) {
    const batch = positions.slice(i, i + BATCH_SIZE);
    const values: unknown[] = [];
    const placeholders: string[] = [];

    batch.forEach((position, index) => {
      const offset = index * 13;
      placeholders.push(
        `($${offset + 1}, $${offset + 2}, $${offset + 3}, $${offset + 4}, $${offset + 5}, $${offset + 6}, $${offset + 7}, $${offset + 8}, $${offset + 9}, $${offset + 10}, $${offset + 11}, $${offset + 12}, $${offset + 13})`,
      );
      values.push(
        position.timestamp,
        position.noradId,
        position.objectName,
        position.country,
        position.launchDate,
        position.constellation,
        position.latitude,
        position.longitude,
        position.altitudeKm,
        position.velocity,
        position.inclination,
        position.eccentricity,
        position.periodMin,
      );
    });

    await pool.query(
      `INSERT INTO satellite_snapshots (
        timestamp, norad_id, object_name, country, launch_date, constellation,
        latitude, longitude, altitude_km, velocity, inclination, eccentricity, period_min
      ) VALUES ${placeholders.join(", ")}`,
      values,
    );

    inserted += batch.length;
  }

  return inserted;
}

export async function runIngestion(): Promise<{
  catalogCount: number;
  snapshotCount: number;
  timestamp: string;
}> {
  const records = await fetchAllTrackedTles();
  const satcatMap = await fetchSatcatMap();
  const at = new Date();
  const positions = computeAllPositions(records, satcatMap, at);

  await syncCatalog(records);
  const snapshotCount = await insertSnapshots(positions);

  return {
    catalogCount: records.length,
    snapshotCount,
    timestamp: at.toISOString(),
  };
}

export async function getLatestPositionsFromDb(
  minYear = 2000,
  maxYear = 2026,
): Promise<SatellitePosition[]> {
  const pool = getPool();
  const result = await pool.query<{
    norad_id: number;
    object_name: string;
    country: string | null;
    launch_date: string | null;
    constellation: string;
    latitude: number;
    longitude: number;
    altitude_km: number;
    velocity: number;
    inclination: number | null;
    eccentricity: number | null;
    period_min: number | null;
    timestamp: Date;
  }>(
    `SELECT DISTINCT ON (norad_id)
      norad_id, object_name, country, launch_date, constellation,
      latitude, longitude, altitude_km, velocity, inclination, eccentricity, period_min, timestamp
     FROM satellite_snapshots
     WHERE launch_date IS NULL
        OR EXTRACT(YEAR FROM launch_date) BETWEEN $1 AND $2
     ORDER BY norad_id, timestamp DESC`,
    [minYear, maxYear],
  );

  return result.rows.map((row) => ({
    noradId: row.norad_id,
    objectName: row.object_name,
    country: row.country,
    launchDate: row.launch_date,
    constellation: row.constellation as SatellitePosition["constellation"],
    latitude: row.latitude,
    longitude: row.longitude,
    altitudeKm: row.altitude_km,
    velocity: row.velocity,
    inclination: row.inclination,
    eccentricity: row.eccentricity,
    periodMin: row.period_min,
    timestamp: row.timestamp.toISOString(),
  }));
}
