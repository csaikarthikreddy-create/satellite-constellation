import { NextResponse } from "next/server";

import { fetchSatcatMap } from "@/lib/celestrak";
import { getPool } from "@/lib/db";
import { computePosition } from "@/lib/satellite-positions";
import type { SatelliteDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ noradId: string }> },
) {
  const { noradId: noradIdParam } = await context.params;
  const noradId = Number.parseInt(noradIdParam, 10);

  if (Number.isNaN(noradId)) {
    return NextResponse.json({ error: "Invalid NORAD ID" }, { status: 400 });
  }

  try {
    if (process.env.DATABASE_URL) {
      const pool = getPool();
      const catalog = await pool.query<{
        norad_id: number;
        object_name: string;
        country: string | null;
        launch_date: string | null;
        constellation: string;
        tle_line1: string;
        tle_line2: string;
        tle_updated_at: Date;
      }>(
        `SELECT norad_id, object_name, country, launch_date, constellation,
                tle_line1, tle_line2, tle_updated_at
         FROM satellite_catalog
         WHERE norad_id = $1`,
        [noradId],
      );

      if (catalog.rows[0]) {
        const row = catalog.rows[0];
        const satcatMap = await fetchSatcatMap();
        const position = computePosition(
          {
            noradId: row.norad_id,
            objectName: row.object_name,
            line1: row.tle_line1,
            line2: row.tle_line2,
            group: row.constellation.toLowerCase(),
          },
          satcatMap.get(row.norad_id),
          new Date(),
        );

        if (position) {
          const detail: SatelliteDetail = {
            ...position,
            tleLine1: row.tle_line1,
            tleLine2: row.tle_line2,
            tleUpdatedAt: row.tle_updated_at.toISOString(),
          };
          return NextResponse.json(detail);
        }
      }
    }

    const { fetchAllTrackedTles } = await import("@/lib/celestrak");
    const [records, satcatMap] = await Promise.all([
      fetchAllTrackedTles(),
      fetchSatcatMap(),
    ]);
    const record = records.find((item) => item.noradId === noradId);

    if (!record) {
      return NextResponse.json({ error: "Satellite not found" }, { status: 404 });
    }

    const position = computePosition(record, satcatMap.get(noradId), new Date());
    if (!position) {
      return NextResponse.json({ error: "Unable to propagate orbit" }, { status: 500 });
    }

    const detail: SatelliteDetail = {
      ...position,
      tleLine1: record.line1,
      tleLine2: record.line2,
      tleUpdatedAt: new Date().toISOString(),
    };

    return NextResponse.json(detail);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load satellite" },
      { status: 500 },
    );
  }
}
