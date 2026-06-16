export type Constellation = "Starlink" | "GPS" | "Weather" | "ISS" | "Other";

export interface SatellitePosition {
  noradId: number;
  objectName: string;
  country: string | null;
  launchDate: string | null;
  constellation: Constellation;
  latitude: number;
  longitude: number;
  altitudeKm: number;
  velocity: number;
  inclination: number | null;
  eccentricity: number | null;
  periodMin: number | null;
  timestamp: string;
}

export interface SatelliteDetail extends SatellitePosition {
  tleLine1: string;
  tleLine2: string;
  tleUpdatedAt: string;
}

export interface ConstellationHourlyStat {
  bucket: string;
  constellation: Constellation;
  satelliteCount: number;
  avgAltitudeKm: number;
  minAltitudeKm: number;
  maxAltitudeKm: number;
  avgVelocityKmS: number;
  minVelocityKmS: number;
  maxVelocityKmS: number;
  avgInclinationDeg: number | null;
  avgPeriodMin: number | null;
  avgEccentricity: number | null;
}

export interface TleRecord {
  noradId: number;
  objectName: string;
  line1: string;
  line2: string;
  group: string;
}

export interface SatcatEntry {
  noradId: number;
  objectName: string;
  country: string;
  launchDate: string | null;
}
