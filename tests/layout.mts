import { chromium } from "playwright-core";
import express from "express";
import { createApp } from "../src/server/app.ts";
import { openLibrary } from "../src/server/library.ts";
import { blank } from "../src/shared/vocabulary.ts";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const library = openLibrary(":memory:");
library.save({
  ...blank,
  latin: "flōs, flōris",
  english: "flower, blossom",
  chapter: 3,
  gender: "Masculine",
  declension: "3rd",
});
library.save({
  ...blank,
  latin: "in",
  english: "into, onto",
  part: "Preposition",
  requiredCase: "Accusative",
  note: "Motion toward a place",
});
const app = createApp(library, () => {});
app.get("/api/backup", (_, res) => res.json({ warning: "" }));
app.use(express.static("dist"));
const browser = await chromium.launch({ channel: "msedge", headless: true });
const server = app.listen(0, "127.0.0.1");
try {
  const page = await browser.newPage({ deviceScaleFactor: 0.6 });
  const address = server.address();
  if (!address || typeof address === "string") throw Error();
  const capture = async (name: string) => {
    await page.evaluate(() => document.fonts.ready);
    if (process.env.FOLIA_CAPTURE)
      await page.screenshot({ path: "Codex/" + name + ".png" });
  };
  await page.goto("http://127.0.0.1:" + address.port);
  await page.evaluate(async () => {
    await Promise.all(
      ["/pond.png", "/lily.png"].map((src) => {
        const image = new Image();
        image.src = src;
        return image.decode();
      }),
    );
  });
  await page.getByLabel("Translation", { exact: true }).waitFor();
  for (const [width, height] of [
    [1280, 800],
    [1366, 768],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await capture("layout" + width);
    const centers = await page
      .locator(
        "main section > button, main section form input, main section form button",
      )
      .evaluateAll((nodes) =>
        nodes.map((node) => {
          const { x, width } = node.getBoundingClientRect();
          return x + width / 2;
        }),
      );
    assert.equal(centers.length, 3);
    assert.ok(Math.max(...centers) - Math.min(...centers) < 1);
    const box = await page.locator("main").boundingBox();
    assert.ok(box && Math.abs(box.y * 2 + box.height - height - 86) < 2);
    assert.ok(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight,
      ),
    );
  }
  await page.getByLabel("Translation", { exact: true }).fill("flower");
  await page.keyboard.press("Enter");
  await page.getByText("Next", { exact: true }).waitFor();
  await capture("feedback");
  for (const name of ["Vocabulary", "Activity", "＋ Add word"]) {
    await page.getByRole("button", { name, exact: true }).click();
    if (name === "Activity") await page.getByText("Total reviews").waitFor();
    await capture("layout" + name);
  }
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Study", exact: true }).click();
  await page.getByLabel("Chapter").selectOption("3");
  await page.getByLabel("Part of speech").selectOption("Verb");
  await page.getByText("No matching words.").waitFor();
  await capture("empty");
  library.save(
    {
      ...blank,
      latin: "amāre, amāvī, amātum, ".repeat(6),
      english: "love",
      part: "Verb",
      irregular: "A long note. ".repeat(60),
    },
    1,
  );
  await page.reload();
  await page.getByLabel("Translation", { exact: true }).fill("love");
  await page.keyboard.press("Enter");
  await page.getByText("Next", { exact: true }).waitFor();
  await capture("long");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  if (process.env.FOLIA_CAPTURE) {
    await page.goto(pathToFileURL("Codex/mockup.html").href);
    await capture("reference");
  }
  console.log("All desktop layouts passed");
} finally {
  await browser.close();
  server.close();
  library.db.close();
}
