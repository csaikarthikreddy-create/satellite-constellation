# Real-Time Satellite Tracker

Interactive 3D globe tracker built with Next.js, Three.js, CelesTrak TLE data, `satellite.js`, and Tiger Cloud TimescaleDB.

## Features

- **3D globe** with NASA day texture, city lights on the night side, and a live sun vector
- **Constellation colors**: Starlink (cyan), GPS (gold), Weather (green), ISS (red)
- **Live positions** computed from CelesTrak TLE groups via `satellite.js`
- **Launch timeline slider** (2000–2026) to filter satellites by launch year
- **Click a satellite** to view name, country, launch date, altitude, velocity, and orbital parameters
- **Tiger Cloud backend** with a position snapshot hypertable and hourly constellation continuous aggregates

## Database (Tiger MCP)

This project uses Tiger Cloud service `satellite-tracker-db` (`pb66d070cc`) with:

- `satellite_snapshots` hypertable (5-minute position snapshots)
- `satellite_catalog` TLE/metadata table
- `constellation_hourly_stats` continuous aggregate (hourly orbital stats per constellation)

Schema reference: [`sql/schema.sql`](sql/schema.sql)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Copy env file and add your Tiger Cloud connection string:

```bash
cp .env.local.example .env.local
```

Get the connection string from Tiger MCP or:

```bash
tiger service get pb66d070cc --with-password
```

3. Run the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Snapshot ingestion (every 5 minutes)

Run once manually:

```bash
npm run ingest
```

Or call the API:

```bash
curl -X POST http://localhost:3000/api/ingest
```

Schedule with cron:

```bash
*/5 * * * * cd /path/to/satellite && npm run ingest
```

## API

| Route | Description |
| --- | --- |
| `GET /api/satellites?minYear=2000&maxYear=2026` | Live satellite positions |
| `GET /api/satellites/[noradId]` | Satellite detail + TLE |
| `GET /api/stats?hours=24` | Hourly constellation stats from continuous aggregate |
| `POST /api/ingest` | Store a 5-minute snapshot batch in TigerDB |

## Data sources

- TLE groups: CelesTrak (`starlink`, `gps-ops`, `weather`, `stations`)
- Metadata: CelesTrak SATCAT CSV
- Propagation: [`satellite.js`](https://github.com/shashwatak/satellite-js)

## Stack

- Next.js 16 (App Router)
- Three.js
- PostgreSQL / TimescaleDB on Tiger Cloud
- Tiger MCP for database provisioning and schema setup
