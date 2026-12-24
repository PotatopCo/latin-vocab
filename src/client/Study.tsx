import { useState, useRef, useEffect, type ReactNode } from "react";
import { cases, normalize, type Entry } from "../shared/vocabulary.ts";
import {
  draw,
  type Stats,
  type Attempt,
  type Result,
} from "../shared/study.ts";
import { request } from "./api.ts";
import s from "./Folia.module.css";

type Props = {
  reverse: boolean;
  flip: (reverse: boolean) => void;
  typed: boolean;
  mode: (typed: boolean) => void;
  weighted: boolean;
  weight: (weighted: boolean) => void;
  pool: Entry[];
  words: Entry[];
  filters: ReactNode;
  reset: () => void;
  edit: (word: Entry) => void;
  stats: Stats;
  reviewed: (stats: Stats) => void;
  count: number;
  editing: boolean;
};
export function Study({
  reverse,
  flip,
  typed,
  mode,
  weighted,
  weight,
  pool,
  words,
  filters,
  reset,
  edit,
  stats,
  reviewed,
  count,
  editing,
}: Props) {
  const [current, select] = useState(pool[0]?.id);
  const [serial, renew] = useState(0);
  const word = pool.find((w) => w.id === current) ?? pool[0];
  const [busy, lock] = useState(false);
  function advance(nextStats: Stats) {
    select(draw(pool, word.id, nextStats, weighted).id);
    renew((i) => i + 1);
  }
  return (
    <div className={s.study}>
      {!word ? (
        <p className={s.empty}>
          {words.length
            ? "No matching words."
            : "Add your first word to start studying."}
        </p>
      ) : (
        <section>
          <div className={s.row}>
            <span>
              {word.part} · Chapter {word.chapter}
            </span>
            <button disabled={busy} onClick={() => edit(word)}>
              Edit
            </button>
          </div>
          <button disabled={busy} onClick={() => flip(!reverse)}>
            {reverse ? "English → Latin" : "Latin → English"}
          </button>
          <Card
            key={JSON.stringify([serial, word, typed, reverse])}
            {...{
              word,
              typed,
              reverse,
              editing,
              lock,
              reviewed,
              advance,
              stats,
            }}
            cue={
              !reverse &&
              !!word.requiredCase &&
              words.some(
                (w) =>
                  normalize(w.latin) === normalize(word.latin) &&
                  w.requiredCase &&
                  w.requiredCase !== word.requiredCase,
              )
            }
          />
        </section>
      )}
      <aside>
        <div className={s.row}>
          <h2>Study set</h2>
          <button disabled={busy} onClick={reset}>
            Reset
          </button>
        </div>
        <fieldset disabled={busy}>
          <div className={s.switch}>
            {["Type", "Self-grade"].map((label, i) => (
              <button
                type="button"
                aria-pressed={typed === (i === 0)}
                className={typed === (i === 0) ? s.chosen : ""}
                key={label}
                onClick={() => mode(i === 0)}
              >
                <span>{label}</span>
              </button>
            ))}
          </div>
          {filters}
          <label>
            Card order
            <select
              value={weighted ? "Weighted shuffle" : "Random"}
              onChange={(e) => weight(e.target.value !== "Random")}
            >
              <option>Weighted shuffle</option>
              <option>Random</option>
            </select>
          </label>
        </fieldset>
        <hr />
        <p className={s.row}>
          Words <b>{pool.length}</b>
        </p>
        <p className={s.row}>
          Reviewed <b>{count}</b>
        </p>
      </aside>
    </div>
  );
}
type CardProps = {
  word: Entry;
  typed: boolean;
  reverse: boolean;
  editing: boolean;
  cue: boolean;
  lock: (v: boolean) => void;
  advance: (stats: Stats) => void;
  stats: Stats;
  reviewed: Props["reviewed"];
};
function Card({
  word,
  typed,
  reverse,
  editing,
  cue,
  lock,
  advance,
  stats,
  reviewed,
}: CardProps) {
  const [id] = useState(() => crypto.randomUUID());
  const [answer, type] = useState("");
  const [choice, choose] = useState("");
  const [hint, hintAt] = useState("");
  const [result, show] = useState<Result>();
  const [revealed, reveal] = useState(false);
  const [retry, setRetry] = useState<Attempt>();
  const [saving, setSaving] = useState(false);
  const inflight = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLSelectElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!typed) panel.current?.focus();
  }, [typed]);
  async function submit(decision?: boolean) {
    if (inflight.current || result) return;
    if (typed && !answer.trim()) {
      hintAt("Add your translation");
      input.current?.focus();
      return;
    }
    if (typed && word.requiredCase && !choice) {
      hintAt("Pick a case");
      field.current?.focus();
      return;
    }
    const attempt: Attempt = retry ?? {
      id,
      entry: word.id,
      reverse,
      mode: typed ? "typed" : "self",
      answer,
      choice,
      decision,
    };
    inflight.current = true;
    lock(true);
    setSaving(true);
    try {
      const data = await request<{ result: Result; stats: Stats }>("reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attempt),
      });
      reviewed(data.stats);
      if (typed) {
        setRetry(undefined);
        show(data.result);
      } else advance(data.stats);
    } catch {
      setRetry(attempt);
      inflight.current = false;
    } finally {
      lock(false);
      setSaving(false);
    }
  }
  const shown = !!result || revealed;
  function revealAnswer() {
    reveal(true);
    panel.current?.focus();
  }
  useEffect(() => {
    if (typed || editing || saving || retry) return;
    function keyboard(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target as HTMLElement).closest("input,textarea,select,button,dialog")
      )
        return;
      if (e.key === " " && !revealed) {
        e.preventDefault();
        revealAnswer();
      }
      if (revealed && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        void submit(e.key === "ArrowRight");
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });
  return (
    <div
      ref={panel}
      tabIndex={-1}
      className={s.face}
      onKeyDown={(e) => {
        if (e.repeat && e.key === "Enter") e.preventDefault();
      }}
    >
      <div className={s.word}>{reverse ? word.english : word.latin}</div>
      {!shown && cue && <p>{word.note}</p>}
      {shown && (
        <div aria-live="polite">
          <div className={s.answer}>{reverse ? word.latin : word.english}</div>
          <small>
            {[
              word.requiredCase,
              word.gender,
              word.declension,
              word.note,
              word.irregular,
            ]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {word.cognates && (
            <small className={s.cognates}>
              <strong>English cognates</strong> · {word.cognates}
            </small>
          )}
          {result && (
            <p>
              <span className={result.translation ? s.good : s.bad}>
                {result.translation ? "✓" : "✗"} {answer}
              </span>{" "}
              {result.caseOK !== null && (
                <span className={result.caseOK ? s.good : s.bad}>
                  {result.caseOK ? "✓" : "✗"} {choice}
                </span>
              )}
            </p>
          )}
        </div>
      )}
      {retry ? (
        <div role="alert">
          Could not confirm this review.{" "}
          <button disabled={saving} onClick={() => submit()}>
            Retry
          </button>
        </div>
      ) : result ? (
        <button className={s.primary} autoFocus onClick={() => advance(stats)}>
          Next
        </button>
      ) : typed ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <input
            ref={input}
            aria-label="Translation"
            autoFocus
            autoComplete="off"
            placeholder={reverse ? "Latin…" : "English…"}
            aria-invalid={hint === "Add your translation"}
            aria-describedby={
              hint === "Add your translation" ? "prompt" : undefined
            }
            value={answer}
            disabled={saving}
            onChange={(e) => {
              type(e.target.value);
              hintAt("");
            }}
          />
          {word.requiredCase && (
            <select
              ref={field}
              aria-invalid={hint === "Pick a case"}
              aria-describedby={hint === "Pick a case" ? "prompt" : undefined}
              aria-label="Required case"
              value={choice}
              disabled={saving}
              onChange={(e) => {
                choose(e.target.value);
                hintAt("");
              }}
            >
              {cases.map((c) => (
                <option key={c} value={c}>
                  {c || "Which case?"}
                </option>
              ))}
            </select>
          )}
          {hint && (
            <small id="prompt" role="alert">
              ✿ {hint}
            </small>
          )}
          <button className={s.primary} disabled={saving}>
            Check answer
          </button>
        </form>
      ) : revealed ? (
        <div>
          <button disabled={saving} onClick={() => submit(false)}>
            ← Missed it
          </button>
          <button
            disabled={saving}
            className={s.primary}
            onClick={() => submit(true)}
          >
            Got it →
          </button>
        </div>
      ) : (
        <button className={s.primary} onClick={revealAnswer}>
          Reveal
        </button>
      )}
    </div>
  );
}
