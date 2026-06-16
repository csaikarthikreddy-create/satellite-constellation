import { runIngestion } from "../src/lib/ingest";

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }

  console.log("Starting satellite snapshot ingestion...");
  const result = await runIngestion();
  console.log(
    `Ingested ${result.snapshotCount} snapshots for ${result.catalogCount} satellites at ${result.timestamp}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
