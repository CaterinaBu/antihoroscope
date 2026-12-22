// Load canonical, stable-ID content; adapters may pass only the currently requested set.
export function normalizeLines(text) {
  return text.replace(/^\uFEFF/, '').split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
}
export function buildCatalog(base, zodiac, words, reactions) {
  return { predictions: { base, ...zodiac }, words: normalizeLines(words), reactions: Object.fromEntries(Object.entries(reactions).map(([key,text])=>[key,normalizeLines(text)])) };
}
