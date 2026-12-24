import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openLibrary } from "../src/server/library.ts";
import { createApp } from "../src/server/app.ts";
import { snapshot } from "../src/server/backups.ts";
import { blank, validate } from "../src/shared/vocabulary.ts";

test("validation", () => {
  for (const invalid of [{ latin: " " }, { chapter: 1.2 }, { english: ", ," }])
    assert.throws(() =>
      validate({ ...blank, latin: "in", english: "into", ...invalid }),
    );
});
test("save, reopen, edit one sense, restore backup", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "folia-"));
  const path = join(dir, "test.sqlite");
  let library = openLibrary(path);
  t.after(() => {
    library.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  async function start() {
    const server = createApp(library, () => {}).listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw Error();
    const url = "http://127.0.0.1:" + address.port + "/api/entries";
    const write = (body: unknown, id = "") =>
      fetch(url + id, {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    return { server, url, write };
  }
  let api = await start();
  t.after(() => {
    api.server.close();
  });
  const word = {
    ...blank,
    latin: "in",
    part: "Preposition",
    english: "into, onto",
    requiredCase: "Accusative",
  };
  assert.equal((await api.write(blank)).status, 400);
  const a = await (await api.write(word)).json();
  const b = await (
    await api.write({ ...word, english: "in, on", requiredCase: "Ablative" })
  ).json();
  api.server.close();
  library.db.close();
  library = openLibrary(path);
  api = await start();
  assert.deepEqual(await (await fetch(api.url)).json(), [a, b]);
  const edited = await (
    await api.write(
      {
        ...word,
        latin: "flōs",
        english: "flower",
        cognates: "floral, florist",
        part: "Noun",
        irregular: "line 1\nline 2",
      },
      "/" + a.id,
    )
  ).json();
  assert.equal(edited.requiredCase, "");
  assert.equal(edited.cognates, "floral, florist");
  const expected = [edited, b];
  assert.deepEqual(JSON.parse(JSON.stringify(library.all())), expected);
  for (let i = 1; i <= 8; i++)
    await snapshot(library.db, dir, new Date(2026, 0, i));
  await snapshot(library.db, dir, new Date(2026, 0, 8));
  assert.equal(
    readdirSync(dir).filter((f) => f.startsWith("folia-")).length,
    7,
  );
  const restored = openLibrary(join(dir, "folia-2026-01-08.sqlite"));
  try {
    assert.equal(
      restored.db.prepare("pragma integrity_check").get()?.integrity_check,
      "ok",
    );
    assert.deepEqual(JSON.parse(JSON.stringify(restored.all())), expected);
  } finally {
    restored.db.close();
  }
});
