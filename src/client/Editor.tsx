import { useEffect, useRef, useState } from "react";
import {
  parts,
  cases,
  genders,
  declensions,
  validate,
  type Draft,
  type Entry,
} from "../shared/vocabulary.ts";
import { save } from "./api.ts";
import styles from "./Folia.module.css";

type Props = {
  initial: Draft & { id?: number };
  close: () => void;
  saved: (entry: Entry) => void;
};
export function Editor({ initial, close, saved }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [word, set] = useState(initial);
  const [error, report] = useState("");
  const [busy, saving] = useState(false);
  useEffect(() => {
    dialog.current!.showModal();
  }, []);
  function field(key: keyof Draft, title: string, options?: string[]) {
    const value = word[key];
    function change(text: string) {
      set({
        ...word,
        [key]: key === "chapter" ? Number(text) : text,
        ...(key === "part" && text !== "Preposition"
          ? { requiredCase: "" }
          : {}),
      });
    }
    const props = {
      value: value || "",
      onChange: (
        e: React.ChangeEvent<
          HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >,
      ) => change(e.target.value),
    };
    return (
      <label>
        {title}
        {options ? (
          <select {...props}>
            {options.map((x) => (
              <option key={x} value={x}>
                {x || "—"}
              </option>
            ))}
          </select>
        ) : key === "irregular" ? (
          <textarea {...props} rows={3} />
        ) : (
          <input
            {...props}
            type={key === "chapter" ? "number" : "text"}
            autoFocus={key === "latin"}
          />
        )}
      </label>
    );
  }
  return (
    <dialog
      aria-labelledby="title"
      ref={dialog}
      onCancel={(e) => {
        if (busy) e.preventDefault();
      }}
      onClose={close}
    >
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          saving(true);
          try {
            saved(await save(validate(word), initial.id));
            dialog.current!.close();
          } catch (err) {
            report((err as Error).message);
            saving(false);
          }
        }}
      >
        <div className={styles.row}>
          <h2 id="title">{initial.id ? "Edit" : "Add"} word</h2>
          <button
            type="button"
            disabled={busy}
            aria-label="Close"
            onClick={() => dialog.current!.close()}
          >
            ×
          </button>
        </div>
        <fieldset disabled={busy}>
          {field("latin", "Latin")}
          {field("english", "English meanings")}
          <small>Separate meanings with commas.</small>
          <div className={styles.row}>
            {field("part", "Part of speech", parts)}
            {field("chapter", "Chapter")}
          </div>
          <div className={styles.row}>
            {field("gender", "Gender", genders)}
            {field("declension", "Declension", declensions)}
            {word.part === "Preposition" &&
              field("requiredCase", "Required case", cases)}
          </div>
          {field("cognates", "English cognates")}
          {field("note", "Usage note")}
          {field("irregular", "Irregular conjugations or declensions")}
          {error && <p role="alert">{error}</p>}
          <button className={styles.primary}>Save word</button>
        </fieldset>
      </form>
    </dialog>
  );
}
