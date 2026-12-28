import i18next from "i18next";

const DEVANAGARI_VIRAMA = "\u094D";
const THAI_THANTHAKHAT = "\u0E4C";
const THAI_LEADING_VOWELS = "เแโใไ";
/** Thai letters that usually act as a vowel when following an initial consonant. */
const THAI_VOWEL_LETTERS = "อวย";
/** Kana that cannot start a name fragment, as they extend or modify the preceding kana. */
const KANA_CONTINUATIONS = "ーャュョァィゥェォッぁぃぅぇぉゃゅょっゝヽヾ";

/**
 * Split a name into its characters, each of them being a unit.
 * @param name - The name to split
 * @returns The list of characters
 */
function splitCharacters(name: string): string[] {
  return Array.from(name);
}

/**
 * Split a Devanagari name into aksharas (a consonant cluster with its vowel signs).
 * @param name - The name to split
 * @returns The list of aksharas
 */
function splitDevanagariUnits(name: string): string[] {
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
  "kind" | "fragAPattern" | "fragBPattern" | "repeatedVowelPattern"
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
    new RegExp(`([${letters}]{2}.*?[${vowels}\\-']${vowelQuantifier}${nasal})(.*?)$`, "iu");
  return {
    ...config,
    kind: "alphabetic",
    fragAPattern: fragment("+"),
    fragBPattern: fragment(keepVowelGroups ? "+" : ""),
    repeatedVowelPattern: new RegExp(`[${repeatedVowels}]`, "u"),
  };
}

/** Fallback rules, used for every language without its own rules. */
const DEFAULT_FUSION_RULES = defineAlphabeticRules({
  langCodes: [],
  maxLength: 12,
  letters: "a-z",
  // `y` is only a vowel at the end of the name
  vowels: "aeiou(?:y$)",
  repeatedVowels: "aiu",
});

const FUSION_RULES: readonly FusionRules[] = [
  defineAlphabeticRules({
    langCodes: ["ru", "uk"],
    maxLength: 12,
    letters: "а-яёіїєґ",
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

//#endregion

//#region Fusion

/**
 * Fuse two names written in a script where each character or syllable is a unit.
 * The first half of `nameA` is glued to the second half of `nameB`.
 * @param rules - The {@linkcode SyllabicFusionRules} to follow
 * @param nameA - The first name, without any space-separated prefix or suffix
 * @param nameB - The second name, without any space-separated prefix or suffix
 * @returns The fused name
 */
function fuseSyllabicNames(rules: SyllabicFusionRules, nameA: string, nameB: string): string {
  const { splitUnits, shortUnits, maxLength, continuations = "" } = rules;
  const unitsA = splitUnits(nameA);
  const unitsB = splitUnits(nameB);

  let endA = Math.ceil(unitsA.length / 2);
  let startB = unitsB.length - (shortUnits ? Math.max(1, Math.floor(unitsB.length / 2)) : Math.ceil(unitsB.length / 2));

  while (endA < unitsA.length && continuations.includes(unitsA[endA])) {
    endA++;
  }
  while (startB > 0 && continuations.includes(unitsB[startB])) {
    startB--;
  }

  const lengthA = () => unitsA.slice(0, endA).join("").length;
  const lengthB = () => unitsB.slice(startB).join("").length;

  // Shrink the longer fragment until the name fits, keeping units together with their continuations
  while (lengthA() + lengthB() > maxLength && (endA > 1 || startB < unitsB.length - 1)) {
    if (endA > 1 && (lengthA() > lengthB() || startB >= unitsB.length - 1)) {
      endA--;
      while (endA > 1 && continuations.includes(unitsA[endA])) {
        endA--;
      }
    } else {
      startB++;
      while (startB < unitsB.length - 1 && continuations.includes(unitsB[startB])) {
        startB++;
      }
    }
  }

  return unitsA.slice(0, endA).join("") + unitsB.slice(startB).join("");
}

/**
 * Shorten two name fragments so that, once glued together, they fit within a maximum length.
 * The longer fragment is shortened first, from its end for `fragA` and from its start for `fragB`,
 * and each fragment keeps at least 2 characters.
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

/**
 * Fuse two names written in a script where vowels are used to find syllables.
 * @param rules - The {@linkcode AlphabeticFusionRules} to follow
 * @param nameA - The first name, without any space-separated prefix or suffix
 * @param nameB - The second name, without any space-separated prefix or suffix
 * @returns The fused name
 */
function fuseAlphabeticNames(rules: AlphabeticFusionRules, nameA: string, nameB: string): string {
  const { fragAPattern, fragBPattern, repeatedVowelPattern, maxLength } = rules;

  const splitNameA = nameA.split(/ /g);
  const splitNameB = nameB.split(/ /g);

  const fragAMatch = fragAPattern.exec(nameA);
  const fragBMatch = fragBPattern.exec(nameB);

  let fragA = splitNameA.at(-1)!;
  let fragB: string;

  if (splitNameA.length === 1) {
    fragA = fragAMatch ? fragAMatch[1] : nameA;
  }

  if (splitNameB.length === 1) {
    if (fragBMatch) {
      const lastCharA = fragA.slice(fragA.length - 1);
      const prevCharB = fragBMatch[1].slice(fragBMatch.length - 1);
      fragB = (/[-']/.test(prevCharB) ? prevCharB : "") + fragBMatch[2] || prevCharB;
      if (lastCharA === fragB[0]) {
        if (repeatedVowelPattern.test(lastCharA)) {
          fragB = fragB.slice(1);
        } else {
          const newCharMatch = new RegExp(`[^${lastCharA}]`).exec(fragB);
          if (newCharMatch?.index !== undefined && newCharMatch.index > 0) {
            fragB = fragB.slice(newCharMatch.index);
          }
        }
      }
    } else {
      fragB = nameB;
    }
  } else {
    fragB = splitNameB.at(-1)!;
  }

  if (splitNameA.length > 1) {
    fragA = `${splitNameA.slice(0, splitNameA.length - 1).join(" ")} ${fragA}`;
  }

  fragB = `${fragB.slice(0, 1).toLowerCase()}${fragB.slice(1)}`;

  // Prevents some unfortunate fusion names from Rapidash + X
  if (fragA === "Rapi") {
    fragA = "Rapid";
    if (fragB === "ng") {
      fragB = nameB.slice(nameB.length - 3);
    }
  }

  [fragA, fragB] = fitFusionFragments(fragA, fragB, maxLength);

  return fragA + fragB;
}

/**
 * Fuse the names of two species.
 * @param speciesAName - The name of the first species
 * @param speciesBName - The name of the second species
 * @param language - The language of the names; defaults to the current game language
 * @returns The fused name
 */
export function getFusedSpeciesName(
  speciesAName: string,
  speciesBName: string,
  language: string = i18next.resolvedLanguage ?? "en",
): string {
  const rules = getFusionRules(language);

  const [speciesAPrefixMatch, speciesBPrefixMatch] = [speciesAName, speciesBName].map(n => /^(?:[^ ]+) /.exec(n));
  const [speciesAPrefix, speciesBPrefix] = [speciesAPrefixMatch, speciesBPrefixMatch].map(m => (m ? m[0] : ""));

  if (speciesAPrefix) {
    speciesAName = speciesAName.slice(speciesAPrefix.length);
  }
  if (speciesBPrefix) {
    speciesBName = speciesBName.slice(speciesBPrefix.length);
  }

  const [speciesASuffixMatch, speciesBSuffixMatch] = [speciesAName, speciesBName].map(n => / (?:[^ ]+)$/.exec(n));
  const [speciesASuffix, speciesBSuffix] = [speciesASuffixMatch, speciesBSuffixMatch].map(m => (m ? m[0] : ""));

  if (speciesASuffix) {
    speciesAName = speciesAName.slice(0, -speciesASuffix.length);
  }
  if (speciesBSuffix) {
    speciesBName = speciesBName.slice(0, -speciesBSuffix.length);
  }

  const fusedName =
    rules.kind === "syllabic"
      ? fuseSyllabicNames(rules, speciesAName, speciesBName)
      : fuseAlphabeticNames(rules, speciesAName, speciesBName);

  return `${speciesAPrefix || speciesBPrefix}${fusedName}${speciesBSuffix || speciesASuffix}`;
}
