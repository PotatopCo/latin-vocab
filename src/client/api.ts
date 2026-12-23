import type { Draft, Entry } from "../shared/vocabulary.ts";
export async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const response = await fetch("/api/" + path, options);
  if (!response.ok)
    throw Error("Could not complete the request. Check Folia and try again.");
  return response.json();
}
export function save(word: Draft, id?: number) {
  return request<Entry>(id ? "entries/" + id : "entries", {
    method: id ? "PUT" : "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(word),
  });
}
