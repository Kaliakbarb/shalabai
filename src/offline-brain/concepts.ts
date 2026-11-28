/**
 * Step 3: concepts + negation.
 * A concept is a small set of variants (normalised + stemmed phrases). A variant matches a run of the
 * child's stemmed tokens. «не / нет» within 2 tokens before it, or «емес / жоқ» within 2 tokens after it
 * (Kazakh negates after the word), flip its sign: «не будни, а суббота» counts as "суббота", not "будни".
 */
import { normalizeTokens, type Lang, type Tok } from './normalize'
import { stem } from './stem'

export type ConceptKind = 'answer' | 'evidence' | 'reason'

export interface Concept {
  id: string
  kind: ConceptKind
  weight: number
  variants: { ru: string[]; kk: string[] }
}

/** things that support Shalabai's mistake (e.g. «будни / жұмыс күндері») */
export interface WrongConcept {
  id: string
  variants: { ru: string[]; kk: string[] }
}

export interface Hit {
  id: string
  kind: ConceptKind | 'wrong'
  weight: number
  negated: boolean
  /** surface text in the child's explanation */
  surface: string
  /** where it starts in the text */
  at: number
}

export interface StemTok extends Tok {
  st: string
}

export function analyse(text: string, lang: Lang): StemTok[] {
  return normalizeTokens(text, lang).map((x) => ({ ...x, st: stem(x.t, lang) }))
}

/** negation word → how many tokens ahead it reaches («нет» usually means "no", so only the next word) */
const NEG_BEFORE: Record<Lang, Map<string, number>> = {
  ru: new Map([
    ['не', 2],
    ['ни', 2],
    ['нет', 1],
    ['нету', 1],
  ]),
  kk: new Map([['не', 1]]),
}
const NEG_AFTER: Record<Lang, Set<string>> = {
  ru: new Set([]),
  kk: new Set(['емес', 'жоқ', 'емe']),
}

/** a variant as stemmed tokens (variants are stored already normalised+stemmed; re-stemming is idempotent) */
const variantCache = new Map<string, string[]>()
export function variantTokens(v: string, lang: Lang): string[] {
  const k = lang + '|' + v
  let r = variantCache.get(k)
  if (!r) {
    r = analyse(v, lang).map((x) => x.st)
    variantCache.set(k, r)
  }
  return r
}

function findVariant(toks: StemTok[], vt: string[]): number[] {
  const at: number[] = []
  if (!vt.length) return at
  for (let i = 0; i + vt.length <= toks.length; i++) {
    let ok = true
    for (let j = 0; j < vt.length; j++) {
      const a = toks[i + j].st
      const b = vt[j]
      // prefix match lets «субботним» (stem «субботн») hit the variant «суббот»
      if (!(a === b || (b.length >= 4 && a.startsWith(b)))) {
        ok = false
        break
      }
    }
    if (ok) at.push(i)
  }
  return at
}

function negatedAt(toks: StemTok[], i: number, len: number, lang: Lang): boolean {
  for (let k = Math.max(0, i - 2); k < i; k++) {
    const reach = NEG_BEFORE[lang].get(toks[k].t)
    if (reach && i - k <= reach) return true
  }
  for (let k = i + len; k < Math.min(toks.length, i + len + 2); k++) if (NEG_AFTER[lang].has(toks[k].t)) return true
  return false
}

export function matchConcepts(text: string, original: string, lang: Lang, concepts: Concept[], wrong: WrongConcept[] = []): { hits: Hit[]; toks: StemTok[] } {
  const toks = analyse(text, lang)
  const hits: Hit[] = []
  const used = new Set<number>()
  const tryAll = (id: string, kind: Hit['kind'], weight: number, variants: string[]) => {
    // longest variants first so «пол ложки» wins over «ложк»
    const vs = [...variants].sort((a, b) => variantTokens(b, lang).length - variantTokens(a, lang).length)
    for (const v of vs) {
      const vt = variantTokens(v, lang)
      for (const i of findVariant(toks, vt)) {
        if (vt.some((_, j) => used.has(i + j))) continue
        vt.forEach((_, j) => used.add(i + j))
        const neg = negatedAt(toks, i, vt.length, lang)
        hits.push({ id, kind, weight, negated: neg, surface: original.slice(toks[i].s, toks[i + vt.length - 1].e), at: toks[i].s })
        return
      }
    }
  }
  for (const c of concepts) tryAll(c.id, c.kind, c.weight, c.variants[lang])
  for (const w of wrong) tryAll(w.id, 'wrong', 0, w.variants[lang])
  return { hits, toks }
}
