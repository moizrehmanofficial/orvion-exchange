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
// Safe page/limit from the query string: page >= 1, limit 1-100 (default 20)
export const parsePagination = (page: unknown, limit: unknown) => {
  const pageNum = Math.max(1, parseInt(String(page)) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(String(limit)) || 20));
  return { pageNum, limitNum };
};
