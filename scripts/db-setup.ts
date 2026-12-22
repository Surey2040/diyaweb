/** npm run db:setup: prepares the online PostgreSQL database. Run it once, and again after an update. */
import { openRemote } from "../src/db/client";
import { seedIfEmpty } from "../src/db/seed";
import { importShowcase, importSubcategories } from "../src/db/showcase";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("Put your PostgreSQL address in .env.local (DATABASE_URL) first.");
  process.exit(1);
}
const db = await openRemote(url, true);
console.log((await seedIfEmpty(db)) ? "Database ready, with sample dresses." : "Database updated. Your data was kept.");
await importSubcategories(db);
if (await importShowcase(db)) console.log("The 14 built-in dresses were copied in. Edit them under Dresses in admin.");
process.exit(0);
