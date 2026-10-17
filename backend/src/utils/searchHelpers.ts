// User ka search input kabhi bhi seedha regex mein daalna khatarnak hai — agar wo
// koi special regex character (jaisa *, +, () ) type kar de, query crash ho sakti hai
// ya unexpected results de sakti hai. Ye function un characters ko "escape" kar deta hai.
export const escapeRegex = (str: string): string => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Prefix search — "123" likhne se "123456", "123789" sab match honge,
// lekin "23456" (jisme 123 kahin beech mein ho) match nahi hoga
export const prefixRegex = (term: string) => ({
  $regex: `^${escapeRegex(term)}`,
  $options: "i",
});