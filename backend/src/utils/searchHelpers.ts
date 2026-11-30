// Putting a user's search input straight into a regex is dangerous: if they
// type a special regex character (such as *, +, () ), the query can crash
// or return unexpected results. This function "escapes" those characters.
export const escapeRegex = (str: string): string => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Turns any query value (string, array or object) into a short, safe search string
export const toSearchText = (value: unknown): string =>
  String(Array.isArray(value) ? value[0] ?? "" : value ?? "").trim().slice(0, 100);

// Case-insensitive "contains" search with regex special characters escaped
export const containsRegex = (term: string) => ({
  $regex: escapeRegex(term),
  $options: "i",
});

// Prefix search: typing "123" matches "123456" and "123789",
// but not "23456" (where 123 appears in the middle)
export const prefixRegex = (term: string) => ({
  $regex: `^${escapeRegex(term)}`,
  $options: "i",
});