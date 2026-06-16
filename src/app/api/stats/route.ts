import { NextResponse } from "next/server";

import { getPool } from "@/lib/db";
import type { ConstellationHourlyStat } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!process.env.DATABASE_URL) {
    return NextResponse.json(
      { error: "DATABASE_URL is not configured", stats: [] },
      { status: 503 },
    );
  }

  const { searchParams } = new URL(request.url);
  const hours = Number.parseInt(searchParams.get("hours") ?? "24", 10);
  const constellation = searchParams.get("constellation");

  try {
    const pool = getPool();
    const params: unknown[] = [hours];
    let constellationFilter = "";

    if (constellation) {
      params.push(constellation);
      constellationFilter = "AND constellation = $2";
    }

    const result = await pool.query<{
      bucket: Date;
      constellation: string;
      satellite_count: number;
      avg_altitude_km: number;
      min_altitude_km: number;
      max_altitude_km: number;
      avg_velocity_km_s: number;
      min_velocity_km_s: number;
      max_velocity_km_s: number;
      avg_inclination_deg: number | null;
      avg_period_min: number | null;
      avg_eccentricity: number | null;
    }>(
      `SELECT bucket, constellation, satellite_count, avg_altitude_km, min_altitude_km,
              max_altitude_km, avg_velocity_km_s, min_velocity_km_s, max_velocity_km_s,
              avg_inclination_deg, avg_period_min, avg_eccentricity
       FROM constellation_hourly_stats
       WHERE bucket >= NOW() - ($1 || ' hours')::interval
       ${constellationFilter}
       ORDER BY bucket DESC, constellation`,
      params,
    );

    const stats: ConstellationHourlyStat[] = result.rows.map((row) => ({
      bucket: row.bucket.toISOString(),
      constellation: row.constellation as ConstellationHourlyStat["constellation"],
      satelliteCount: row.satellite_count,
      avgAltitudeKm: row.avg_altitude_km,
      minAltitudeKm: row.min_altitude_km,
      maxAltitudeKm: row.max_altitude_km,
      avgVelocityKmS: row.avg_velocity_km_s,
      minVelocityKmS: row.min_velocity_km_s,
      maxVelocityKmS: row.max_velocity_km_s,
      avgInclinationDeg: row.avg_inclination_deg,
      avgPeriodMin: row.avg_period_min,
      avgEccentricity: row.avg_eccentricity,
    }));

    return NextResponse.json({ stats });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load stats", stats: [] },
      { status: 500 },
    );
  }
}
