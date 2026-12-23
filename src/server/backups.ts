import { mkdirSync, readdirSync, renameSync, unlinkSync } from "node:fs";
import { join } from "node:path";
import { backup, type DatabaseSync } from "node:sqlite";

export async function snapshot(
  db: DatabaseSync,
  folder: string,
  now = new Date(),
) {
  mkdirSync(folder, { recursive: true });
  const day = new Intl.DateTimeFormat("sv-SE").format(now);
  const target = join(folder, "folia-" + day + ".sqlite");
  const temp = target + ".partial";
  await backup(db, temp);
  renameSync(temp, target);
  const files = readdirSync(folder)
    .filter((f) => /^folia-\d{4}-\d\d-\d\d\.sqlite$/.test(f))
    .sort();
  for (const old of files.slice(0, -7)) unlinkSync(join(folder, old));
}
