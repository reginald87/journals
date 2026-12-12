import { access, copyFile, mkdir, readdir } from "node:fs/promises";
import path from "node:path";

async function exists(file) {
  try {
    await access(file);
    return true;
  } catch {
    return false;
  }
}

async function walk(dir, files = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(full, files);
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

async function main() {
  const seedRoot = path.join(process.cwd(), "public", "media-seed", "media");
  const targetRoot = path.join(process.cwd(), "private", "uploads", "media");
  const files = await walk(seedRoot);
  if (files.length === 0) {
    console.log("No seeded media files found.");
    return;
  }
  let copied = 0;
  for (const file of files) {
    const rel = path.relative(seedRoot, file);
    const target = path.join(targetRoot, rel);
    if (await exists(target)) continue;
    await mkdir(path.dirname(target), { recursive: true });
    await copyFile(file, target);
    copied++;
    console.log(`restored ${rel}`);
  }
  console.log(`Media restore complete. Copied ${copied} file(s).`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
