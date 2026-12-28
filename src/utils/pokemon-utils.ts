import { MAX_TERAS_PER_ARENA } from "#app/constants";
import { globalScene } from "#app/global-scene";
import { speciesDataRegistry } from "#app/global-species-data-registry";
import { POKERUS_STARTER_COUNT } from "#balance/starters";
import { starterColors } from "#data/data-lists";
import { BattlerIndex } from "#enums/battler-index";
import { MAX_REGULAR_POKEMON_TYPE, MIN_REGULAR_POKEMON_TYPE, type RegularPokemonType } from "#enums/pokemon-type";
import { SpeciesId } from "#enums/species-id";
import type { EnemyPokemon, PlayerPokemon, Pokemon } from "#field/pokemon";
import type { StarterSpeciesId } from "#types/starter-species-id";
import { randSeedIntRange, randSeedItem } from "#utils/common";
import i18next from "i18next";

/**
 * Converts the internal id of the Pokemon into its national dex number
 * @param speciesId - The {@linkcode SpeciesId} to get the dex number of
 * @returns The national dex number matching the `SpeciesId`
 */
export function getDexNumber(speciesId: SpeciesId): number {
  return speciesId % 2000;
}

/**
 * Method to get the daily list of starters with Pokerus.
 * @returns A list of starters with Pokerus
 */
export function getPokerusStarters(): StarterSpeciesId[] {
  const pokerusStarters: StarterSpeciesId[] = [];
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  globalScene.executeWithSeedOffset(
    () => {
      while (pokerusStarters.length < POKERUS_STARTER_COUNT) {
        const randomSpeciesId = randSeedItem(speciesDataRegistry.getAllStarters());
        if (!pokerusStarters.includes(randomSpeciesId)) {
          pokerusStarters.push(randomSpeciesId);
        }
      }
    },
    0,
    date.getTime().toString(),
  );
  return pokerusStarters;
}

const CYRILLIC_REGEX = /\p{Script=Cyrillic}/u;
const KANA_REGEX = /[\p{Script=Hiragana}\p{Script=Katakana}]/u;
const HANGUL_REGEX = /\p{Script=Hangul}/u;
const HAN_REGEX = /\p{Script=Han}/u;
const THAI_REGEX = /\p{Script=Thai}/u;
const DEVANAGARI_REGEX = /\p{Script=Devanagari}/u;
/** Kana that cannot start a name fragment, as they extend or modify the preceding kana. */
const KANA_CONTINUATIONS = "ーャュョァィゥェォッぁぃぅぇぉゃゅょっゝヽヾ";
/** Maximum length of a fused Japanese, Chinese or Korean name, excluding any prefix or suffix. */
const MAX_CJK_FUSION_LENGTH = 6;
/** Maximum length of a fused Thai name, excluding any prefix or suffix. */
const MAX_THAI_FUSION_LENGTH = 17;
/** Maximum length of a fused Hindi name, excluding any prefix or suffix. */
const MAX_DEVANAGARI_FUSION_LENGTH = 14;
/** Maximum length of a fused Latin or Cyrillic name, excluding any prefix or suffix. */
const MAX_ALPHABETIC_FUSION_LENGTH = 12;
const DEVANAGARI_VIRAMA = "\u094D";
const THAI_THANTHAKHAT = "\u0E4C";
const THAI_LEADING_VOWELS = "เแโใไ";
/** Thai letters that usually act as a vowel when following an initial consonant. */
const THAI_VOWEL_LETTERS = "อวย";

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

/**
 * Split a name into the units used for fusion: kana, characters or syllables, depending on the script.
 * @param name - The name to split
 * @returns The list of units
 */
function splitSyllabicUnits(name: string): string[] {
  if (THAI_REGEX.test(name)) {
    return splitThaiUnits(name);
  }
  if (DEVANAGARI_REGEX.test(name)) {
    return splitDevanagariUnits(name);
  }
  return Array.from(name);
}

/**
 * Get the ideal maximum length of a fused name written in a script handled by {@linkcode fuseSyllabicNames}.
 * @param name - The first name to fuse
 * @returns The maximum length
 */
function getMaxSyllabicFusionLength(name: string): number {
  if (THAI_REGEX.test(name)) {
    return MAX_THAI_FUSION_LENGTH;
  }
  return DEVANAGARI_REGEX.test(name) ? MAX_DEVANAGARI_FUSION_LENGTH : MAX_CJK_FUSION_LENGTH;
}

/**
 * Fuse two names written in a script without vowel-based syllable detection
 * (Japanese, Chinese, Korean, Thai or Hindi).
 * The first half of `nameA` is glued to the second half of `nameB`.
 * @param nameA - The first name, without any space-separated prefix or suffix
 * @param nameB - The second name, without any space-separated prefix or suffix
 * @returns The fused name, or `undefined` if the names are not written in one of those scripts
 */
function fuseSyllabicNames(nameA: string, nameB: string): string | undefined {
  const isKana = KANA_REGEX.test(nameA) || KANA_REGEX.test(nameB);
  // Kana, Thai and Devanagari names are longer, so the second name contributes fewer units
  const isLongUnits = isKana || THAI_REGEX.test(nameA) || DEVANAGARI_REGEX.test(nameA);
  if (!(isLongUnits || HANGUL_REGEX.test(nameA) || HAN_REGEX.test(nameA))) {
    return;
  }

  const unitsA = splitSyllabicUnits(nameA);
  const unitsB = splitSyllabicUnits(nameB);

  let endA = Math.ceil(unitsA.length / 2);
  let startB =
    unitsB.length - (isLongUnits ? Math.max(1, Math.floor(unitsB.length / 2)) : Math.ceil(unitsB.length / 2));

  if (isKana) {
    while (endA < unitsA.length && KANA_CONTINUATIONS.includes(unitsA[endA])) {
      endA++;
    }
    while (startB > 0 && KANA_CONTINUATIONS.includes(unitsB[startB])) {
      startB--;
    }
  }

  const maxLength = getMaxSyllabicFusionLength(nameA);
  const lengthA = () => unitsA.slice(0, endA).join("").length;
  const lengthB = () => unitsB.slice(startB).join("").length;

  // Shrink the longer fragment until the name fits, keeping kana together with their continuations
  while (lengthA() + lengthB() > maxLength && (endA > 1 || startB < unitsB.length - 1)) {
    if (endA > 1 && (lengthA() > lengthB() || startB >= unitsB.length - 1)) {
      endA--;
      while (isKana && endA > 1 && KANA_CONTINUATIONS.includes(unitsA[endA])) {
        endA--;
      }
    } else {
      startB++;
      while (isKana && startB < unitsB.length - 1 && KANA_CONTINUATIONS.includes(unitsB[startB])) {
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

interface FusionPatterns {
  /** Matches the part of the first name kept by the fusion (group 1) and the rest (group 2). */
  fragAPattern: RegExp;
  /** Matches the start of the second name that is dropped (group 1) and the part that is kept (group 2). */
  fragBPattern: RegExp;
  /** Vowels that are not repeated when the fragments are glued together. */
  repeatedVowelPattern: RegExp;
}

const DEFAULT_FUSION_PATTERNS: FusionPatterns = {
  fragAPattern: /([a-z]{2}.*?[aeiou(?:y$)\-']+)(.*?)$/i,
  fragBPattern: /([a-z]{2}.*?[aeiou(?:y$)\-'])(.*?)$/i,
  repeatedVowelPattern: /[aiu]/,
};

const CYRILLIC_LETTERS = "а-яёіїєґ";
const CYRILLIC_VOWELS = "аеёиоуыэюяіїє";
const CYRILLIC_FUSION_PATTERNS: FusionPatterns = {
  fragAPattern: new RegExp(`([${CYRILLIC_LETTERS}]{2}.*?[${CYRILLIC_VOWELS}\\-']+)(.*?)$`, "iu"),
  fragBPattern: new RegExp(`([${CYRILLIC_LETTERS}]{2}.*?[${CYRILLIC_VOWELS}\\-'])(.*?)$`, "iu"),
  repeatedVowelPattern: new RegExp(`[${CYRILLIC_VOWELS}]`, "u"),
};

const FRENCH_LETTERS = "a-zàâæçéèêëîïôœùûüÿ";
const FRENCH_VOWELS = "aeiouyàâæéèêëîïôœùûüÿ";
const FRENCH_FRAGMENT = `([${FRENCH_LETTERS}]{2}.*?[${FRENCH_VOWELS}\\-']+(?:[nm](?![${FRENCH_VOWELS}]))?)(.*?)$`;
/**
 * French names have accented vowels, vowel groups that sound like a single vowel (`ou`, `oi`, `eau`...)
 * and nasal vowels, where the `n` or `m` after a vowel is not a consonant of its own (`bon`, `lampe`).
 */
const FRENCH_FUSION_PATTERNS: FusionPatterns = {
  fragAPattern: new RegExp(FRENCH_FRAGMENT, "iu"),
  fragBPattern: new RegExp(FRENCH_FRAGMENT, "iu"),
  repeatedVowelPattern: /[aiuàâîïùûüéèêëô]/u,
};

const GERMAN_LETTERS = "a-zäöüß";
const GERMAN_VOWELS = "aeiouyäöü";
const GERMAN_FRAGMENT = `([${GERMAN_LETTERS}]{2}.*?[${GERMAN_VOWELS}\\-']+)(.*?)$`;
/** German names have umlauts and diphthongs (`ei`, `eu`, `au`, `ie`...) that must not be split. */
const GERMAN_FUSION_PATTERNS: FusionPatterns = {
  fragAPattern: new RegExp(GERMAN_FRAGMENT, "iu"),
  fragBPattern: new RegExp(GERMAN_FRAGMENT, "iu"),
  repeatedVowelPattern: /[aiuäöü]/u,
};

/**
 * Get the patterns used to find where to cut two names, depending on their script and language.
 * @param name - The first name to fuse
 * @param language - The language of the names, e.g. `"fr"`
 * @returns The {@linkcode FusionPatterns} to use
 */
function getFusionPatterns(name: string, language: string): FusionPatterns {
  if (CYRILLIC_REGEX.test(name)) {
    return CYRILLIC_FUSION_PATTERNS;
  }
  switch (language.slice(0, 2)) {
    case "fr":
      return FRENCH_FUSION_PATTERNS;
    case "de":
      return GERMAN_FUSION_PATTERNS;
    default:
      return DEFAULT_FUSION_PATTERNS;
  }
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
  const { fragAPattern, fragBPattern, repeatedVowelPattern } = getFusionPatterns(speciesAName, language);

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

  const syllabicFusion = fuseSyllabicNames(speciesAName, speciesBName);
  if (syllabicFusion !== undefined) {
    return `${speciesAPrefix || speciesBPrefix}${syllabicFusion}${speciesBSuffix || speciesASuffix}`;
  }

  const splitNameA = speciesAName.split(/ /g);
  const splitNameB = speciesBName.split(/ /g);

  const fragAMatch = fragAPattern.exec(speciesAName);
  const fragBMatch = fragBPattern.exec(speciesBName);

  let fragA: string;
  let fragB: string;

  fragA = splitNameA.length === 1 ? (fragAMatch ? fragAMatch[1] : speciesAName) : splitNameA.at(-1)!;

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
      fragB = speciesBName;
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
      fragB = speciesBName.slice(speciesBName.length - 3);
    }
  }

  [fragA, fragB] = fitFusionFragments(fragA, fragB, MAX_ALPHABETIC_FUSION_LENGTH);

  return `${speciesAPrefix || speciesBPrefix}${fragA}${fragB}${speciesBSuffix || speciesASuffix}`;
}

/**
 * Return whether two battler indices are considered allies.
 * To instead check with {@linkcode Pokemon} objects, use {@linkcode Pokemon.isOpponent}.
 * @param a - First battler index
 * @param b - Second battler index
 * @returns Whether the two battler indices are allies. Always `false` if either index is `ATTACKER`.
 */
export function areAllies(a: BattlerIndex, b: BattlerIndex): boolean {
  if (a === BattlerIndex.ATTACKER || b === BattlerIndex.ATTACKER) {
    return false;
  }
  return (
    (a === BattlerIndex.PLAYER || a === BattlerIndex.PLAYER_2)
    === (b === BattlerIndex.PLAYER || b === BattlerIndex.PLAYER_2)
  );
}

/**
 * Determine whether an enemy Pokémon will Terastallize the user
 *
 * Does not check if the Pokémon is allowed to Terastallize (e.g., if it's a mega)
 * @param pokemon - The Pokémon to check
 * @returns Whether the Pokémon will Terastallize
 *
 * @remarks
 * Should really only be called with an enemy Pokémon, but will technically work with any Pokémon.
 *
 * @privateRemarks
 * Assumes that Pokémon without a trainer will never tera, so this must be changed if
 * a wild Pokémon is allowed to tera, e.g. for a Mystery Encounter.
 */
export function willTerastallize(pokemon: Pokemon): boolean {
  // cast is safe, as if it is just a Pokémon, initialTeamIndex will be undefined triggering the null check
  const initialTeamIndex = (pokemon as EnemyPokemon).initialTeamIndex;
  return (
    initialTeamIndex != null
    && pokemon.hasTrainer()
    && (globalScene.currentBattle?.trainer?.config.trainerAI.instantTeras.includes(initialTeamIndex) ?? false)
  );
}

/**
 * Determine whether the Pokémon's species is tera capable, and that the player has acquired the tera orb.
 * @param pokemon - The Pokémon to check
 * @returns Whether
 */
export function canSpeciesTera(pokemon: Pokemon): boolean {
  const hasTeraMod = globalScene.findModifier(modifier => modifier.is("TerastallizeAccessModifier")) != null;
  const isBlockedForm = pokemon.isMega() || pokemon.isMax() || pokemon.hasSpecies(SpeciesId.NECROZMA, "ultra");
  return hasTeraMod && !isBlockedForm;
}

/**
 * Same as {@linkcode canSpeciesTera}, but also checks that the player has not already used their tera in the arena.
 *
 * @remarks
 * ⚠️ This does not account for tera commands that may be pending, so this should not be used during command selection!
 * @param pokemon - The Pokémon to check
 * @returns Whether the Pokémon can Terastallize
 */
export function canTerastallize(pokemon: PlayerPokemon): boolean {
  const hasAvailableTeras = globalScene.arena.playerTerasUsed < MAX_TERAS_PER_ARENA;
  return hasAvailableTeras && canSpeciesTera(pokemon);
}

export function decodeNickname(nickname: string, pokemonName: string): string {
  try {
    return decodeURIComponent(escape(atob(nickname))); // TODO: this seems jank, and `escape` is deprecated
  } catch (err) {
    console.error(`Failed to decode nickname for ${pokemonName}!\n`, err);
    return pokemonName;
  }
}

/** @returns A random {@linkcode RegularPokemonType} */
export function getRandomRegularPokemonType(): RegularPokemonType {
  return randSeedIntRange(MIN_REGULAR_POKEMON_TYPE, MAX_REGULAR_POKEMON_TYPE) as RegularPokemonType;
}

/**
 * Get the starter color for a given speciesId.
 * @remarks
 * Falls back to white if no color is found for the speciesId.
 * @param speciesId - The {@linkcode SpeciesId} of the Pokémon to get the starter color for
 * @returns A tuple of the starter color
 */
export function getStarterColors(speciesId: SpeciesId): [string, string] {
  if (!starterColors[speciesId]) {
    console.warn(`Missing starter colors for "${SpeciesId[speciesId]}".`);
    // Default to white if no colors are found
    starterColors[speciesId] = ["#FFFFFF", "#FFFFFF"];
  }
  return starterColors[speciesId];
}
