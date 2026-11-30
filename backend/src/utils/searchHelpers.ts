// User ka search input kabhi bhi seedha regex mein daalna khatarnak hai — agar wo
// koi special regex character (jaisa *, +, () ) type kar de, query crash ho sakti hai
// ya unexpected results de sakti hai. Ye function un characters ko "escape" kar deta hai.
export const escapeRegex = (str: string): string => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Turns any query value (string, array or object) into a short, safe search string
export const toSearchText = (value: unknown): string =>
  String(Array.isArray(value) ? value[0] ?? "" : value ?? "").trim().slice(0, 100);

// Case-insensitive "contains" search with regex special characters escaped
export const containsRegex = (term: string) => ({
  $regex: escapeRegex(term),
  $options: "i",
});

// Prefix search — "123" likhne se "123456", "123789" sab match honge,
// lekin "23456" (jisme 123 kahin beech mein ho) match nahi hoga
export const prefixRegex = (term: string) => ({
  $regex: `^${escapeRegex(term)}`,
  $options: "i",
});