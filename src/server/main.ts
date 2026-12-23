import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import express from "express";
import { createApp } from "./app.ts";
import { openLibrary } from "./library.ts";
import { snapshot } from "./backups.ts";

const root = process.env.FOLIA_HOME || join(process.env.LOCALAPPDATA!, "Folia");
const backups =
  process.env.FOLIA_BACKUPS ||
  join(
    execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", "[Environment]::GetFolderPath('MyDocuments')"],
      { encoding: "utf8", windowsHide: true },
    ).trim(),
    "Folia Backups",
  );
mkdirSync(root, { recursive: true });
const path = join(root, "folia.sqlite");
console.log("Opening", path);
const library = openLibrary(path);
let pending = Promise.resolve();
let warning = "";
function changed() {
  pending = pending
    .then(() => snapshot(library.db, backups))
    .then(() => {
      warning = "";
    })
    .catch((error) => {
      console.error(error);
      warning = "Backup failed. Check access to " + backups;
    });
}
const app = createApp(library, changed);
app.get("/api/backup", (_, res) => res.json({ warning }));
if (process.argv.includes("--dev")) {
  const { createServer } = await import("vite");
  const vite = await createServer({
    server: { middlewareMode: true, hmr: false },
  });
  app.use(vite.middlewares);
} else app.use(express.static("dist"));
const port = Number(process.env.FOLIA_PORT || 4317);
app.listen(port, "127.0.0.1", () => {
  console.log("Folia at http://127.0.0.1:" + port);
  if (library.all().length) changed();
});
