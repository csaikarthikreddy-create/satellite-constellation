-- Tiger Cloud TimescaleDB schema for the satellite tracker

CREATE TABLE IF NOT EXISTS satellite_snapshots (
  timestamp TIMESTAMPTZ NOT NULL,
  norad_id INTEGER NOT NULL,
  object_name TEXT NOT NULL,
  country TEXT,
  launch_date DATE,
  constellation TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  altitude_km DOUBLE PRECISION NOT NULL,
  velocity DOUBLE PRECISION NOT NULL,
  inclination DOUBLE PRECISION,
  eccentricity DOUBLE PRECISION,
  period_min DOUBLE PRECISION
) WITH (
  tsdb.hypertable,
  tsdb.segmentby = 'constellation',
  tsdb.orderby = 'timestamp DESC'
);

CREATE INDEX IF NOT EXISTS idx_satellite_snapshots_norad_time
  ON satellite_snapshots (norad_id, timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_satellite_snapshots_constellation_time
  ON satellite_snapshots (constellation, timestamp DESC);

CREATE TABLE IF NOT EXISTS satellite_catalog (
  norad_id INTEGER PRIMARY KEY,
  object_name TEXT NOT NULL,
  country TEXT,
  launch_date DATE,
  constellation TEXT NOT NULL,
  tle_line1 TEXT NOT NULL,
  tle_line2 TEXT NOT NULL,
  tle_updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE MATERIALIZED VIEW IF NOT EXISTS constellation_hourly_stats
WITH (timescaledb.continuous) AS
SELECT
  time_bucket(INTERVAL '1 hour', timestamp) AS bucket,
  constellation,
  COUNT(DISTINCT norad_id) AS satellite_count,
  AVG(altitude_km) AS avg_altitude_km,
  MIN(altitude_km) AS min_altitude_km,
  MAX(altitude_km) AS max_altitude_km,
  AVG(velocity) AS avg_velocity_km_s,
  MIN(velocity) AS min_velocity_km_s,
  MAX(velocity) AS max_velocity_km_s,
  AVG(inclination) AS avg_inclination_deg,
  AVG(period_min) AS avg_period_min,
  AVG(eccentricity) AS avg_eccentricity
FROM satellite_snapshots
GROUP BY bucket, constellation
WITH NO DATA;

SELECT add_continuous_aggregate_policy(
  'constellation_hourly_stats',
  start_offset => NULL,
  end_offset => INTERVAL '15 minutes',
  schedule_interval => INTERVAL '15 minutes'
);

SELECT set_chunk_time_interval('satellite_snapshots', INTERVAL '1 day');
