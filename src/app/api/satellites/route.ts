import { NextResponse } from "next/server";

import { fetchAllTrackedTles, fetchSatcatMap } from "@/lib/celestrak";
import { getPool } from "@/lib/db";
import {
  computeAllPositions,
  filterByLaunchYear,
} from "@/lib/satellite-positions";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const minYear = Number.parseInt(searchParams.get("minYear") ?? "2000", 10);
  const maxYear = Number.parseInt(searchParams.get("maxYear") ?? "2026", 10);
  const source = searchParams.get("source") ?? "live";

  try {
    if (source === "db" && process.env.DATABASE_URL) {
      const pool = getPool();
      const countResult = await pool.query<{ count: string }>(
        "SELECT COUNT(*)::text AS count FROM satellite_snapshots",
      );
      if (Number.parseInt(countResult.rows[0]?.count ?? "0", 10) > 0) {
        const { getLatestPositionsFromDb } = await import("@/lib/ingest");
        const positions = await getLatestPositionsFromDb(minYear, maxYear);
        return NextResponse.json({
          count: positions.length,
          source: "db",
          positions,
        });
      }
    }

    const [records, satcatMap] = await Promise.all([
      fetchAllTrackedTles(),
      fetchSatcatMap(),
    ]);
    const positions = filterByLaunchYear(
      computeAllPositions(records, satcatMap),
      minYear,
      maxYear,
    );

    return NextResponse.json({
      count: positions.length,
      source: "live",
      positions,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load satellites" },
      { status: 500 },
    );
  }
}

export async function POST() {
  return NextResponse.json({ error: "Use POST /api/ingest" }, { status: 405 });
}
