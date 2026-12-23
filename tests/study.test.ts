import { test } from "node:test";
import assert from "node:assert/strict";
import { openLibrary } from "../src/server/library.ts";
import { reviews } from "../src/server/reviews.ts";
import { blank } from "../src/shared/vocabulary.ts";
import { draw, grade, summarize, type Attempt } from "../src/shared/study.ts";
const word = {
  ...blank,
  id: 1,
  latin: "flōs, flōris",
  english: "flower, blossom",
};
const typed: Attempt = {
  id: "one",
  entry: 1,
  mode: "typed",
  answer: " Blossom ",
  reverse: false,
};
test("translation forms, macrons and verbs", () => {
  assert.ok(grade(word, typed)?.correct);
  const reverse = { ...typed, reverse: true };
  assert.ok(grade(word, { ...reverse, answer: "flo\u0304ris" })?.correct);
  for (const answer of ["flos", "flōrīs"])
    assert.equal(grade(word, { ...reverse, answer })?.correct, false);
  const verb = { ...word, part: "Verb", english: "to look at" };
  assert.ok(grade(verb, { ...typed, answer: "LOOK   at" })?.correct);
  assert.equal(grade(word, { ...typed, answer: "to flower" })?.correct, false);
});
test("case and exactly one review on retry", () => {
  const lib = openLibrary(":memory:");
  const history = reviews(lib);
  const entry = lib.save({
    ...blank,
    latin: "in",
    english: "into, onto",
    part: "Preposition",
    requiredCase: "Accusative",
  })!;
  const attempt = { ...typed, answer: "into" };
  assert.equal(history.submit(attempt), null);
  assert.equal(
    history.submit({ ...attempt, answer: " ", choice: "Accusative" }),
    null,
  );
  const wrong = { ...attempt, choice: "Ablative" };
  assert.deepEqual(history.submit(wrong)?.result, {
    translation: true,
    caseOK: false,
    correct: false,
  });
  assert.equal(history.submit(wrong)?.fresh, false);
  lib.save({ ...entry, english: "in, on", requiredCase: "Ablative" }, 1);
  assert.ok(
    history.submit({ ...wrong, id: "two", answer: "on" })?.result.correct,
  );
  assert.ok(
    history.submit({
      ...typed,
      id: "three",
      mode: "self",
      reverse: true,
      decision: true,
    })?.result.correct,
  );
  assert.deepEqual(history.stats(), { 1: { correct: 2, seen: 3 } });
  assert.equal(history.activity().today, 3);
  lib.db.close();
});
test("weighted selection and repeat limits", () => {
  const second = { ...word, id: 2 },
    third = { ...word, id: 3 };
  const stats = { 2: { correct: 1, seen: 1 } };
  assert.equal(draw([], 1, stats, true), undefined);
  assert.equal(draw([word], 1, stats, true), word);
  assert.equal(draw([word, second], 1, stats, true), second);
  assert.equal(draw([word, second, third], 1, stats, true, 0.46), third);
  assert.equal(draw([word, second, third], 1, stats, false, 0.46), second);
});
test("calendar averages include inactive days", () => {
  assert.equal(summarize({}, "2026-03-09").average, 0);
  const days = { "2026-03-07": 2, "2026-03-09": 1 };
  assert.equal(summarize(days, "2026-03-09").monthly, 1);
  const data = summarize({ ...days, "2026-02-07": 28 }, "2026-03-09");
  assert.equal(data.monthly, 0.1);
  assert.equal(data.average, 1);
});
