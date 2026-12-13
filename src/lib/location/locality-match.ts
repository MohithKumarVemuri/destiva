/**
 * Fuzzy / partial locality matcher used by LocalityAutocomplete.
 * Supports exact, prefix, word-prefix, substring, subsequence, and 3-char prefix tolerance.
 */
export function matchLocalityScore(name: string, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q) return 1;
  const target = name.toLowerCase();
  if (target === q) return 100;
  if (target.startsWith(q)) return 90;
  const words = target.split(/\s+/);
  if (words.some((w) => w.startsWith(q))) return 80;
  if (target.includes(q)) return 70;

  let qi = 0;
  for (let ti = 0; ti < target.length && qi < q.length; ti++) {
    if (target[ti] === q[qi]) qi++;
  }
  if (qi === q.length) return 40;

  if (q.length >= 3 && target.includes(q.slice(0, 3))) return 35;

  return 0;
}
