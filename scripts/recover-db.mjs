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
  run("npx prisma migrate resolve --rolled-back 20260512000000_mysql_init");
} catch {
  console.log("Resolve skipped (migration not in failed state or already resolved); continuing.");
}

run("npx prisma migrate deploy");
