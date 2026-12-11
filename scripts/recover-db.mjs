import { execSync } from "node:child_process";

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
