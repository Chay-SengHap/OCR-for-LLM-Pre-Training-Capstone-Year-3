import "dotenv/config";
import pg from "pg";
const { Client } = pg;
const client = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
async function migrate() {
  await client.connect();
  console.log("Connected!");
  await client.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "email" VARCHAR(255);`);
  console.log("Added email column");
  await client.query(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE tablename='users' AND indexname='users_email_key') THEN
        CREATE UNIQUE INDEX users_email_key ON "users"("email");
      END IF;
    END $$;
  `);
  console.log("Added UNIQUE index on email");
  await client.end();
  console.log("Done!");
}
migrate().catch(e => { console.error("FAILED:", e.message); process.exit(1); });
