// Search for the FAQ page: accent- and case-insensitive, matches as you type (prefixes),
// forgives small typos, and knows related words in English and Spanish ("kids" finds the age question).

/** Lowercase, strip accents, keep letters and digits. "¿Niños?" → "ninos" */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export const tokenize = (text: string) => normalize(text).split(' ').filter(Boolean);

// Words people search with that the answers may not use. Each group counts as one meaning.
const SYNONYM_GROUPS = [
  ['allergy', 'allergies', 'allergen', 'allergens', 'allergic', 'gluten', 'vegan', 'vegetarian', 'celiac', 'coeliac', 'diet', 'dietary', 'intolerance', 'lactose', 'nuts', 'shellfish', 'alergia', 'alergias', 'alergeno', 'alergenos', 'vegano', 'vegetariano', 'celiaco', 'dieta', 'dieteticos', 'intolerancia', 'lactosa', 'marisco'],
  ['kid', 'kids', 'child', 'children', 'age', 'ages', 'teen', 'teenager', 'young', 'old', 'minor', 'nino', 'ninos', 'hijo', 'hijos', 'edad', 'menor', 'menores', 'adolescente'],
  ['voucher', 'vouchers', 'gift', 'giftcard', 'card', 'present', 'vale', 'vales', 'regalo', 'tarjeta'],
  ['price', 'prices', 'cost', 'costs', 'much', 'pay', 'euro', 'euros', 'money', 'precio', 'precios', 'cuesta', 'coste', 'pagar', 'dinero'],
  ['bring', 'wear', 'shoes', 'clothes', 'apron', 'traer', 'ropa', 'calzado', 'zapatos', 'delantal'],
  ['long', 'duration', 'hours', 'structure', 'schedule', 'dura', 'duracion', 'horas', 'estructura'],
  ['people', 'group', 'size', 'students', 'personas', 'grupo', 'alumnos'],
  ['expire', 'expires', 'expiry', 'valid', 'validity', 'caduca', 'caducidad', 'valido', 'validez'],
  ['print', 'printed', 'post', 'posted', 'physical', 'impreso', 'impresa', 'imprimir', 'correo', 'fisico'],
  ['drink', 'drinks', 'wine', 'beer', 'alcohol', 'bebida', 'bebidas', 'vino', 'cerveza'],
  ['leftovers', 'takeaway', 'sobras', 'recipientes'],
  ['include', 'included', 'includes', 'incluye', 'incluido'],
  ['use', 'redeem', 'code', 'usar', 'canjear', 'codigo'],
];

const SYNONYMS = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) for (const word of group) SYNONYMS.set(word, group);

// Filler words skipped unless the query is nothing but them
const STOPWORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'am', 'be', 'do', 'does', 'i', 'im', 'we', 'you', 'your', 'our', 'can', 'could', 'should', 'would', 'will', 'need', 'have', 'has', 'get',
  'what', 'how', 'when', 'where', 'which', 'who', 'why', 'to', 'of', 'in', 'on', 'at', 'for', 'with', 'about', 'and', 'or', 'it', 'my', 'me', 'this', 'that', 'there', 'any', 'if',
  'el', 'la', 'los', 'las', 'un', 'una', 'de', 'del', 'que', 'y', 'o', 'en', 'es', 'son', 'se', 'me', 'mi', 'tu', 'su', 'por', 'para', 'con', 'sobre', 'al', 'lo', 'hay', 'si',
  'como', 'cual', 'cuanto', 'cuantos', 'cuando', 'donde', 'puedo', 'puede', 'debo', 'tengo', 'necesito', 'hace', 'falta', 'este', 'esta',
]);

/** Edit distance, stopping early once it passes `max`. */
function withinDistance(a: string, b: string, max: number): boolean {
  if (Math.abs(a.length - b.length) > max) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, row[j]);
    }
    if (rowMin > max) return false;
    prev = row;
  }
  return prev[b.length] <= max;
}

/** How well one document word answers one search word: 3 exact, 2 starts with it, 1 close typo, 0 no match. */
function wordScore(docWord: string, term: string, allowTypos: boolean): number {
  if (docWord === term) return 3;
  if (term.length >= 2 && docWord.startsWith(term)) return 2;
  if (allowTypos && term.length >= 4) {
    const maxEdits = term.length >= 7 ? 2 : 1;
    if (withinDistance(docWord, term, maxEdits)) return 1;
    // A typo in a word still being typed ("alerg" → "allerg…")
    if (term.length >= 5 && withinDistance(docWord.slice(0, term.length), term, 1)) return 1;
  }
  return 0;
}

export interface Searchable {
  id: string;
  question: string;
  /** The answer as plain text */
  text: string;
}

export interface IndexedEntry {
  id: string;
  questionWords: string[];
  answerWords: string[];
}

export const indexEntries = (entries: Searchable[]): IndexedEntry[] =>
  entries.map(({ id, question, text }) => ({ id, questionWords: tokenize(question), answerWords: tokenize(text) }));

/** The query's words, each with the related words it also stands for. */
export function parseQuery(query: string): string[][] {
  const words = tokenize(query);
  const meaningful = words.filter((word) => !STOPWORDS.has(word));
  return (meaningful.length ? meaningful : words).map((word) => {
    // A word still being typed ("aller") picks up the group of the word it starts
    const group = SYNONYMS.get(word) ?? (word.length >= 4 ? SYNONYM_GROUPS.find((g) => g.some((w) => w.startsWith(word))) : undefined);
    return group ? [word, ...group.filter((w) => w !== word)] : [word];
  });
}

function bestScore(words: string[], variants: string[]): number {
  let best = 0;
  for (const word of words) {
    for (let v = 0; v < variants.length; v++) {
      // The word as typed beats a related word; typos are only forgiven in the word as typed
      const score = v === 0 ? wordScore(word, variants[0], true) : wordScore(word, variants[v], false) * 0.7;
      if (score > best) best = score;
      if (best === 3) return best;
    }
  }
  return best;
}

/** Ids of the matching entries, best first (question hits count most). */
export function searchEntries(index: IndexedEntry[], query: string): string[] {
  const terms = parseQuery(query);
  if (!terms.length) return index.map((entry) => entry.id);
  // Short searches must match every word; longer, question-like ones may miss one word in three
  const needed = terms.length <= 2 ? terms.length : terms.length - Math.floor(terms.length / 3);

  const scored: { id: string; score: number; order: number }[] = [];
  index.forEach((entry, order) => {
    let total = 0;
    let matched = 0;
    for (const variants of terms) {
      const score = Math.max(bestScore(entry.questionWords, variants) * 2, bestScore(entry.answerWords, variants));
      if (score > 0) matched++;
      total += score;
    }
    if (matched >= needed) scored.push({ id: entry.id, score: total, order });
  });
  return scored.sort((a, b) => b.score - a.score || a.order - b.order).map((entry) => entry.id);
}

/** Split text into pieces, flagging the words that match the query, for highlighting. */
export function highlightParts(text: string, query: string): { text: string; match: boolean }[] {
  const terms = parseQuery(query);
  if (!terms.length) return [{ text, match: false }];
  return text
    .split(/([\p{L}\p{N}]+)/u)
    .filter(Boolean)
    .map((piece) => {
      const word = normalize(piece);
      const match = !!word && terms.some((variants) => variants.some((variant, v) => wordScore(word, variant, v === 0) > 0));
      return { text: piece, match };
    });
}
