import { getDb } from "./index";
import { seedDatabase } from "./seed";

async function main() {
  const db = await getDb();
  const result = await seedDatabase(db);
  console.log("Database seed complete:", result);
  process.exit(0);
}

main().catch((err) => {
  console.error("Database seed failed:", err);
  process.exit(1);
});
