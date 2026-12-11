import { execSync } from "node:child_process";

const url = process.env.DATABASE_URL || "";
if (!url || url.includes("USER:PASSWORD")) {
  console.log("Skipping DB recovery/migrate (DATABASE_URL not configured).");
  process.exit(0);
}

function run(cmd) {
  console.log(`> ${cmd}`);
  execSync(cmd, { stdio: "inherit", shell: true });
}

try {
  run("npx prisma migrate deploy");
} catch (error) {
  console.log("migrate deploy failed; attempting failed-migration recovery...");
  try {
    run("npx prisma migrate resolve --rolled-back 20260512000000_mysql_init");
  } catch {
    console.log("Resolve step failed or not needed; retrying deploy.");
  }
  run("npx prisma migrate deploy");
}
