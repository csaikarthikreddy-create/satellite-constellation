import fs from "fs/promises";
import path from "path";

import type { SatcatEntry, TleRecord } from "./types";

const TLE_GROUP_SOURCES: Record<string, string> = {
  starlink:
    "https://celestrak.org/NORAD/elements/supplemental/sup-gp.php?FILE=starlink&FORMAT=TLE",
  "gps-ops": "https://celestrak.org/NORAD/elements/gp.php?GROUP=gps-ops&FORMAT=tle",
  weather: "https://celestrak.org/NORAD/elements/gp.php?GROUP=weather&FORMAT=tle",
  stations: "https://celestrak.org/NORAD/elements/gp.php?GROUP=stations&FORMAT=tle",
};
const CACHE_DIR = path.join(process.cwd(), ".cache");
const TLE_CACHE_DIR = path.join(CACHE_DIR, "tle");
const SATCAT_CACHE_PATH = path.join(CACHE_DIR, "satcat.csv");
const USER_AGENT = "SatelliteTracker/1.0 (Tiger Cloud; educational project)";

function isCelesTrakNotUpdatedResponse(status: number, text: string): boolean {
  return status === 403 && text.includes("has not updated since");
}

function looksLikeTle(text: string): boolean {
  return text.includes("\n1 ") || text.startsWith("1 ");
}

async function readCachedTle(group: string): Promise<string | null> {
  try {
    return await fs.readFile(path.join(TLE_CACHE_DIR, `${group}.tle`), "utf8");
  } catch {
    return null;
  }
}

async function writeCachedTle(group: string, text: string): Promise<void> {
  await fs.mkdir(TLE_CACHE_DIR, { recursive: true });
  await fs.writeFile(path.join(TLE_CACHE_DIR, `${group}.tle`), text, "utf8");
}

async function readCachedSatcat(): Promise<string | null> {
  try {
    return await fs.readFile(SATCAT_CACHE_PATH, "utf8");
  } catch {
    return null;
  }
}

async function writeCachedSatcat(text: string): Promise<void> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(SATCAT_CACHE_PATH, text, "utf8");
}

export async function fetchTleGroup(group: string): Promise<TleRecord[]> {
  const url =
    TLE_GROUP_SOURCES[group] ??
    `https://celestrak.org/NORAD/elements/gp.php?GROUP=${group}&FORMAT=tle`;
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    next: { revalidate: 7200 },
  });

  const text = await response.text();

  if (response.ok && looksLikeTle(text)) {
    await writeCachedTle(group, text);
    return parseTleText(text, group);
  }

  if (isCelesTrakNotUpdatedResponse(response.status, text)) {
    const cached = await readCachedTle(group);
    if (cached && looksLikeTle(cached)) {
      return parseTleText(cached, group);
    }
  }

  throw new Error(
    `Failed to fetch TLE group ${group}: ${response.status} ${response.statusText}. ${text.trim()}`,
  );
}

export async function fetchAllTrackedTles(): Promise<TleRecord[]> {
  const groups = await Promise.all(
    Object.keys(TLE_GROUP_SOURCES).map((group) => fetchTleGroup(group)),
  );
  const seen = new Set<number>();
  const records: TleRecord[] = [];

  for (const groupRecords of groups) {
    for (const record of groupRecords) {
      if (seen.has(record.noradId)) continue;
      seen.add(record.noradId);
      records.push(record);
    }
  }

  return records;
}

export function parseTleText(text: string, group: string): TleRecord[] {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const records: TleRecord[] = [];

  for (let i = 0; i + 2 < lines.length; i += 3) {
    const objectName = lines[i];
    const line1 = lines[i + 1];
    const line2 = lines[i + 2];

    if (!line1.startsWith("1 ") || !line2.startsWith("2 ")) {
      continue;
    }

    const noradId = Number.parseInt(line2.slice(2, 7).trim(), 10);
    if (Number.isNaN(noradId)) continue;

    records.push({ noradId, objectName, line1, line2, group });
  }

  return records;
}

let satcatCache: Map<number, SatcatEntry> | null = null;
let satcatFetchedAt = 0;

export async function fetchSatcatMap(): Promise<Map<number, SatcatEntry>> {
  const now = Date.now();
  if (satcatCache && now - satcatFetchedAt < 24 * 60 * 60 * 1000) {
    return satcatCache;
  }

  const response = await fetch("https://celestrak.org/pub/satcat.csv", {
    headers: { "User-Agent": USER_AGENT },
    next: { revalidate: 86400 },
  });

  const text = await response.text();

  if (response.ok && text.includes("NORAD_CAT_ID")) {
    await writeCachedSatcat(text);
    satcatCache = parseSatcatCsv(text);
    satcatFetchedAt = now;
    return satcatCache;
  }

  const cached = await readCachedSatcat();
  if (cached) {
    satcatCache = parseSatcatCsv(cached);
    satcatFetchedAt = now;
    return satcatCache;
  }

  throw new Error(`Failed to fetch SATCAT: ${response.status} ${response.statusText}`);
}

export function parseSatcatCsv(text: string): Map<number, SatcatEntry> {
  const map = new Map<number, SatcatEntry>();
  const lines = text.split("\n");

  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i].trim();
    if (!line) continue;

    const parts = line.split(",");
    if (parts.length < 7) continue;

    const noradId = Number.parseInt(parts[2]?.trim() ?? "", 10);
    if (Number.isNaN(noradId)) continue;

    const objectName = parts[0]?.trim() ?? "UNKNOWN";
    const country = parts[5]?.trim() ?? "Unknown";
    const launchDateRaw = parts[6]?.trim() ?? "";
    const launchDate = launchDateRaw.length >= 10 ? launchDateRaw.slice(0, 10) : null;

    map.set(noradId, { noradId, objectName, country, launchDate });
  }

  return map;
}
