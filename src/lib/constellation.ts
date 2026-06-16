import type { Constellation } from "./types";

export const CONSTELLATION_COLORS: Record<Constellation, string> = {
  Starlink: "#00ffff",
  GPS: "#ffd700",
  Weather: "#00ff66",
  ISS: "#ff3344",
  Other: "#888888",
};

const GROUP_MAP: Record<string, Constellation> = {
  starlink: "Starlink",
  "gps-ops": "GPS",
  weather: "Weather",
  stations: "ISS",
};

export function classifyConstellation(
  objectName: string,
  group: string,
): Constellation {
  const upper = objectName.toUpperCase();

  if (GROUP_MAP[group]) {
    return GROUP_MAP[group];
  }
  if (upper.includes("STARLINK")) return "Starlink";
  if (upper.includes("GPS") || upper.includes("NAVSTAR")) return "GPS";
  if (upper.includes("ISS") || upper.includes("ZARYA")) return "ISS";
  if (
    upper.includes("GOES") ||
    upper.includes("NOAA") ||
    upper.includes("METEOSAT") ||
    upper.includes("METOP")
  ) {
    return "Weather";
  }

  return "Other";
}

export function constellationHex(constellation: Constellation): number {
  return Number.parseInt(CONSTELLATION_COLORS[constellation].slice(1), 16);
}
