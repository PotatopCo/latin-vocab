import { Activity } from "./Activity.tsx";
import { Study } from "./Study.tsx";
import type { Stats } from "../shared/study.ts";
import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import {
  blank,
  normalize,
  parts,
  type Entry,
  type Draft,
} from "../shared/vocabulary.ts";
import { Editor } from "./Editor.tsx";
import { request } from "./api.ts";
import styles from "./Folia.module.css";

function App() {
  const [reverse, flip] = useState(false);
  const [typed, mode] = useState(true);
  const [weighted, weight] = useState(true);
  const [page, go] = useState("Study");
  const [stats, update] = useState<Stats>({});
  const [count, increment] = useState(0);
  const [revision, bump] = useState(0);
  const [words, set] = useState<Entry[]>([]);
  const [status, message] = useState("Loading…");
  const [warning, warn] = useState("");
  const [editing, edit] = useState<Draft | null>(null);
  const [chapter, chooseChapter] = useState("");
  const [part, choosePart] = useState("");
  const [query, search] = useState("");
  useEffect(() => {
    Promise.all([request<Entry[]>("entries"), request<Stats>("stats")])
      .then(([data, progress]) => {
        update(progress);
        set(data);
        message("");
      })
      .catch((e) => message(e.message));
  }, []);
  useEffect(() => {
    const timer = setTimeout(
      () =>
        request<{ warning: string }>("backup")
          .then((data) => warn(data.warning))
          .catch(() => warn("Could not verify backup status.")),
      1500,
    );
    return () => clearTimeout(timer);
  }, [words, count]);
  function reset() {
    chooseChapter("");
    choosePart("");
    search("");
  }
  const chapters = [...new Set(words.map((w) => w.chapter))].sort(
    (a, b) => a - b,
  );
  const filters = (
    <>
      <label>
        Chapter
        <select value={chapter} onChange={(e) => chooseChapter(e.target.value)}>
          <option value="">All chapters</option>
          {chapters.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Part of speech
        <select value={part} onChange={(e) => choosePart(e.target.value)}>
          <option value="">All parts of speech</option>
          {parts.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
    </>
  );
  const pool = words.filter(
    (w) =>
      (!chapter || String(w.chapter) === chapter) && (!part || part === w.part),
  );
  const visible = pool.filter((w) =>
    normalize(w.latin + " " + w.english).includes(normalize(query)),
  );
  return (
    <>
      <header>
        <strong>Folia</strong>
        <nav>
          {["Study", "Vocabulary", "Activity"].map((name) => (
            <button
              key={name}
              className={page === name ? styles.active : ""}
              onClick={() => go(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        <button
          className={styles.primary}
          disabled={!!status}
          onClick={() =>
            edit({
              ...blank,
              part: part || blank.part,
              chapter: Number(chapter) || 1,
            })
          }
        >
          ＋ Add word
        </button>
      </header>
      <main>
        {warning && <p role="alert">{warning}</p>}
        {status ? (
          <p>{status}</p>
        ) : page === "Activity" ? (
          <Activity />
        ) : page === "Study" ? (
          <Study
            key={chapter + "-" + part + "-" + revision}
            {...{
              words,
              pool,
              filters,
              stats,
              count,
              edit,
              reverse,
              flip,
              typed,
              mode,
              weighted,
              weight,
            }}
            editing={!!editing}
            reset={() => {
              reset();
              bump((n) => n + 1);
            }}
            reviewed={(data) => {
              update(data);
              increment((n) => n + 1);
            }}
          />
        ) : (
          <>
            <h1>Vocabulary</h1>
            <div className={styles.row}>
              {filters}{" "}
              <label>
                Search Latin or English
                <input
                  type="search"
                  placeholder="flōs or flower"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <button onClick={reset}>Reset</button>
            </div>
            {!visible.length ? (
              <p className={styles.empty}>
                {words.length
                  ? "No matching words."
                  : "Your vocabulary is empty. Add your first word."}
              </p>
            ) : (
              <table>
                <thead>
                  <tr>
                    {[
                      "Latin",
                      "English",
                      "Grammar",
                      "Chapter",
                      "Correct / seen",
                      "",
                    ].map((x) => (
                      <th key={x}>{x}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visible.map((w) => (
                    <tr key={w.id}>
                      <td>{w.latin}</td>
                      <td>{w.english}</td>
                      <td>
                        {[w.part, w.gender, w.declension, w.requiredCase]
                          .filter(Boolean)
                          .join(" · ")}
                        <small>
                          {[w.note, w.irregular].filter(Boolean).join("\n")}
                        </small>
                      </td>
                      <td>{w.chapter}</td>
                      <td>
                        {stats[w.id]?.correct ?? 0} / {stats[w.id]?.seen ?? 0}
                      </td>
                      <td>
                        <button onClick={() => edit(w)}>Edit</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </main>
      {editing && (
        <Editor
          initial={editing}
          close={() => edit(null)}
          saved={(entry) => {
            set((old) =>
              [...old.filter((w) => w.id !== entry.id), entry].sort(
                (a, b) => a.id - b.id,
              ),
            );
            reset();
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
