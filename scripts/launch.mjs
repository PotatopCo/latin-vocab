import { spawn, execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const address = "http://127.0.0.1:4317";
async function ready() {
  let response;
  try {
    response = await fetch(address + "/api/health", {
      signal: AbortSignal.timeout(1200),
      redirect: "error",
    });
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED") return false;
    throw error;
  }
  if ((await response.json()).app !== "Folia") throw Error("Unexpected server");
  return true;
}
async function launch() {
  if (!existsSync("dist/index.html")) throw Error("Run pnpm build first");
  if (!(await ready())) {
    const child = spawn(process.execPath, ["src/server/main.ts"], {
      windowsHide: true,
      detached: true,
      stdio: "ignore",
    });
    child.unref();
    for (let i = 0; i < 50; i++) {
      await wait(250);
      if (await ready()) break;
    }
    if (!(await ready())) throw Error("Server unavailable");
  }
  if (!process.argv.includes("--check"))
    execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", "Start-Process 'http://127.0.0.1:4317'"],
      { windowsHide: true },
    );
}
launch().catch((error) => {
  console.error(error);
  process.exitCode = 1;
  if (!process.argv.includes("--check"))
    execFileSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-Command",
        `Add-Type -AssemblyName System.Windows.Forms; [Windows.Forms.MessageBox]::Show('Check port 4317 and run pnpm start in the project folder for details.', 'Folia could not start')`,
      ],
      { windowsHide: true },
    );
});
