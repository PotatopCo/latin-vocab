import { DatabaseSync } from "node:sqlite";
import { alternatives, type Draft, type Entry } from "../shared/vocabulary.ts";

export function openLibrary(path: string) {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000");
  const version = db.prepare("PRAGMA user_version").get()!.user_version;
  if (version === 0)
    db.exec(`BEGIN;
 CREATE TABLE entries(id INTEGER PRIMARY KEY, latin TEXT NOT NULL, part TEXT NOT NULL,
 chapter INTEGER NOT NULL CHECK(chapter>0), gender TEXT, declension TEXT, requiredCase TEXT, note TEXT, irregular TEXT) STRICT;
 CREATE TABLE meanings(entry INTEGER REFERENCES entries(id), position INTEGER, meaning TEXT NOT NULL, PRIMARY KEY(entry,position)) STRICT;
 PRAGMA user_version=1;
 COMMIT;`);
  if (version === 0 || version === 1)
    db.exec(`BEGIN;
CREATE TABLE reviews(id TEXT PRIMARY KEY,entry INTEGER NOT NULL REFERENCES entries(id),created TEXT NOT NULL,day TEXT NOT NULL,mode TEXT NOT NULL,reverse INTEGER NOT NULL,correct INTEGER NOT NULL,translation INTEGER,caseOK INTEGER) STRICT;
CREATE INDEX reviews_entry ON reviews(entry);
CREATE INDEX reviews_day ON reviews(day);
PRAGMA user_version=2;
COMMIT;`);
  if (version === 0 || version === 1 || version === 2)
    db.exec(`BEGIN;
ALTER TABLE entries ADD COLUMN cognates TEXT NOT NULL DEFAULT '';
PRAGMA user_version=3;
COMMIT;`);
  else if (version !== 3) throw Error("Unsupported database version");
  const list =
    db.prepare(`SELECT e.*,group_concat(m.meaning, ', ' ORDER BY m.position) AS english
 FROM entries e JOIN meanings m ON e.id=m.entry GROUP BY e.id ORDER BY e.id`);
  const insert = db.prepare(
    "INSERT INTO entries(latin,part,chapter,gender,declension,requiredCase,note,irregular,cognates) VALUES(?,?,?,?,?,?,?,?,?)",
  );
  const update = db.prepare(
    "UPDATE entries SET latin=?,part=?,chapter=?,gender=?,declension=?,requiredCase=?,note=?,irregular=?,cognates=? WHERE id=?",
  );
  const meaning = db.prepare("INSERT INTO meanings VALUES(?,?,?)");
  function save(word: Draft, id?: number) {
    const {
      latin,
      part,
      chapter,
      gender,
      declension,
      requiredCase,
      note,
      irregular,
      cognates,
      english,
    } = word;
    const values = [
      latin,
      part,
      chapter,
      gender,
      declension,
      requiredCase,
      note,
      irregular,
      cognates,
    ];
    db.exec("BEGIN IMMEDIATE");
    try {
      if (id === undefined) id = Number(insert.run(...values).lastInsertRowid);
      else {
        if (!update.run(...values, id).changes) {
          db.exec("ROLLBACK");
          return null;
        }
        db.prepare("DELETE FROM meanings WHERE entry=?").run(id);
      }
      alternatives(english).forEach((text, i) => meaning.run(id!, i, text));
      db.exec("COMMIT");
      return { ...word, id };
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  return { db, save, all: () => list.all() as Entry[] };
}
