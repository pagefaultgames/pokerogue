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

export function getFusedSpeciesName(speciesAName: string, speciesBName: string): string {
  const fragAPattern = /([a-z]{2}.*?[aeiou(?:y$)\-']+)(.*?)$/i;
  const fragBPattern = /([a-z]{2}.*?[aeiou(?:y$)\-'])(.*?)$/i;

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
        if (/[aiu]/.test(lastCharA)) {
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

/**
 * For a given caught species and form index/key, return the form that should be unlocked
 * in a target species.
 * @remarks
 * Does not handle a number of edge cases, e.g. G-Max Alcremie, which is not relevant since it
 * currently cannot be caught.
 * @param caughtSpeciesId - The {@linkcode SpeciesId} of the Pokémon to get the starter color for
 * @param unlockSpeciesId - The {@linkcode SpeciesId} of the Pokémon to get the starter color for
 * @param formIndex - The {@linkcode SpeciesId} of the Pokémon to get the starter color for
 * @param formKey - The {@linkcode SpeciesId} of the Pokémon to get the starter color for
 * @returns A tuple of the starter color
 */
export function getFormToUnlock(caughtSpeciesId: SpeciesId, unlockSpeciesId: SpeciesId, formIndex: number): number {
  if (formIndex === 0) {
    return 0;
  }
  // In case a Pikachu with formIndex > 0 was unlocked, base form Pichu is also unlocked
  if (caughtSpeciesId === SpeciesId.LYCANROC && unlockSpeciesId === SpeciesId.ROCKRUFF) {
    if (formIndex === 2) {
      return 1;
    }
    return 0;
  }
  // In case a Pikachu with formIndex > 0 was unlocked, base form Pichu is also unlocked
  // TODO: change when splitting off Cosplay Pikachu
  if (caughtSpeciesId === SpeciesId.PIKACHU && unlockSpeciesId === SpeciesId.PICHU) {
    return 0;
  }
  if (caughtSpeciesId === SpeciesId.URSHIFU) {
    if (formIndex === 2) {
      return 0;
    }
    if (formIndex === 3) {
      return 1;
    }
  } else if (caughtSpeciesId === SpeciesId.ZYGARDE) {
    if (formIndex === 4) {
      return 2;
    }
    if (formIndex === 5) {
      return 3;
    }
  } else {
    const formKey = speciesDataRegistry.getFormKey(caughtSpeciesId, formIndex);
    const allFormChanges = speciesDataRegistry.getFormChanges(unlockSpeciesId);
    const toCurrentFormChanges = allFormChanges.filter(f => f.formKey === formKey);
    if (toCurrentFormChanges.length > 0) {
      // Needs to do this or Castform can unlock the wrong form, etc.
      // TODO: with form refactor, every form should have a base form explicitly associated to it.
      return 0;
    }
  }
  // Is this default okay?
  return -1;
}
