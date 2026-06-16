import * as satellite from "satellite.js";

import { classifyConstellation } from "./constellation";
import type { SatellitePosition, TleRecord } from "./types";
import type { SatcatEntry } from "./types";

export function computePosition(
  record: TleRecord,
  satcat: SatcatEntry | undefined,
  at: Date,
): SatellitePosition | null {
  const satrec = satellite.twoline2satrec(record.line1, record.line2);
  const propagation = satellite.propagate(satrec, at);

  if (!propagation || !propagation.position || !propagation.velocity) {
    return null;
  }

  const gmst = satellite.gstime(at);
  const geodetic = satellite.eciToGeodetic(propagation.position, gmst);
  const velocity = Math.sqrt(
    propagation.velocity.x ** 2 +
      propagation.velocity.y ** 2 +
      propagation.velocity.z ** 2,
  );

  const inclination = Number.isFinite(satrec.inclo)
    ? (satrec.inclo * 180) / Math.PI
    : null;
  const eccentricity = Number.isFinite(satrec.ecco) ? satrec.ecco : null;
  const periodMin =
    satrec.no > 0 ? (2 * Math.PI) / satrec.no : null;

  const objectName = satcat?.objectName ?? record.objectName;
  const constellation = classifyConstellation(objectName, record.group);

  return {
    noradId: record.noradId,
    objectName,
    country: satcat?.country ?? null,
    launchDate: satcat?.launchDate ?? null,
    constellation,
    latitude: satellite.degreesLat(geodetic.latitude),
    longitude: satellite.degreesLong(geodetic.longitude),
    altitudeKm: geodetic.height,
    velocity,
    inclination,
    eccentricity,
    periodMin,
    timestamp: at.toISOString(),
  };
}

export function computeAllPositions(
  records: TleRecord[],
  satcatMap: Map<number, SatcatEntry>,
  at: Date = new Date(),
): SatellitePosition[] {
  const positions: SatellitePosition[] = [];

  for (const record of records) {
    const position = computePosition(record, satcatMap.get(record.noradId), at);
    if (position) {
      positions.push(position);
    }
  }

  return positions;
}

export function filterByLaunchYear(
  positions: SatellitePosition[],
  minYear: number,
  maxYear: number,
): SatellitePosition[] {
  return positions.filter((position) => {
    if (!position.launchDate) return true;
    const year = Number.parseInt(position.launchDate.slice(0, 4), 10);
    if (Number.isNaN(year)) return true;
    return year >= minYear && year <= maxYear;
  });
}
