# latin-vocab
## Folia

Windows desktop app for local Latin vocabulary. Study in either direction with typed or self-graded answers. Review progress is shared across directions. Activity uses local calendar days. Run `pnpm test:browser` after building to exercise the interface in headless Edge with a disposable in-memory database.

Use Node 24.24 and pnpm 11. From the repository root run `pnpm install --frozen-lockfile`, `pnpm test`, then `pnpm build`. Use `pnpm start` for the built site or `pnpm dev` for source development with manual refresh. Both use http://127.0.0.1:4317 and the same database by default. Run one at a time. Use `pnpm check` for type checks.

Run `.\scripts\shortcut.ps1` in PowerShell to create the desktop shortcut. Double-click Folia for everyday use. The shortcut records the current Node path and project directory. If either moves, rename the old shortcut and rerun setup. Closing the browser leaves the server running. To stop a foreground server use Ctrl+C. For the shortcut, check the listening PID with `Get-NetTCPConnection -State Listen -LocalPort 4317` and verify its command line in Task Manager before ending the Folia Node process. Wait for backups to finish first.

## Storage and recovery

The database lives at `%LOCALAPPDATA%\Folia\folia.sqlite`. A nonempty library is copied on launch and after saves to Documents\Folia Backups, which may sync via OneDrive. Folia keeps the last seven dated snapshots, updating the same file during the day. Set FOLIA_HOME and FOLIA_BACKUPS to separate scratch directories when experimenting.

Before upgrades, stop Folia and copy the data folder to a safe location. For recovery, stop Folia, preserve the current folder, then copy a known good snapshot into a new data folder as folia.sqlite. Start Folia and check the entries before resuming edits. If a migration fails, preserve the error and the original file and use the matching application version with a copy of the pre-upgrade data. Never delete a live database to fix startup.

Local notes and mockups stay under ignored Codex/. The bundled Great Vibes license is in public/.
