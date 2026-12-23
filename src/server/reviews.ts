import type { openLibrary } from "./library.ts";
import {
  grade,
  summarize,
  type Attempt,
  type Result,
} from "../shared/study.ts";
export function reviews(library: ReturnType<typeof openLibrary>) {
  const { db } = library;
  function stats() {
    return Object.fromEntries(
      db
        .prepare(
          "SELECT entry,count(*) seen,sum(correct) correct FROM reviews GROUP BY entry",
        )
        .all()
        .map(({ entry, seen, correct }) => [entry, { seen, correct }]),
    );
  }
  function activity() {
    const days = Object.fromEntries(
      db
        .prepare("SELECT day,count(*) n FROM reviews GROUP BY day")
        .all()
        .map((r) => [r.day, Number(r.n)]),
    );
    return summarize(days, new Date().toLocaleDateString("sv-SE"));
  }
  function submit(a: Attempt) {
    if (
      !a ||
      typeof a.id !== "string" ||
      !a.id ||
      !Number.isSafeInteger(a.entry)
    )
      return null;
    const existing = db.prepare("SELECT * FROM reviews WHERE id=?").get(a.id);
    if (existing) {
      if (
        existing.entry !== a.entry ||
        existing.mode !== a.mode ||
        existing.reverse !== Number(a.reverse)
      )
        return null;
      const result: Result = {
        correct: !!existing.correct,
        translation:
          existing.translation === null ? null : !!existing.translation,
        caseOK: existing.caseOK === null ? null : !!existing.caseOK,
      };
      return { result, fresh: false };
    }
    const word = library.all().find((w) => w.id === a.entry);
    if (!word) return null;
    const result = grade(word, a);
    if (!result) return null;
    const now = new Date();
    const bit = (value: boolean | null) =>
      value === null ? null : Number(value);
    db.prepare(
      "INSERT INTO reviews(id,entry,created,day,mode,reverse,correct,translation,caseOK) VALUES(?,?,?,?,?,?,?,?,?)",
    ).run(
      a.id,
      a.entry,
      now.toISOString(),
      now.toLocaleDateString("sv-SE"),
      a.mode,
      Number(a.reverse),
      bit(result.correct),
      bit(result.translation),
      bit(result.caseOK),
    );
    return { result, fresh: true };
  }
  return { stats, activity, submit };
}
