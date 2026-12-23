import { chromium } from "playwright-core";
import express from "express";
import { createApp } from "../src/server/app.ts";
import { openLibrary } from "../src/server/library.ts";
import assert from "node:assert/strict";
const db = openLibrary(":memory:");
const app = createApp(db, () => {});
app.get("/api/backup", (_, res) => res.json({ warning: "" }));
app.use(express.static("dist"));
const browser = await chromium.launch({ channel: "msedge", headless: true });
const server = app.listen(0, "127.0.0.1");
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  page.setDefaultTimeout(3500);
  page.on("pageerror", (err) => console.log(err.message));
  const address = server.address();
  if (!address || typeof address === "string") throw Error();
  await page.goto("http://127.0.0.1:" + address.port);
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const key = (name: string) => page.keyboard.press(name);
  await click("＋ Add word");
  await page.getByLabel("Latin", { exact: true }).fill("in");
  await page.getByLabel("English meanings").fill("into, onto");
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Part of speech").selectOption("Preposition");
  await dialog.getByLabel("Required case").selectOption("Accusative");
  await click("Save word");
  const input = page.getByLabel("Translation", { exact: true });
  await input.waitFor();
  await key("Enter");
  await page.getByText("Add your translation", { exact: false }).waitFor();
  await input.fill("into");
  await key("Enter");
  await page.getByText("Pick a case", { exact: false }).waitFor();
  await page.getByLabel("Required case").selectOption("Accusative");
  let dropped = false;
  await page.route("**/api/reviews", async (route) => {
    if (dropped) return route.continue();
    await route.fetch();
    dropped = true;
    await route.abort();
  });
  await input.press("Enter");
  await click("Retry");
  await page.getByRole("button", { name: "Next" }).waitFor();
  await key("Enter");
  await input.waitFor();
  await click("Latin → English");
  await click("Self-grade");
  await page.getByLabel("Chapter").selectOption("1");
  await page.getByRole("button", { name: "English → Latin" }).waitFor();
  await page.getByRole("button", { name: "Reveal" }).waitFor();
  await page.getByText("into, onto", { exact: true }).click();
  await key("Space");
  await page.getByText("Got it", { exact: false }).waitFor();
  await key("ArrowLeft");
  await page.getByRole("button", { name: "Reveal" }).waitFor();
  await click("Vocabulary");
  await page.getByText("1 / 2").waitFor();
  await page.reload();
  await click("Activity");
  await page.getByText("Total reviews").waitFor();
  assert.equal(db.db.prepare("SELECT count(*) n FROM reviews").get()?.n, 2);
  console.log(
    "Edge passed: editor, required fields, typed and self grading, library counts, activity",
  );
} finally {
  await browser.close();
  server.close();
  db.db.close();
}
