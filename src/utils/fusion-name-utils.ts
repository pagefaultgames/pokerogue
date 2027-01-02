import i18next from "i18next";

/** Characters that separate the words of a name, and that names are split around. */
const SEPARATORS = [" ", "-", "・", ":", "："];
const THAI_THANTHAKHAT = "\u0E4C";
const THAI_LEADING_VOWELS = "เแโใไ";
/** Thai letters that usually act as a vowel when following an initial consonant. */
const THAI_VOWEL_LETTERS = "อวย";
const DEVANAGARI_VIRAMA = "\u094D";
/** Kana that cannot start a name fragment, as they extend or modify the preceding kana. */
const KANA_CONTINUATIONS = "ーャュョァィゥェォッぁぃぅぇぉゃゅょっゝヽヾ";
/** Minimum number of units the second name keeps in a syllabic fusion, so that it never gives a lone vowel. */
const MIN_KEPT_UNITS_B = 2;

/**
 * Split a name into its characters, each of them being a unit.
 * @param name - The name to split
 * @returns The list of characters
 */
function splitCharacters(name: string): string[] {
  return Array.from(name);
}

let devanagariSegmenter: Intl.Segmenter | undefined;

/**
 * Split a Devanagari name into aksharas (a consonant cluster with its vowel signs).
 * Grapheme clusters match aksharas in this script, conjuncts joined by a virama included.
 * The segmenter is created on first use, and a regex stands in for it in environments without `Intl.Segmenter`.
 * @param name - The name to split
 * @returns The list of aksharas
 */
function splitDevanagariUnits(name: string): string[] {
  if (typeof Intl.Segmenter === "function") {
    devanagariSegmenter ??= new Intl.Segmenter("hi", { granularity: "grapheme" });
    return Array.from(devanagariSegmenter.segment(name), ({ segment }) => segment);
  }

  const units: string[] = [];
  for (const token of name.match(/\P{M}\p{M}*/gu) ?? []) {
    const last = units.length - 1;
    // A virama joins its consonant to the next one (conjunct)
    if (last >= 0 && units[last].endsWith(DEVANAGARI_VIRAMA)) {
      units[last] += token;
    } else {
      units.push(token);
    }
  }
  return units;
}

/**
 * Split a Thai name into rough syllables.
 * Leading vowels stay attached to the consonant they precede, while silent letters
 * (marked with thanthakhat) and final consonants stay attached to the previous syllable.
 * @param name - The name to split
 * @returns The list of syllables
 */
function splitThaiUnits(name: string): string[] {
  const tokens = name.match(/[เแโใไ]?\P{M}\p{M}*[ะาำๅ]*/gu) ?? [];
  const units: string[] = [];
  tokens.forEach((token, i) => {
    const previous = units.length - 1;
    const isBare = token.length === 1 && !THAI_LEADING_VOWELS.includes(token);
    const startsNextSyllable = tokens[i + 1] === undefined || THAI_LEADING_VOWELS.includes(tokens[i + 1][0]);
    const attachesToPrevious =
      previous >= 0
      && (token.includes(THAI_THANTHAKHAT)
        || (isBare
          && (startsNextSyllable
            || (THAI_VOWEL_LETTERS.includes(token)
              && (units[previous].length === 1 || THAI_LEADING_VOWELS.includes(units[previous][0]))))));
    if (attachesToPrevious) {
      units[previous] += token;
    } else {
      units.push(token);
    }
  });
  return units;
}

/** Properties shared by the fusion rules of every language. */
interface BaseFusionRules {
  /** The primary language subtags (e.g. `"zh"` for `"zh-Hans"`) these rules apply to. */
  langCodes: readonly string[];
  /** Maximum length of a fused name, excluding any prefix or suffix word. */
  maxLength: number;
}

/**
 * Rules for scripts where vowels are used to find syllables (Latin and Cyrillic).
 * The first name is cut after its first vowel group, and the second name is cut after its own.
 */
interface AlphabeticFusionRules extends BaseFusionRules {
  kind: "alphabetic";
  /** Regex character class content matching every letter of the alphabet. */
  letters: string;
  /** Regex character class content matching every vowel of the alphabet. */
  vowels: string;
  /** Regex character class content matching the vowels that are not repeated when fragments are glued together. */
  repeatedVowels: string;
  /** Whether an `n` or `m` after a vowel is part of a nasal vowel and stays with it. */
  nasalVowels?: boolean;
  /** Whether the second name is also cut after its whole first vowel group, instead of after its first vowel. */
  keepVowelGroups?: boolean;
  /** Matches the part of the first name kept by the fusion (group 1) and the rest (group 2). */
  fragAPattern: RegExp;
  /** Matches the start of the second name that is dropped (group 1) and the part that is kept (group 2). */
  fragBPattern: RegExp;
  /** Matches the vowels that are not repeated when the fragments are glued together. */
  repeatedVowelPattern: RegExp;
  /** Matches the last syllable of a name: its last vowel group, with the consonants around it. */
  lastSyllablePattern: RegExp;
}

/**
 * Rules for scripts where each character or syllable is a unit (Japanese, Chinese, Korean, Thai and Hindi).
 * The first half of the first name is glued to the second half of the second name.
 */
interface SyllabicFusionRules extends BaseFusionRules {
  kind: "syllabic";
  /** Splits a name into the units that fusions are made of. */
  splitUnits: (name: string) => string[];
  /** Whether units are short, so that the second name contributes fewer of them. */
  shortUnits?: boolean;
  /** Units that cannot start a fragment, as they extend the unit before them. */
  continuations?: string;
}

type FusionRules = AlphabeticFusionRules | SyllabicFusionRules;

type AlphabeticFusionConfig = Omit<
  AlphabeticFusionRules,
  "kind" | "fragAPattern" | "fragBPattern" | "repeatedVowelPattern" | "lastSyllablePattern"
>;

/**
 * Build alphabetic fusion rules from their description.
 * @param config - The description of the rules
 * @returns The {@linkcode AlphabeticFusionRules}, including the patterns derived from the description
 */
function defineAlphabeticRules(config: AlphabeticFusionConfig): AlphabeticFusionRules {
  const { letters, vowels, repeatedVowels, nasalVowels, keepVowelGroups } = config;
  const nasal = nasalVowels ? `(?:[nm](?![${vowels}]))?` : "";
  const fragment = (vowelQuantifier: string) =>
    new RegExp(`([${letters}]{2}.*?[${vowels}\\-'’]${vowelQuantifier}${nasal})(.*?)$`, "iu");
  return {
    ...config,
    kind: "alphabetic",
    fragAPattern: fragment("+"),
    fragBPattern: fragment(keepVowelGroups ? "+" : ""),
    repeatedVowelPattern: new RegExp(`[${repeatedVowels}]`, "u"),
    lastSyllablePattern: new RegExp(`[^${vowels}]*[${vowels}]+[^${vowels}]*$`, "iu"),
  };
}

/** Fallback rules, used for every language without its own rules. */
const DEFAULT_FUSION_RULES = defineAlphabeticRules({
  langCodes: [],
  maxLength: 12,
  letters: "a-zéíóúãäåöçüşğıİ",
  vowels: "aeiouyéíóúãäåöüıİ",
  repeatedVowels: "aiu",
});

const FUSION_RULES: readonly FusionRules[] = [
  defineAlphabeticRules({
    langCodes: ["ru", "uk"],
    maxLength: 12,
    letters: "а-яёіїєґ’",
    vowels: "аеёиоуыэюяіїє",
    repeatedVowels: "аеёиоуыэюяіїє",
  }),
  // French names have accented vowels, vowel groups that sound like a single vowel (`ou`, `oi`, `eau`...)
  // and nasal vowels, where the `n` or `m` after a vowel is not a consonant of its own (`bon`, `lampe`)
  defineAlphabeticRules({
    langCodes: ["fr"],
    maxLength: 12,
    letters: "a-zàâæçéèêëîïôœùûüÿ",
    vowels: "aeiouyàâæéèêëîïôœùûüÿ",
    repeatedVowels: "aiuàâîïùûüéèêëô",
    nasalVowels: true,
    keepVowelGroups: true,
  }),
  // German names have umlauts and diphthongs (`ei`, `eu`, `au`, `ie`...) that must not be split
  defineAlphabeticRules({
    langCodes: ["de"],
    maxLength: 12,
    letters: "a-zäöüß",
    vowels: "aeiouyäöü",
    repeatedVowels: "aiuäöü",
    keepVowelGroups: true,
  }),
  {
    kind: "syllabic",
    langCodes: ["ja"],
    maxLength: 6,
    splitUnits: splitCharacters,
    shortUnits: true,
    continuations: KANA_CONTINUATIONS,
  },
  { kind: "syllabic", langCodes: ["ko"], maxLength: 6, splitUnits: splitCharacters },
  { kind: "syllabic", langCodes: ["zh"], maxLength: 6, splitUnits: splitCharacters },
  { kind: "syllabic", langCodes: ["th"], maxLength: 17, splitUnits: splitThaiUnits, shortUnits: true },
  { kind: "syllabic", langCodes: ["hi"], maxLength: 14, splitUnits: splitDevanagariUnits, shortUnits: true },
];

/**
 * Get the fusion rules of a language.
 * @param language - The language code, e.g. `"fr"` or `"zh-Hans"`
 * @returns The matching {@linkcode FusionRules}, or the default rules if the language has none
 */
function getFusionRules(language: string): FusionRules {
  const langCode = language.split("-")[0];
  return FUSION_RULES.find(rules => rules.langCodes.includes(langCode)) ?? DEFAULT_FUSION_RULES;
}

/** Where a syllabic fusion is cut: the first name keeps `unitsA.slice(0, endA)` and the second `unitsB.slice(startB)`. */
interface SyllabicCut {
  endA: number;
  startB: number;
}

/**
 * Get the cut that glues the first half of the first name to the second half of the second name.
 * Units that extend the one before them are never left at the start of a fragment.
 * @param rules - The {@linkcode SyllabicFusionRules} to follow
 * @param unitsA - The units of the first name
 * @param unitsB - The units of the second name
 * @returns The {@linkcode SyllabicCut}
 */
function getHalfCut(
  { shortUnits, continuations = "" }: SyllabicFusionRules,
  unitsA: readonly string[],
  unitsB: readonly string[],
): SyllabicCut {
  const keptB = Math.max(
    Math.min(MIN_KEPT_UNITS_B, unitsB.length),
    shortUnits ? Math.floor(unitsB.length / 2) : Math.ceil(unitsB.length / 2),
  );
  let endA = Math.ceil(unitsA.length / 2);
  let startB = unitsB.length - keptB;

  while (endA < unitsA.length && continuations.includes(unitsA[endA])) {
    endA++;
  }
  while (startB > 0 && continuations.includes(unitsB[startB])) {
    startB--;
  }
  return { endA, startB };
}

/** Which of the two names is shortened first when a fusion is too long. */
type ShrinkTarget = "A" | "B";

/**
 * Move a cut to the separators of the names, if they have any: the first name is cut after its first separator
 * and the second name before it, which is dropped if the first part already ends with one.
 * @param unitsA - The units of the first name
 * @param unitsB - The units of the second name
 * @param cut - The cut to move
 * @returns The moved cut, and which name should be shortened first so that its separator is kept, if only one has one
 */
function moveCutToSeparators(
  unitsA: readonly string[],
  unitsB: readonly string[],
  cut: SyllabicCut,
): SyllabicCut & { shrinkFirst: ShrinkTarget | undefined } {
  const runA = findSeparatorRun(unitsA);
  const runB = findSeparatorRun(unitsB);
  const endA = runA?.end ?? cut.endA;
  let startB = cut.startB;
  if (runB) {
    startB = SEPARATORS.includes(unitsA[endA - 1]) ? runB.end : runB.start;
  }

  let shrinkFirst: ShrinkTarget | undefined;
  if (runB && !runA) {
    shrinkFirst = "A";
  } else if (runA && !runB) {
    shrinkFirst = "B";
  }
  return { endA, startB, shrinkFirst };
}

/**
 * Shrink a cut by one unit, from the end of the first name or the start of the second one.
 * Units that extend the one before them are skipped so that they are never left at the start of a fragment.
 * @param cut - The cut to shrink
 * @param shrinkTarget - The name to shrink
 * @param unitsA - The units of the first name
 * @param unitsB - The units of the second name
 * @param continuations - The units that extend the one before them
 * @returns The shrunk cut
 */
function shrinkCutOnce(
  { endA, startB }: SyllabicCut,
  shrinkTarget: ShrinkTarget,
  unitsA: readonly string[],
  unitsB: readonly string[],
  continuations: string,
): SyllabicCut {
  if (shrinkTarget === "A") {
    do {
      endA--;
    } while (endA > 1 && continuations.includes(unitsA[endA]));
  } else {
    do {
      startB++;
    } while (startB < unitsB.length - 1 && continuations.includes(unitsB[startB]));
  }
  return { endA, startB };
}

/**
 * Shrink a cut until the fused name fits within the maximum length.
 * The longest name is shrunk first, unless one is asked to be.
 * @param rules - The {@linkcode SyllabicFusionRules} to follow
 * @param unitsA - The units of the first name
 * @param unitsB - The units of the second name
 * @param cut - The cut to shrink
 * @param shrinkFirst - The name to shorten first when both can be, instead of the longest one
 * @returns The shrunk cut
 */
function shrinkCutToFit(
  { maxLength, continuations = "" }: SyllabicFusionRules,
  unitsA: readonly string[],
  unitsB: readonly string[],
  cut: SyllabicCut,
  shrinkFirst: ShrinkTarget | undefined,
): SyllabicCut {
  const lengthA = (c: SyllabicCut) => unitsA.slice(0, c.endA).join("").length;
  const lengthB = (c: SyllabicCut) => unitsB.slice(c.startB).join("").length;

  while (lengthA(cut) + lengthB(cut) > maxLength) {
    const canShrinkA = cut.endA > 1;
    const canShrinkB = cut.startB < unitsB.length - 1;
    if (!(canShrinkA || canShrinkB)) {
      break;
    }

    // The second name only goes below its minimum once the first one cannot be shortened any more
    const isBAtMinimum = unitsB.length - cut.startB <= MIN_KEPT_UNITS_B;
    let shrinkTarget: ShrinkTarget = canShrinkA ? "A" : "B";
    if (canShrinkA && canShrinkB && !isBAtMinimum) {
      shrinkTarget = shrinkFirst ?? (lengthA(cut) > lengthB(cut) ? "A" : "B");
    }
    cut = shrinkCutOnce(cut, shrinkTarget, unitsA, unitsB, continuations);
  }
  return cut;
}

/**
 * Fuse two names written in a script where each character or syllable is a unit.
 * The first half of `nameA` is glued to the second half of `nameB`.
 * @param rules - The {@linkcode SyllabicFusionRules} to follow
 * @param nameA - The first name
 * @param nameB - The second name
 * @returns The fused name
 */
function fuseSyllabicNames(rules: SyllabicFusionRules, nameA: string, nameB: string): string {
  const unitsA = rules.splitUnits(nameA);
  const unitsB = rules.splitUnits(nameB);

  const { shrinkFirst, ...cut } = moveCutToSeparators(unitsA, unitsB, getHalfCut(rules, unitsA, unitsB));
  const { endA, startB } = shrinkCutToFit(rules, unitsA, unitsB, cut, shrinkFirst);

  return unitsA.slice(0, endA).join("") + unitsB.slice(startB).join("");
}

/**
 * Shorten two name fragments so that, once glued together, they fit within a maximum length.
 * The longer fragment is shortened first, from its end for `fragA` and from its start for `fragB`, and each fragment keeps at least 2 characters.
 * @param fragA - The first fragment
 * @param fragB - The second fragment
 * @param maxLength - The maximum combined length
 * @returns The (possibly shortened) fragments
 */
function fitFusionFragments(fragA: string, fragB: string, maxLength: number): [string, string] {
  const minFragLength = 2;
  while (fragA.length + fragB.length > maxLength) {
    const canShrinkA = fragA.length > minFragLength;
    const canShrinkB = fragB.length > minFragLength;
    if (canShrinkA && (fragA.length > fragB.length || !canShrinkB)) {
      fragA = fragA.slice(0, -1);
    } else if (canShrinkB) {
      fragB = fragB.slice(1);
    } else {
      break;
    }
  }
  return [fragA, fragB];
}

/** A run of consecutive separators in a name, from `start` (included) to `end` (excluded). */
interface SeparatorRun {
  start: number;
  end: number;
}

/**
 * Find the separators that names are split around: the first separator of a name, with the separators next to it (e.g. the colon and the space of `Type: Null`).
 * A separator at the very start or end of the name is ignored.
 * @param units - The characters or units of the name
 * @returns The {@linkcode SeparatorRun}, or `undefined` if the name has none
 */
function findSeparatorRun(units: readonly string[]): SeparatorRun | undefined {
  const index = units.findIndex(u => SEPARATORS.includes(u));
  if (index === -1) {
    return;
  }

  let start = index;
  while (start > 0 && SEPARATORS.includes(units[start - 1])) {
    start--;
  }
  let end = index + 1;
  while (end < units.length && SEPARATORS.includes(units[end])) {
    end++;
  }
  return start > 0 && end < units.length ? { start, end } : undefined;
}

/**
 * Capitalize the first letter of a text, following the case rules of a language.
 * @param text - The text to change
 * @param language - The language whose case rules apply, e.g. `"tr"`
 * @returns The text with its first letter in upper case
 */
function capitalizeFirst(text: string, language: string): string {
  return text.slice(0, 1).toLocaleUpperCase(language) + text.slice(1);
}

/**
 * Lowercase the first letter of a text, following the case rules of a language.
 * @param text - The text to change
 * @param language - The language whose case rules apply, e.g. `"tr"`
 * @returns The text with its first letter in lower case
 */
function decapitalizeFirst(text: string, language: string): string {
  return text.slice(0, 1).toLocaleLowerCase(language) + text.slice(1);
}

/**
 * Get the part of the first name kept by a fusion.
 * Names with a hyphen or a space are always cut right after their first separators.
 * @param rules - The {@linkcode AlphabeticFusionRules} to follow
 * @param nameA - The first name
 * @returns The kept part of the name
 */
function getFragA({ fragAPattern }: AlphabeticFusionRules, nameA: string): string {
  const unitsA = Array.from(nameA);
  const run = findSeparatorRun(unitsA);
  if (run) {
    return unitsA.slice(0, run.end).join("");
  }
  return fragAPattern.exec(nameA)?.[1] ?? nameA;
}

/**
 * Remove from the start of the second fragment the letters it would repeat from the end of the first one.
 * @param fragB - The second fragment
 * @param lastCharA - The last character of the first fragment
 * @param repeatedVowelPattern - Matches the vowels that are not repeated when fragments are glued together
 * @returns The second fragment, without the repeated start
 */
function dropRepeatedStart(fragB: string, lastCharA: string, repeatedVowelPattern: RegExp): string {
  if (lastCharA !== fragB[0]) {
    return fragB;
  }
  if (repeatedVowelPattern.test(lastCharA)) {
    return fragB.slice(1);
  }
  const chars = Array.from(fragB);
  const newCharIndex = chars.findIndex(char => char !== lastCharA);
  return newCharIndex > 0 ? chars.slice(newCharIndex).join("") : fragB;
}

/**
 * Get the part of the second name kept by a fusion.
 * Names with a hyphen or a space keep everything from their first separator, left whole and as written.
 * When the first part already ends with a separator, the separator of the second name is dropped, and a name without one keeps its last syllable, capitalized.
 * @param rules - The {@linkcode AlphabeticFusionRules} to follow
 * @param nameB - The second name
 * @param fragA - The part of the first name that precedes it
 * @param language - The language of the names, used to change the case of letters (e.g. Turkish `i` and `İ`)
 * @returns The kept part of the name
 */
function getFragB(rules: AlphabeticFusionRules, nameB: string, fragA: string, language: string): string {
  const { fragBPattern, repeatedVowelPattern, lastSyllablePattern } = rules;
  const lastCharA = fragA.slice(-1);
  const followsSeparator = SEPARATORS.includes(lastCharA);

  const unitsB = Array.from(nameB);
  const run = findSeparatorRun(unitsB);
  if (run) {
    return unitsB.slice(followsSeparator ? run.end : run.start).join("");
  }

  const lastSyllable = followsSeparator ? lastSyllablePattern.exec(nameB)?.[0] : undefined;
  if (lastSyllable) {
    return capitalizeFirst(lastSyllable, language);
  }

  const applyCase = (text: string): string =>
    followsSeparator ? capitalizeFirst(text, language) : decapitalizeFirst(text, language);
  const fragBMatch = fragBPattern.exec(nameB);
  if (!fragBMatch) {
    return applyCase(nameB);
  }

  // What follows the two leading letters of the cut-off part of B, kept when nothing comes after it
  const fragBTail = fragBMatch[1].slice(2);
  const fragB = (/[-'’]/.test(fragBTail) ? fragBTail : "") + fragBMatch[2] || fragBTail;
  return applyCase(dropRepeatedStart(fragB, lastCharA, repeatedVowelPattern));
}

/**
 * Fuse two names written in a script where vowels are used to find syllables.
 * @param rules - The {@linkcode AlphabeticFusionRules} to follow
 * @param nameA - The first name
 * @param nameB - The second name
 * @param language - The language of the names
 * @returns The fused name
 */
function fuseAlphabeticNames(rules: AlphabeticFusionRules, nameA: string, nameB: string, language: string): string {
  let fragA = getFragA(rules, nameA);
  let fragB = getFragB(rules, nameB, fragA, language);

  // Prevents some unfortunate fusion names from Rapidash + X
  if (fragA === "Rapi") {
    fragA = "Rapid";
    if (fragB === "ng") {
      fragB = nameB.slice(nameB.length - 3);
    }
  }

  // Words around a separator are kept whole, so the length limit does not apply to them
  if (!(SEPARATORS.includes(fragA.slice(-1)) || SEPARATORS.includes(fragB.slice(0, 1)))) {
    [fragA, fragB] = fitFusionFragments(fragA, fragB, rules.maxLength);
  }

  return fragA + fragB;
}

/**
 * Fuse the names of two species.
 * Names made of several words (e.g. `Tapu Koko`, `Mr. Mime`) are split around their spaces, hyphens and the like.
 * @param speciesAName - The name of the first species
 * @param speciesBName - The name of the second species
 * @param language - (Default the current game language, or `"en"`) The language of the names
 * @returns The fused name
 */
export function getFusedSpeciesName(
  speciesAName: string,
  speciesBName: string,
  language: string = i18next.resolvedLanguage ?? "en",
): string {
  const rules = getFusionRules(language);
  return rules.kind === "syllabic"
    ? fuseSyllabicNames(rules, speciesAName, speciesBName)
    : fuseAlphabeticNames(rules, speciesAName, speciesBName, language);
}

/** The text a form adds around the name of a species, e.g. `Mega ` and ` X` for `Mega Charizard X`. */
export interface FormNameAffixes {
  /** The text before the name, e.g. `Mega `. */
  prefix: string;
  /** The text after the name, e.g. ` X`. */
  suffix: string;
}

/**
 * Fuse the names of two species, then add the text their forms put around their names (e.g. `Mega {{pokemonName}}`).
 * These affixes are kept out of the fusion itself so that they never change how the names are cut.
 * The prefix of the first species is used if it has one, and the suffix of the second species is used if it has one.
 * @param speciesAName - The name of the first species, without any form affix
 * @param speciesBName - The name of the second species, without any form affix
 * @param affixesA - The form affixes of the first species
 * @param affixesB - The form affixes of the second species
 * @param language - (Default the current game language, or `"en"`) The language of the names
 * @returns The fused name, with its form affixes
 */
export function getFusedFormName(
  speciesAName: string,
  speciesBName: string,
  affixesA: FormNameAffixes,
  affixesB: FormNameAffixes,
  language?: string,
): string {
  const fusedName = getFusedSpeciesName(speciesAName, speciesBName, language);
  return `${affixesA.prefix || affixesB.prefix}${fusedName}${affixesB.suffix || affixesA.suffix}`;
}
