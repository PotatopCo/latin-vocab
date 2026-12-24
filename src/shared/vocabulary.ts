export const parts = [
  "Noun",
  "Verb",
  "Adjective",
  "Adverb",
  "Preposition",
  "Pronoun",
  "Conjunction",
  "Interjection",
  "Numeral",
  "Other",
];
export const genders = ["", "Masculine", "Feminine", "Neuter"];
export const declensions = [
  "",
  "1st",
  "2nd",
  "3rd",
  "4th",
  "5th",
  "1st / 2nd",
  "Irregular",
  "Indeclinable",
];
export const cases = [
  "",
  "Accusative",
  "Ablative",
  "Accusative or ablative",
  "Genitive",
  "Dative",
];

export const blank = {
  latin: "",
  english: "",
  cognates: "",
  part: "Noun",
  chapter: 1,
  gender: "",
  declension: "",
  requiredCase: "",
  note: "",
  irregular: "",
};
export type Draft = typeof blank;
export type Entry = Draft & { id: number };
export const alternatives = (text: string) =>
  text
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
export const normalize = (text: string) =>
  text.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");

export function validate(input: unknown): Draft {
  if (!input || typeof input !== "object") throw Error("Missing word.");
  const data = input as Record<string, unknown>;
  function field(key: keyof Draft, choices?: string[]) {
    const value = data[key];
    if (typeof value !== "string" || (choices && !choices.includes(value)))
      throw Error("Invalid " + key);
    return value.trim();
  }
  const latin = field("latin");
  const meanings = alternatives(field("english"));
  const part = field("part", parts);
  const chapter = data.chapter;
  if (!alternatives(latin).length) throw Error("Enter a Latin word.");
  if (!meanings.length) throw Error("Enter an English meaning.");
  if (
    typeof chapter !== "number" ||
    !Number.isSafeInteger(chapter) ||
    chapter < 1
  )
    throw Error("Enter a positive whole chapter number.");
  return {
    latin,
    english: meanings.join(", "),
    cognates: field("cognates"),
    part,
    chapter,
    gender: field("gender", genders),
    declension: field("declension", declensions),
    requiredCase: part === "Preposition" ? field("requiredCase", cases) : "",
    note: field("note"),
    irregular: field("irregular"),
  };
}
