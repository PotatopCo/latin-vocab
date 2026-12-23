import { normalize, alternatives, cases, type Entry } from "./vocabulary.ts";
export type Stats = Record<number, { correct: number; seen: number }>;
export type Attempt = {
  id: string;
  entry: number;
  reverse: boolean;
  mode: "typed" | "self";
  answer?: string;
  choice?: string;
  decision?: boolean;
};
export type Result = {
  correct: boolean;
  translation: boolean | null;
  caseOK: boolean | null;
};
export function grade(word: Entry, a: Attempt): Result | null {
  if (typeof a.reverse !== "boolean") return null;
  if (a.mode === "self" && typeof a.decision === "boolean")
    return { correct: a.decision, translation: null, caseOK: null };
  if (a.mode !== "typed" || typeof a.answer !== "string" || !a.answer.trim())
    return null;
  if (word.requiredCase && (!a.choice || !cases.includes(a.choice)))
    return null;
  const clean = (s: string) =>
    !a.reverse && word.part === "Verb"
      ? normalize(s).replace(/^to /, "")
      : normalize(s);
  const translation = alternatives(a.reverse ? word.latin : word.english).some(
    (s) => clean(s) === clean(a.answer!),
  );
  const caseOK = word.requiredCase ? a.choice === word.requiredCase : null;
  return { translation, caseOK, correct: translation && caseOK !== false };
}
export function draw(
  pool: Entry[],
  last: number,
  stats: Stats,
  weighted: boolean,
  random = Math.random(),
) {
  if (pool.length < 2) return pool[0];
  const options = pool.filter((w) => w.id !== last);
  const weights = options.map((w) => {
    const { correct, seen } = stats[w.id] ?? { correct: 0, seen: 0 };
    return weighted ? 2 - correct / (seen + 1) : 1;
  });
  let point = random * weights.reduce((a, b) => a + b, 0);
  return options.find((_, i) => (point -= weights[i]) < 0) ?? options.at(-1)!;
}
export function summarize(days: Record<string, number>, today: string) {
  const day = 86400000;
  const end = Date.parse(today);
  const dates = Object.keys(days)
    .filter((d) => d <= today)
    .sort();
  const total = dates.reduce((n, d) => n + days[d], 0);
  const span = dates.length ? (end - Date.parse(dates[0])) / day + 1 : 1;
  const bars = Array.from({ length: 30 }, (_, i) => {
    const date = new Date(end - (29 - i) * day).toISOString().slice(0, 10);
    return { date, count: days[date] ?? 0 };
  });
  return {
    bars,
    total,
    today: days[today] ?? 0,
    monthly: bars.reduce((n, b) => n + b.count, 0) / Math.min(span, 30),
    average: total / span,
  };
}
