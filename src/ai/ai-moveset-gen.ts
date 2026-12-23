/*
 * SPDX-FileCopyrightText: 2025-2026 Pagefault Games
 * SPDX-FileContributor: SirzBenjie
 * SPDX-FileContributor: Xavion3
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { EVOLVE_MOVE, RELEARN_MOVE } from "#app/constants";
import { globalScene } from "#app/global-scene";
import { speciesDataRegistry } from "#app/global-species-data-registry";
import { speciesEggMoves } from "#balance/egg-moves";
import { FORBIDDEN_SINGLES_MOVES, FORBIDDEN_TM_MOVES, LEVEL_BASED_DENYLIST } from "#balance/forbidden-moves";
import {
  BASE_LEVEL_WEIGHT_OFFSET,
  BASE_WEIGHT_MULTIPLIER,
  BOSS_EXTRA_WEIGHT_MULTIPLIER,
  COMMON_TIER_TM_LEVEL_REQUIREMENT,
  COMMON_TM_MOVESET_WEIGHT,
  EGG_MOVE_LEVEL_REQUIREMENT,
  EGG_MOVE_TO_LEVEL_WEIGHT,
  EGG_MOVE_WEIGHT_MAX,
  EVO_MOVE_BP_THRESHOLD,
  EVOLUTION_MOVE_WEIGHT,
  FORCED_SIGNATURE_MOVE_CHANCE,
  GREAT_TIER_TM_LEVEL_REQUIREMENT,
  GREAT_TM_MOVESET_WEIGHT,
  getMaxEggMoveCount,
  getMaxTmCount,
  LEVEL_BASED_DENYLIST_THRESHOLD,
  MOVE_POWER_CEILING,
  PRIORITY_STAB_LEVEL_CUTOFF,
  RARE_EGG_MOVE_LEVEL_REQUIREMENT,
  RELEARN_LEVEL_REQUIREMENT,
  RELEARN_MOVE_WEIGHT,
  STAB_BLACKLIST,
  ULTRA_TIER_TM_LEVEL_REQUIREMENT,
  ULTRA_TM_MOVESET_WEIGHT,
} from "#balance/moveset-generation";
import { EXCLUDED_MOVES_FOR_WORSE_OFFENSIVE_STAT, getSpeciesDeniedOffensiveStat } from "#balance/off-stat-denylist";
import { FORCED_RIVAL_SIGNATURE_MOVES, FORCED_SIGNATURE_MOVES } from "#balance/signature-moves";
import { SUPERCEDED_MOVES } from "#balance/superceded-moves";
import { tmPoolTiers } from "#balance/tm-pool-tiers";
import { IS_TEST, isBeta, isDev } from "#constants/app-constants";
import { allMoves } from "#data/data-lists";
import { AbilityId } from "#enums/ability-id";
import { BattlerTagType } from "#enums/battler-tag-type";
import { ChallengeType } from "#enums/challenge-type";
import { ModifierTier } from "#enums/modifier-tier";
import { MoveCategory } from "#enums/move-category";
import { MoveFlags } from "#enums/move-flags";
import { MoveId } from "#enums/move-id";
import { MoveTarget } from "#enums/move-target";
import { PokemonType } from "#enums/pokemon-type";
import type { SpeciesId } from "#enums/species-id";
import { Stat } from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import { WeatherType } from "#enums/weather-type";
import type { EnemyPokemon, Pokemon } from "#field/pokemon";
import {
  type MoveCondition,
  RequireTypeCondition,
  targetSleptOrComatoseCondition,
  userSleptOrComatoseCondition,
} from "#moves/move-condition";
import { isWeatherInstantCharge } from "#moves/move-utils";
import { PokemonMove } from "#moves/pokemon-move";
import type { LevelMovesWithSource } from "#types/level-moves";
import type { Move, StatStageChangeAttr } from "#types/move-types";
import type { StarterSpeciesId } from "#types/starter-species-id";
import { applyChallenges } from "#utils/challenge-utils";
import { type NumberHolder, randSeedInt, randSeedItem } from "#utils/common";
import { deepCopy } from "#utils/data";
import { willTerastallize } from "#utils/pokemon-utils";
import { ValueHolder } from "#utils/value-holder";
import Phaser from "phaser";

/**
 * Compute and assign a weight to the level-up moves currently available to the Pokémon
 *
 * @param pokemon - The Pokémon to generate a level-based move pool for
 * @returns A map of move IDs to their computed weights
 *
 * @remarks
 * A move's weight is determined by its level, as follows:
 * 1. If the level is an {@linkcode EVOLVE_MOVE} move, weight is 60
 * 2. If it is level 1 with 80+ BP, it is considered a "move reminder" move and
 *    weight is 60
 * 3. If the Pokémon has a trainer and the move is a {@linkcode RELEARN_MOVE},
 *    weight is 60
 * 4. Otherwise, weight is the earliest level the move can be learned + 20
 */
function getAndWeightLevelMoves(pokemon: Pokemon): Map<MoveId, number> {
  const movePool = new Map<MoveId, number>();
  let allLevelMoves: LevelMovesWithSource;
  // TODO: Investigate why there needs to be error handling here
  try {
    allLevelMoves = pokemon.getLevelMoves({
      startingLevel: 1,
      includeEvolutionMoves: true,
      includePrevolutionMoves: true,
      includeRelearnerMoves: pokemon.hasTrainer(),
    });
  } catch (e) {
    console.warn("Error encountered trying to generate moveset for %s: %s", pokemon.species.name, e);
    return movePool;
  }

  const level = pokemon.level;
  const hasTrainer = pokemon.hasTrainer();

  for (const levelMove of allLevelMoves) {
    const [learnLevel, id] = levelMove;
    if (level < learnLevel) {
      break;
    }
    const move = allMoves[id];
    // Skip unimplemented moves or moves that are already in the pool
    if (move.isUnimplemented || movePool.has(id)) {
      continue;
    }

    let weight = learnLevel + BASE_LEVEL_WEIGHT_OFFSET;
    switch (learnLevel) {
      case EVOLVE_MOVE:
        weight = EVOLUTION_MOVE_WEIGHT;
        break;
      // level 1 moves with bp higher than EVO_MOVE_BP_THRESHOLD are treated as "move reminder" moves and bump their weight. Trainers use actual relearn moves.
      case 1:
        if (move.power >= EVO_MOVE_BP_THRESHOLD) {
          weight = RELEARN_MOVE_WEIGHT;
        }
        break;
      case RELEARN_MOVE:
        weight = hasTrainer && level >= RELEARN_LEVEL_REQUIREMENT ? RELEARN_MOVE_WEIGHT : 0;
        break;
    }

    movePool.set(id, weight);
  }

  return movePool;
}

/**
 * Determine which TM tiers a Pokémon can learn based on its level
 * @param level - The level of the Pokémon
 * @returns A tuple indicating whether the Pokémon can learn common, great, and ultra tier TMs
 */
function getAllowedTmTiers(level: number): [common: boolean, great: boolean, ultra: boolean] {
  return [
    level >= COMMON_TIER_TM_LEVEL_REQUIREMENT,
    level >= GREAT_TIER_TM_LEVEL_REQUIREMENT,
    level >= ULTRA_TIER_TM_LEVEL_REQUIREMENT,
  ];
}

/**
 * Get the TMs that a species can learn based on its ID and formKey
 * @param speciesId - The species ID of the Pokémon
 * @param level - The level of the Pokémon
 * @param formKey - The form key of the Pokémon
 * @param levelPool - The current level-based move pool, to avoid duplicates
 * @param tmPool - The TM move pool to add to, which will be modified in place
 * @param allowedTiers - The tiers of TMs the Pokémon is allowed to learn
 *
 * @privateRemarks
 * Split out from `getAndWeightTmMoves` to allow fusion species to add their TMs
 * without duplicating code.
 */
function getTmPoolForSpecies(
  speciesId: number,
  level: number,
  formKey: string,
  levelPool: ReadonlyMap<MoveId, number>,
  eggPool: ReadonlyMap<MoveId, number>,
  tmPool: Map<MoveId, number>,
  allowedTiers = getAllowedTmTiers(level),
): void {
  const [allowCommon, allowGreat, allowUltra] = allowedTiers;
  const species = speciesDataRegistry.getSpecies(speciesId);
  const tms = species.getTms(formKey);
  applyChallenges(ChallengeType.ENEMY_TM_COMPATIBILITY, species, tms);

  for (const tm of tms) {
    if (FORBIDDEN_TM_MOVES.has(tm) || levelPool.has(tm) || eggPool.has(tm) || tmPool.has(tm)) {
      continue;
    }
    switch (tmPoolTiers[tm]) {
      case ModifierTier.COMMON:
        allowCommon && tmPool.set(tm, COMMON_TM_MOVESET_WEIGHT);
        break;
      case ModifierTier.GREAT:
        allowGreat && tmPool.set(tm, GREAT_TM_MOVESET_WEIGHT);
        break;
      case ModifierTier.ULTRA:
        allowUltra && tmPool.set(tm, ULTRA_TM_MOVESET_WEIGHT);
        break;
    }
  }
}

/**
 * Compute and assign a weight to the TM moves currently available to the Pokémon
 * @param pokemon - The Pokémon to generate a TM-based move pool for
 * @param currentSet - The current movepool, to avoid duplicates
 * @param tmPool - The TM move pool to add to, which will be modified in place
 * @returns A map of move IDs to their computed weights
 *
 * @remarks
 * Only trainer pokemon can learn TM moves, and there are restrictions
 * as to how many and which TMs are available based on the level of the Pokémon.
 * 1. Before level 25, no TM moves are available
 * 2. Between levels 25 and 40, only COMMON tier TMs are available,
 */
function getAndWeightTmMoves(
  pokemon: Pokemon,
  currentPool: ReadonlyMap<MoveId, number>,
  eggPool: ReadonlyMap<MoveId, number>,
  tmPool: Map<MoveId, number>,
): void {
  const level = pokemon.level;
  const allowedTiers = getAllowedTmTiers(level);
  if (!allowedTiers.includes(true)) {
    return;
  }

  const form = pokemon.species.forms[pokemon.formIndex]?.formKey ?? "";
  getTmPoolForSpecies(pokemon.species.speciesId, level, form, currentPool, eggPool, tmPool, allowedTiers);
  const fusionFormKey = pokemon.getFusionFormKey();
  const fusionSpecies = pokemon.fusionSpecies?.speciesId;
  if (fusionSpecies != null && fusionFormKey != null && fusionFormKey !== "") {
    getTmPoolForSpecies(fusionSpecies, level, fusionFormKey, currentPool, eggPool, tmPool, allowedTiers);
  }
}

/**
 * Get the weight multiplier for an egg move
 * @param levelPool - Map of level up moves to their weights
 * @param level - The level of the Pokémon
 * @param forRare - Whether this is for a rare egg move
 * @param isBoss - Whether the Pokémon having the egg move generated is a boss Pokémon
 */
export function getEggMoveWeight(
  // biome-ignore-start lint/correctness/noUnusedFunctionParameters: Saved to allow this algorithm to be tweaked easily without adjusting signatures
  levelPool: ReadonlyMap<MoveId, number>,
  level: number,
  forRare: boolean,
  isBoss: boolean,
  // biome-ignore-end lint/correctness/noUnusedFunctionParameters: Endrange
): number {
  const levelUpWeightedEggMoveWeight = Math.round(Math.max(...levelPool.values()) * EGG_MOVE_TO_LEVEL_WEIGHT);
  // Rare egg moves are always weighted at 5/6 the weight of normal egg moves
  return Math.min(levelUpWeightedEggMoveWeight, EGG_MOVE_WEIGHT_MAX) * (forRare ? 5 / 6 : 1);
}

/**
 * Submethod of {@linkcode getAndWeightEggMoves} that adds egg moves for a specific species to the egg move pool
 *
 * @param rootSpeciesId - The ID of the root species for which to generate the egg move pool.
 * @param levelPool - A readonly map of move IDs to their levels, representing moves already learned by leveling up.
 * @param eggPool - A map to be populated with egg move IDs and their corresponding weights.
 * @param eggMoveWeight - The default weight to assign to regular egg moves.
 * @param excludeRare - If true, excludes rare egg moves
 * @param rareEggMoveWeight - The weight to assign to rare egg moves; default 0
 *
 * @privateRemarks
 * Split from `getAndWeightEggMoves` to allow fusion species to add their egg moves without duplicating code.
 *
 * @remarks
 * - Moves present in `levelPool` are excluded from the egg pool.
 * - If `excludeRare` is true, rare egg moves (at index 3) are skipped.
 * - Rare egg moves are assigned `rareEggMoveWeight`, while others receive `eggMoveWeight`.
 */
function getEggPoolForSpecies(
  rootSpeciesId: SpeciesId,
  levelPool: ReadonlyMap<MoveId, number>,
  eggPool: Map<MoveId, number>,
  eggMoveWeight: number,
  excludeRare: boolean,
  rareEggMoveWeight = 0,
): void {
  const eggMoves = speciesEggMoves[rootSpeciesId as Exclude<StarterSpeciesId, SpeciesId.PIKACHU>];
  if (eggMoves == null) {
    return;
  }
  for (const [idx, moveId] of eggMoves.entries()) {
    if (levelPool.has(moveId) || (idx === 3 && excludeRare)) {
      continue;
    }
    eggPool.set(moveId, Math.max(eggPool.get(moveId) ?? 0, idx === 3 ? rareEggMoveWeight : eggMoveWeight));
  }
  applyChallenges(ChallengeType.AI_MOVE_GENERATION_EGG_POOL, rootSpeciesId, eggPool);
}

/**
 * Compute and assign a weight to the egg moves currently available to the Pokémon
 * @param pokemon - The Pokémon to generate egg moves for
 * @param levelPool - The map of level-based moves to their weights
 * @param eggPool - A map of move IDs to their weights for egg moves that will be modified in place
 *
 * @remarks
 * This function checks if the Pokémon meets the requirements to learn egg moves,
 * and if allowed, calculates the weights for regular and rare egg moves using the provided pools.
 */
function getAndWeightEggMoves(
  pokemon: Pokemon,
  levelPool: ReadonlyMap<MoveId, number>,
  eggPool: Map<MoveId, number>,
): void {
  const level = pokemon.level;
  if (level < EGG_MOVE_LEVEL_REQUIREMENT || !globalScene.currentBattle?.trainer?.config.allowEggMoves) {
    return;
  }
  const isBoss = pokemon.isBoss();
  const excludeRare = isBoss || level < RARE_EGG_MOVE_LEVEL_REQUIREMENT;
  const eggMoveWeight = getEggMoveWeight(levelPool, level, false, isBoss);
  let rareEggMoveWeight: number | undefined;
  if (!excludeRare) {
    rareEggMoveWeight = getEggMoveWeight(levelPool, level, true, isBoss);
  }
  getEggPoolForSpecies(
    speciesDataRegistry.getStarter(pokemon.species.speciesId),
    levelPool,
    eggPool,
    eggMoveWeight,
    excludeRare,
    rareEggMoveWeight,
  );

  if (pokemon.fusionSpecies != null) {
    getEggPoolForSpecies(
      speciesDataRegistry.getStarter(pokemon.fusionSpecies.speciesId),
      levelPool,
      eggPool,
      eggMoveWeight,
      excludeRare,
      rareEggMoveWeight,
    );
  }
}

/**
 * Filter `pool`, removing moves that are {@link SUPERCEDED_MOVES | superceded} by other moves in the pool
 * @param pool - The move pool to filter
 * @param otherPools - Other move pools to consider as available when filtering
 */
function filterSupercededMoves(pool: Map<MoveId, number>, ...otherPools: Map<MoveId, number>[]): void {
  const currentMoves = new Set<MoveId>(pool.keys());
  const supercededMoves = deepCopy(SUPERCEDED_MOVES);
  applyChallenges(ChallengeType.AI_MOVE_GENERATION_SUPERCEDED_MAP, supercededMoves);

  for (const otherPool of otherPools) {
    for (const moveId of otherPool.keys()) {
      currentMoves.add(moveId);
    }
  }
  for (const move of pool.keys()) {
    const superceded = supercededMoves[move];
    if (superceded == null || new Set(superceded).isDisjointFrom(currentMoves)) {
      continue;
    }
    pool.delete(move);
  }
}

/**
 * Filter a move pool, removing moves that are not allowed based on specific conditions
 * @param pool - The move pool to filter
 * @param isBoss - Whether the Pokémon is a boss
 * @param hasTrainer - Whether the Pokémon has a trainer
 * @param pokemon - The Pokémon having its moveset generated
 * @param willTera - Whether the Pokémon will terastallize
 * @param ignoreSoftBlocklists - Whether to ignore movegen blocklists that are allowed as a fallback
 */
function filterMovePool(
  pool: Map<MoveId, number>,
  isBoss: boolean,
  hasTrainer: boolean,
  pokemon: Pokemon,
  willTera: boolean,
  ignoreSoftBlocklists = false,
): void {
  const isSingles = !globalScene.currentBattle?.double;
  const level = pokemon.level;
  const blockWeatherSettingMoves =
    pokemon.hasAbilityWithAttr("PostSummonWeatherChangeAbAttr")
    || pokemon.hasAbilityWithAttr("SuppressWeatherEffectAbAttr");
  const blockTerrainSettingMoves = pokemon.hasAbilityWithAttr("PostSummonTerrainChangeAbAttr");
  // Block status moves if pokemon has Gorilla Tactics
  const hasGorillaTactics = pokemon.hasAbilityWithAttr("GorillaTacticsAbAttr");
  const worseOffensiveStatDenylist = getSpeciesDeniedOffensiveStat(pokemon.species.speciesId, pokemon.formIndex);
  const typesForMoveConditions = pokemon.getTypes({
    includeTeraType: willTera,
    forMoveGen: true,
    returnOriginalTypesIfStellar: true,
  });

  for (const [moveId, weight] of pool) {
    const move = allMoves[moveId];
    // forbid doubles only moves in singles
    const noDoublesMovesInSingles = isSingles && FORBIDDEN_SINGLES_MOVES.has(moveId);
    // forbid level based denylist moves
    const applyLevelBasedDenyList = level >= LEVEL_BASED_DENYLIST_THRESHOLD && LEVEL_BASED_DENYLIST.has(moveId);
    // forbid moves that use the worse offensive stat
    const excludeWorseOffensiveStatMoves =
      move.category !== MoveCategory.STATUS
      && !EXCLUDED_MOVES_FOR_WORSE_OFFENSIVE_STAT.has(moveId)
      && worseOffensiveStatDenylist != null
      && doesMoveMatchOffensiveCategory(move, worseOffensiveStatDenylist);
    const isSoftBlocked =
      !ignoreSoftBlocklists && (noDoublesMovesInSingles || applyLevelBasedDenyList || excludeWorseOffensiveStatMoves);
    if (
      weight <= 0
      || move.isUnimplemented // Forbid unimplemented moves
      || move.hasAttr("SacrificialAttrOnHit") // No one gets Memento or Final Gambit
      || (isBoss && (move.hasAttr("SacrificialAttr") || move.hasAttr("HpSplitAttr"))) // Bosses never get self ko moves or Pain Split
      || (hasTrainer && move.hasAttr("OneHitKOAttr")) // trainers never get OHKO moves
      || ((isBoss || hasTrainer) // Following conditions do not apply to normal wild pokemon
        && (isSoftBlocked
          || (move.hasAttr("WeatherChangeAttr") && blockWeatherSettingMoves) // Forbid weather setting moves if the pokemon has a weather summoning or suppressing ability
          || (move.hasAttr("TerrainChangeAttr") && blockTerrainSettingMoves) // Forbid terrain setting moves if the pokemon has a terrain summoning ability
          || (hasGorillaTactics && move.category === MoveCategory.STATUS) // Forbid status moves if pokemon has Gorilla Tactics
          || move.hasCondition(
            // Forbid moves that have a type requirement that the pokemon does not have
            (condition: MoveCondition) =>
              condition instanceof RequireTypeCondition && !typesForMoveConditions.includes(condition.requiredType),
          )))
    ) {
      pool.delete(moveId);
    }
  }
}

/**
 * Perform Trainer-specific adjustments to move weights in a move pool
 * @param pool - The move pool to adjust
 */
function adjustWeightsForTrainer(pool: Map<MoveId, number>): void {
  for (const [moveId, weight] of pool.entries()) {
    const move = allMoves[moveId];
    let adjustedWeight = weight;
    // Half the weight of self KO moves on trainers
    adjustedWeight *= move.hasAttr("SacrificialAttr") ? 0.5 : 1;

    // Trainers get a weight bump to stat buffing moves
    adjustedWeight *= move.getAttrs("StatStageChangeAttr").some(a => a.stages > 1 && a.selfTarget) ? 1.25 : 1;

    // Trainers get a weight decrease to multiturn moves
    adjustedWeight *= move.isChargingMove() || move.hasAttr("RechargeAttr") ? 0.7 : 1;
    if (adjustedWeight !== weight) {
      pool.set(moveId, adjustedWeight);
    }
  }
}

/**
 * Adjust weights of damaging moves in a move pool based on their power and category
 *
 * @param pool - The move pool to adjust
 * @param pokemon - The Pokémon for which the moveset is being generated
 * @param willTera - Whether the Pokémon is expected to Tera (i.e., has instant Tera on a Trainer Pokémon); default `false`
 * @remarks
 * Caps max power at 90 to avoid something like hyper beam ruining the stats.
 * pokemon is a pretty soft weighting factor, although it is scaled with the weight multiplier.
 */
function adjustDamageMoveWeights(pool: Map<MoveId, number>, pokemon: Pokemon, willTera = false): void {
  // begin max power at 40 to avoid inflating weights too much when there are only low power moves
  let maxPower = 40;
  /** Memoized move effective power to avoid redundant calculations */
  const movePowers: Partial<Record<MoveId, number>> = {};
  for (const moveId of pool.keys()) {
    const move = allMoves[moveId];
    if (move.category === MoveCategory.STATUS) {
      continue;
    }
    const power = move.calculateEffectivePower(pokemon);
    movePowers[moveId] = power;
    maxPower = Math.max(maxPower, power);
    if (maxPower >= MOVE_POWER_CEILING) {
      maxPower = MOVE_POWER_CEILING;
      break;
    }
  }

  const atk = pokemon.getStat(Stat.ATK);
  const spAtk = pokemon.getStat(Stat.SPATK);
  const lowerStat = Math.min(atk, spAtk);
  const higherStat = Math.max(atk, spAtk);
  const worseCategory = atk > spAtk ? MoveCategory.SPECIAL : MoveCategory.PHYSICAL;
  const statRatio = lowerStat / higherStat;
  const adjustmentRatio = Math.min(Math.pow(statRatio, 3) * 2, 1);

  for (const [moveId, weight] of pool) {
    const move = allMoves[moveId];
    let adjustedWeight = weight;
    if (move.category === MoveCategory.STATUS) {
      continue;
    }
    const power = movePowers[moveId] ?? move.calculateEffectivePower(pokemon);

    // Scale weight based on their ratio to the highest power move, capping at 75% reduction
    adjustedWeight *= Phaser.Math.Clamp(power / maxPower, 0.25, 1);

    // Scale weight based the stat it uses to deal damage, based on the ratio between said stat
    // and the higher stat
    if (move.hasAttr("DefAtkAttr")) {
      const def = pokemon.getStat(Stat.DEF);
      const defRatio = def / higherStat;
      const defAdjustRatio = Math.min(Math.pow(defRatio, 3) * 1.3, 1.1);
      adjustedWeight *= defAdjustRatio;
    } else if (
      move.category === worseCategory
      && !move.hasAttr("PhotonGeyserCategoryAttr")
      && !move.hasAttr("ShellSideArmCategoryAttr")
      && !(move.hasAttr("TeraMoveCategoryAttr") && willTera)
    ) {
      // Raw multiply each move's category by the stat it uses to deal damage
      // moves that always use the higher offensive stat are left unadjusted
      adjustedWeight *= adjustmentRatio;
    }

    pool.set(moveId, adjustedWeight);
  }
}

/**
 * Calculate the total weight of all moves in a move pool
 * @param pool - The move pool to calculate the total weight for
 * @returns The total weight of all moves in the pool
 */
function calculateTotalPoolWeight(pool: Map<MoveId, number>): number {
  let totalWeight = 0;
  for (const weight of pool.values()) {
    totalWeight += weight;
  }
  return totalWeight;
}

/**
 * Filter a pool and return a new array of moves that pass the predicate
 * @param pool - The move pool to filter
 * @param predicate - The predicate function to determine if a move should be included
 * @param totalWeight - An output parameter to hold the total weight of the filtered pool. Its value is reset to 0 if provided.
 * @returns An array of move ID and weight tuples that pass the predicate
 */
function filterPool(
  pool: ReadonlyMap<MoveId, number>,
  predicate: (moveId: MoveId) => boolean,
  totalWeight?: NumberHolder,
): [id: MoveId, weight: number][] {
  let hasTotalWeight = false;
  if (totalWeight != null) {
    totalWeight.value = 0;
    hasTotalWeight = true;
  }
  const newPool: [id: MoveId, weight: number][] = [];
  for (const [moveId, weight] of pool) {
    if (predicate(moveId)) {
      newPool.push([moveId, weight]);
      if (hasTotalWeight) {
        // Bang is safe here because we set `hasTotalWeight` in the if check above
        totalWeight!.value += weight;
      }
    }
  }

  return newPool;
}

/**
 * Perform a weighted coin flip which is heads with probability {@linkcode FORCED_SIGNATURE_MOVE_CHANCE}
 * @returns Whether the coin flip was heads
 */
function doSignatureCoinFlip() {
  return randSeedInt(100) < FORCED_SIGNATURE_MOVE_CHANCE;
}

/**
 * Helper method that adds the move to the Pokémon's moveset and removes it from the provided pools.
 *
 * The parameters are the exact same as those for {@linkcode forceSignatureMove}
 */
function addToMoveset(
  move: MoveId,
  pokemon: Pokemon,
  pool: Map<MoveId, number>,
  tmPool: Map<MoveId, number>,
  eggPool: Map<MoveId, number>,
  tmCount: NumberHolder,
  eggMoveCount: NumberHolder,
): boolean {
  pool.delete(move);
  if (tmPool.has(move)) {
    tmPool.delete(move);
    tmCount.value++;
  } else if (eggPool.has(move)) {
    eggPool.delete(move);
    eggMoveCount.value++;
  }
  pokemon.moveset.push(new PokemonMove(move));
  return true;
}

/**
 * Attempt to force a signature move into the Pokémon's moveset from the provided pools
 *
 * @remarks
 * Takes care of removing the move from each pool and adjusting the TM and egg move counts as necessary.
 *
 * @param pokemon - The Pokémon for which the moveset is being generated
 * @param pool - The pool of available moves
 * @param tmPool - The TM move pool
 * @param eggMovePool - The egg move pool
 * @param tmCount - A holder for the count of moves that have been added to the moveset from TMs
 * @param eggMoveCount - A holder for the count of moves that have been added to the moveset from egg moves
 * @param forRival - Whether to consider the rival-specific signature moves
 * @returns The move that was added, or `undefined` if no move was added
 *
 * @privateRemarks
 * ⚠️ If the logic of this method changes, be sure to update the doc comment on {@linkcode FORCED_SIGNATURE_MOVES},
 * which describes how signature moves are selected.
 */
function forceSignatureMove(
  pokemon: Pokemon,
  pool: Map<MoveId, number>,
  tmPool: Map<MoveId, number>,
  eggPool: Map<MoveId, number>,
  tmCount: NumberHolder,
  eggMoveCount: NumberHolder,
  forRival: boolean,
): undefined | Move {
  const speciesId = pokemon.species.speciesId;
  let forcedSignature = forRival
    ? (FORCED_RIVAL_SIGNATURE_MOVES[speciesId] ?? FORCED_SIGNATURE_MOVES[speciesId])
    : FORCED_SIGNATURE_MOVES[speciesId];
  if (forcedSignature == null) {
    return;
  }

  if (typeof forcedSignature === "number") {
    if (!(pool.has(forcedSignature) && doSignatureCoinFlip())) {
      return;
    }
  } else {
    const availableSignatures = forcedSignature.filter(m => pool.has(m));
    if (availableSignatures.length === 0 || !doSignatureCoinFlip()) {
      return;
    }
    forcedSignature = randSeedItem(availableSignatures);
  }

  addToMoveset(forcedSignature, pokemon, pool, tmPool, eggPool, tmCount, eggMoveCount);
  return allMoves[forcedSignature];
}

/**
 * Forcibly add a STAB move to the Pokémon's moveset from the provided pools.
 *
 * @remarks
 * If no STAB move is available, add any damaging move.
 * If no damaging move is available, no move is added
 * @param pool - The master move pool
 * @param tmPool - The TM move pool
 * @param eggPool - The egg move pool
 * @param pokemon - The Pokémon for which the moveset is being generated
 * @param tmCount - A holder for the count of TM moves selected
 * @param eggMoveCount - A holder for the count of egg moves selected
 * @param willTera - Whether the Pokémon is expected to Tera (i.e., has instant Tera on a Trainer Pokémon); default `false`
 * @param forceAnyDamageIfNoStab - If true, will force any damaging move if no STAB move is available
 */
// biome-ignore lint/complexity/useMaxParams: This is a complex function that needs all these parameters
function forceStabMove(
  pool: Map<MoveId, number>,
  tmPool: Map<MoveId, number>,
  eggPool: Map<MoveId, number>,
  pokemon: Pokemon,
  tmCount: ValueHolder<number>,
  eggMoveCount: ValueHolder<number>,
  willTera = false,
  forceAnyDamageIfNoStab = false,
): void {
  const typesForStab = new Set(pokemon.getTypes({ forMoveGen: true }));
  // All Pokemon force a STAB move first

  const totalWeight = new ValueHolder(0);
  const stabMovePool = filterPool(
    pool,
    moveId => {
      const move = allMoves[moveId];
      return (
        move.category !== MoveCategory.STATUS
        && (typesForStab.has(getMoveType(move, pokemon, willTera))
          || (willTera && move.hasAttr("TeraBlastTypeAttr") && pokemon.getTeraType() !== PokemonType.STELLAR))
        && !STAB_BLACKLIST.has(moveId)
        // Priority moves are excluded from STAB forcing because they are rarely powerful enough to warrant forcing
        && (pokemon.level <= PRIORITY_STAB_LEVEL_CUTOFF || move.priority <= 0)
      );
    },
    totalWeight,
  );

  const chosenPool =
    stabMovePool.length > 0 || !forceAnyDamageIfNoStab
      ? stabMovePool
      : filterPool(pool, m => allMoves[m].category !== MoveCategory.STATUS && !STAB_BLACKLIST.has(m), totalWeight);

  if (chosenPool.length > 0) {
    let rand = randSeedInt(totalWeight.value);
    let index = 0;
    while (rand > chosenPool[index][1]) {
      rand -= chosenPool[index++][1];
    }
    const selectedId = chosenPool[index][0];
    addToMoveset(selectedId, pokemon, pool, tmPool, eggPool, tmCount, eggMoveCount);
  }
}

/**
 * Get the type that a move will be when used by a specific Pokémon
 * @param move - The move being considered
 * @param pokemon - The pokemon using the move
 * @param willTera - Whether the pokemon will terastallize
 * @returns The type of the move, considering variable type moves
 */
function getMoveType(move: MoveId | Move, pokemon: Pokemon, willTera: boolean): PokemonType {
  if (typeof move === "number") {
    move = allMoves[move];
  }

  if (move.category === MoveCategory.STATUS) {
    return move.type;
  }

  const variableMoveTypeAttr = move.getAttrs("VariableMoveTypeAttr").at(-1);
  if (variableMoveTypeAttr != null) {
    return variableMoveTypeAttr.getTypeForMovegen(pokemon, move, willTera);
  }

  return move.type;
}

/**
 * Compute the types of damaging moves in the Pokémon's moveset, accounting for variable type moves
 *
 * @privateRemarks
 * - Damage moves only; status moves are ignored
 * - Moves with `FixedDamageAttr` are ignored
 * - Types are via {@linkcode getMoveType} to account for variable type moves
 * @param pokemon - The pokemon to get move types for
 * @param willTera - Whether the pokemon is guaranteed to Tera
 * @param filter - A function for further filtering the moves to consider.
 * @returns The set of existing damaging move types in the Pokémon's moveset
 */
function getExistingDamageMoveTypes(
  pokemon: Pokemon,
  willTera: boolean,
  filter?: (move: Move) => boolean,
): Set<PokemonType> {
  const existingMoveTypes = new Set<PokemonType>();
  for (const mo of pokemon.moveset) {
    const move = mo.getMove();
    if (move.category !== MoveCategory.STATUS && !move.hasAttr("FixedDamageAttr") && (filter == null || filter(move))) {
      existingMoveTypes.add(getMoveType(move, pokemon, willTera));
    }
  }
  return existingMoveTypes;
}

function doesMoveMatchOffensiveCategory(move: Move, category: MoveCategory): boolean {
  return (
    move.category === category
    && !move.hasAttr("FixedDamageAttr") // Fixed damage moves don't benefit from offensive boosts
    && !move.hasAttr("DefAtkAttr") // Body press uses def stat
    && !move.hasAttr("PhotonGeyserCategoryAttr") // Photon Geyser uses higher stat
    && !move.hasAttr("ShellSideArmCategoryAttr") // Shell side arm uses higher stat
    && !move.hasAttr("TargetAtkUserAtkAttr") // Foul play uses the target's attack stat
  );
}

/**
 * Determine whether there is a move in the moveset that benefits from boosting
 * the specified offensive stat.
 *
 * @param moveset - The moveset to check against
 * @param attr - The sole `StatStageChangeAttr` from the move being considered; if undefined, this method returns false
 * @returns Whether no moves in the moveset would benefit from the stat stage change described by `attr`
 */
function removeSelfStatBoost(pokemon: Pokemon, attr: StatStageChangeAttr | undefined, moveId: MoveId): boolean {
  // Allow attr to be undefined to make the invocation site cleaner
  if (attr == null) {
    return false;
  }

  let category: MoveCategory;
  switch (moveId) {
    case MoveId.CURSE:
    case MoveId.BULK_UP:
    case MoveId.HONE_CLAWS:
      category = MoveCategory.PHYSICAL;
      break;
    case MoveId.CALM_MIND:
    case MoveId.TAKE_HEART:
      category = MoveCategory.SPECIAL;
      break;
    default:
      if (attr.stats.length !== 1) {
        return false;
      }
      switch (attr.stats[0]) {
        case Stat.ATK:
          category = MoveCategory.PHYSICAL;
          break;
        case Stat.SPATK:
          category = MoveCategory.SPECIAL;
          break;
        default:
          return false;
      }
  }

  // If any damging move matches the category, boost is not wasted.
  for (const pokemonMove of pokemon.moveset) {
    const move = pokemonMove.getMove();
    if (doesMoveMatchOffensiveCategory(move, category)) {
      return false;
    }
  }
  return true;
}

/**
 * @returns Whether the Pokémon has a weather summoning or suppressing ability
 * that would make weather setting moves redundant.
 * @param pokemon - The Pokémon under examination
 */
function overridesOrIgnoresWeather(pokemon: Pokemon): boolean {
  // Return true if the pokemon has a weather summoning or suppressing ability.
  return (
    pokemon.hasAbilityWithAttr("PostSummonWeatherChangeAbAttr")
    || pokemon.hasAbilityWithAttr("SuppressWeatherEffectAbAttr")
    || pokemon.hasAbilityWithAttr("PreAttackWeatherOverrideAbAttr")
  );
}

/**
 * Determine whether the Pokémon would benefit from Rain Dance based on its
 * current moveset and abilities.
 * @param pokemon - The Pokémon under examination
 * @returns Whether Rain Dance is effectively useless
 */
function shouldRemoveRainDance(pokemon: Pokemon): boolean {
  if (getExistingDamageMoveTypes(pokemon, false).has(PokemonType.WATER)) {
    return false;
  }

  const rainAbilities = [AbilityId.RAIN_DISH, AbilityId.FORECAST, AbilityId.SWIFT_SWIM, AbilityId.DRY_SKIN] as const;
  for (const rainAbility of rainAbilities) {
    if (pokemon.hasAbility(rainAbility, false, true)) {
      return false;
    }
  }

  for (const pokemonMove of pokemon.moveset) {
    const move = pokemonMove.getMove();
    if (isWeatherInstantCharge(move, WeatherType.RAIN)) {
      return false;
    }
  }

  return true;
}

/**
 * Determine whether the Pokémon would benefit from Sunny Day based on its
 * current moveset and abilities.
 * @param pokemon - The Pokémon under examination
 * @returns Whether Sunny Day is effectively useless
 */
function shouldRemoveSunnyDay(pokemon: Pokemon): boolean {
  if (getExistingDamageMoveTypes(pokemon, false).has(PokemonType.FIRE)) {
    return false;
  }

  const sunAbilities = [
    AbilityId.CHLOROPHYLL,
    AbilityId.FLOWER_GIFT,
    AbilityId.PROTOSYNTHESIS,
    AbilityId.HARVEST,
    AbilityId.FORECAST,
  ] as const;
  for (const sunAbility of sunAbilities) {
    if (pokemon.hasAbility(sunAbility, false, true)) {
      return false;
    }
  }

  // Solar power depends on having a move that is specially boosted
  const hasSolarPower = pokemon.hasAbility(AbilityId.SOLAR_POWER, false, true);
  for (const pokemonMove of pokemon.moveset) {
    const move = pokemonMove.getMove();
    if (
      move.hasAttr("WeatherBallTypeAttr")
      || move.id === MoveId.HYDRO_STEAM
      || (move.category === MoveCategory.SPECIAL && hasSolarPower)
      || isWeatherInstantCharge(move, WeatherType.SUNNY)
    ) {
      return false;
    }
  }

  return true;
}

/**
 * Determine whether the Pokémon would benefit from Snow/Hail based on its
 * current moveset and abilities.
 * @param pokemon - The Pokémon under examination
 * @returns Whether Snow/Hail is effectively useless
 */
// TODO: Extract out common functionality between this and sandstorm
function shouldRemoveSnowscapeHail(pokemon: Pokemon, willTera: boolean): boolean {
  const types = new Set(pokemon.getTypes({ includeTeraType: false }));
  if (
    types.has(PokemonType.ICE)
    && (!willTera || [PokemonType.STELLAR, PokemonType.ICE].includes(pokemon.getTeraType()))
  ) {
    return false;
  }
  for (const snowAbility of [
    AbilityId.SLUSH_RUSH,
    AbilityId.FORECAST,
    AbilityId.ICE_FACE,
    AbilityId.SNOW_CLOAK,
    AbilityId.ICE_BODY,
  ]) {
    if (pokemon.hasAbility(snowAbility, false, true)) {
      return false;
    }
  }
  for (const pokemonMove of pokemon.moveset) {
    const move = pokemonMove.getMove();
    if (move.id === MoveId.AURORA_VEIL || isWeatherInstantCharge(move, WeatherType.SNOW)) {
      return false;
    }
  }
  return true;
}

/**
 * Determine whether the Pokémon would benefit from Sandstorm based on its
 * current moveset and abilities.
 * @param pokemon - The Pokémon under examination
 * @returns Whether Sandstorm is effectively useless
 */
function shouldRemoveSandstorm(pokemon: Pokemon, willTera: boolean): boolean {
  const types = new Set(pokemon.getTypes({ includeTeraType: false }));
  if (
    types.has(PokemonType.ROCK)
    && (!willTera || [PokemonType.STELLAR, PokemonType.ROCK].includes(pokemon.getTeraType()))
  ) {
    return false;
  }
  if (
    pokemon.hasAbility(AbilityId.SAND_FORCE, false, true)
    && !getExistingDamageMoveTypes(pokemon, false).isDisjointFrom(
      new Set([PokemonType.GROUND, PokemonType.STEEL, PokemonType.ROCK]),
    )
  ) {
    return false;
  }
  for (const sandAbility of [AbilityId.SAND_RUSH, AbilityId.SAND_VEIL, AbilityId.FORECAST]) {
    if (pokemon.hasAbility(sandAbility, false, true)) {
      return false;
    }
  }
  for (const pokemonMove of pokemon.moveset) {
    const move = pokemonMove.getMove();
    if (isWeatherInstantCharge(move, WeatherType.SANDSTORM)) {
      return false;
    }
  }
  return true;
}

/**
 * Check if the Pokémon has a move that induces sleep or a drowsy state.
 * @param pokemon - The Pokémon under examination
 * @param targetSelf - (default `false`) If `true`, check for self status moves instead of forbidding them
 * @returns Whether the Pokémon has a sleep-inducing move in its moveset
 */
function hasSleepInducingMove(pokemon: Pokemon, targetSelf = false): boolean {
  for (const pokemonMove of pokemon.moveset) {
    const move = pokemonMove.getMove();
    if (
      move.is(targetSelf ? "SelfStatusMove" : "StatusMove")
      && (targetSelf || !move.is("SelfStatusMove"))
      && move.attrs.some(
        a =>
          (a.is("StatusEffectAttr") && a.effect === StatusEffect.SLEEP)
          || (a.is("AddBattlerTagAttr") && a.tagType === BattlerTagType.DROWSY),
      )
    ) {
      return true;
    }
  }
  return false;
}

/**
 * @returns Whether the Pokémon's set would allow solar beam-like moves to
 * charge instantly, via either an ability or a move in the moveset
 * @param pokemon - The Pokémon under examination
 */
function hasSunInstantCharge(pokemon: Pokemon): boolean {
  return (
    pokemon.moveset.some(m => m.moveId === MoveId.SUNNY_DAY)
    || pokemon
      .getAbilityAttrs("PostSummonWeatherChangeAbAttr")
      .some(a => [WeatherType.SUNNY, WeatherType.HARSH_SUN].includes(a.weatherType))
    || pokemon
      .getAbilityAttrs("PreAttackWeatherOverrideAbAttr")
      .some(a => [WeatherType.SUNNY, WeatherType.HARSH_SUN].includes(a.weatherType))
  );
}

/**
 * Determine whether the pokemon's set would allow it to poison a target, either
 * via a move in the moveset or an ability.
 *
 * @remarks
 * As this method is written for movegen, Dire Claw is intentionally
 * ignored as a possible source of poison due to its possibility
 * of inflicting several status ailments.
 * @param pokemon - The Pokémon under examination
 */
function canInflictPoison(pokemon: Pokemon): boolean {
  // Has a move that can inflict poison
  const noSheerForce = !pokemon.hasAbility(AbilityId.SHEER_FORCE, false, true);
  if (
    pokemon.moveset.some(m => {
      const move = m.getMove();
      return (
        // Hard coding baneful bunker; checking for battler tag is needlessly cumbersome
        move.id === MoveId.BANEFUL_BUNKER
        || (move.getAttrs("StatusEffectAttr").some(a => [StatusEffect.POISON, StatusEffect.TOXIC].includes(a.effect))
          && (noSheerForce || move.chance < 0))
      );
    })
  ) {
    return true;
  }

  // Has ability that inflicts poison on attackers
  if (
    pokemon
      .getAbilityAttrs("PostDefendApplyStatusEffectAbAttr")
      .some(a => a.effects.includes(StatusEffect.POISON) || a.effects.includes(StatusEffect.TOXIC))
  ) {
    return true;
  }

  // Has ability that inflicts poison on attack (respecting contact requirements)
  const canMakeContact =
    pokemon.moveset.some(m => m.getMove().hasFlag(MoveFlags.MAKES_CONTACT))
    && !pokemon.hasAbilityWithAttr("IgnoreContactAbAttr");
  if (
    canMakeContact
    && pokemon
      .getAbilityAttrs("PostAttackApplyStatusEffectAbAttr")
      .some(
        a =>
          a.effects.includes(StatusEffect.POISON)
          || (a.effects.includes(StatusEffect.TOXIC) && (canMakeContact || !a.contactRequired)),
      )
  ) {
    return true;
  }

  return false;
}

/**
 * Filter a Pokémon's moveset, removing moves that are only useful in combination
 * with other moves/abilities that the Pokémon does not have.
 * @param pokemon - The Pokémon to filter the moveset of
 * @param willTera - Whether the Pokémon is guaranteed to Tera
 * @returns Whether any moves were removed from the moveset
 */
function filterUselessMoves(pokemon: Pokemon, willTera: boolean): boolean {
  let numWeatherMoves = 0;
  const moveset = pokemon.moveset;
  for (let i = moveset.length - 1; i >= 0; i--) {
    const move = moveset[i].getMove();
    if (move.hasAttr("WeatherChangeAttr")) {
      numWeatherMoves++;
    }
    const moveId = move.id;
    if (
      (move.hasAttr("WeatherChangeAttr") && overridesOrIgnoresWeather(pokemon))
      || (moveId === MoveId.RAIN_DANCE && shouldRemoveRainDance(pokemon))
      || (moveId === MoveId.SUNNY_DAY && shouldRemoveSunnyDay(pokemon))
      || ((moveId === MoveId.SNOWSCAPE || moveId === MoveId.HAIL) && shouldRemoveSnowscapeHail(pokemon, willTera))
      || (moveId === MoveId.SANDSTORM && shouldRemoveSandstorm(pokemon, willTera))
      || (move.is("SelfStatusMove") // Check if this is a stat boosting move that only boosts one stat
        && move.attrs.length === 1
        && removeSelfStatBoost(pokemon, move.getAttrs("StatStageChangeAttr")[0], moveId))
      || (move.hasCondition(targetSleptOrComatoseCondition) && !hasSleepInducingMove(pokemon))
      || (move.hasCondition(userSleptOrComatoseCondition) && !hasSleepInducingMove(pokemon, true))
      || (moveId === MoveId.AURORA_VEIL // Aurora veil without hail / snowscape
        && !(
          pokemon.hasAbility(AbilityId.SNOW_WARNING, false, true)
          || moveset.some(m => [MoveId.HAIL, MoveId.SNOWSCAPE].includes(m.moveId))
        ))
      || ([MoveId.SOLAR_BEAM, MoveId.SOLAR_BLADE].includes(moveId) && !hasSunInstantCharge(pokemon))
      || (moveId === MoveId.VENOM_DRENCH && !canInflictPoison(pokemon))
    ) {
      moveset.splice(i, 1);
      return true;
    }
  }

  // After removing moves based on conditions, remove weather setting moves if there are
  // two or more in the moveset. Done after the previous loop to avoid removing
  // a weather move that meets its conditions instead of one that does not.
  if (numWeatherMoves >= 2) {
    moveset.splice(
      moveset.findIndex(m => m.getMove().hasAttr("WeatherChangeAttr")),
      1,
    );
    return true;
  }
  return false;
}

/**
 * @returns An array of all damaging moves in the Pokémon's moveset, optionally excluding moves that target the attacker
 * @param pokemon - The Pokémon in consideration
 * @param includeCounterMoves - (default `true`) Whether to include moves that target the attacker (e.g., Counter, Mirror Coat)
 */
function getDamagingMoves(pokemon: Pokemon, includeCounterMoves = true): PokemonMove[] {
  return pokemon.moveset.filter(
    mo =>
      mo.getMove().category !== MoveCategory.STATUS
      && (includeCounterMoves || mo.getMove().moveTarget !== MoveTarget.ATTACKER),
  );
}

/**
 * Adjust weights in the remaining move pool based on existing moves in the Pokémon's moveset
 *
 * @param pool - The move pool to filter
 * @param pokemon - The Pokémon for which the moveset is being generated
 *
 * @remarks
 * Submethod for step 5 of moveset generation
 */
function reWeightRemainingTrainerMovePool(pool: [id: MoveId, weight: number][], pokemon: Pokemon) {
  // Sqrt the weight of any damaging moves with overlapping types. pokemon is about a 0.05 - 0.1 multiplier.
  // Other damaging moves 2x weight if 0-1 damaging moves, 0.5x if 2, 0.125x if 3. These weights get 20x if STAB.
  // Status moves remain unchanged on weight, pokemon encourages 1-2

  // TODO: Optimize this by adding the information as moves are added to the moveset rather than recalculating every time
  const numDamageMoves = getDamagingMoves(pokemon, false).length;
  const weightDenominator = Math.max(Math.pow(4, numDamageMoves) / 8, 0.5);
  const typesForStab = new Set(pokemon.getTypes());
  const willTera = willTerastallize(pokemon);

  // Add Tera type for STAB consideration if the pokemon is going to tera
  if (willTerastallize(pokemon)) {
    typesForStab.add(pokemon.getTeraType());
  }

  const existingMoveTypes = getExistingDamageMoveTypes(pokemon, willTera);
  const existingPriorityMoveTypes = getExistingDamageMoveTypes(pokemon, willTera, m => m.priority > 0);

  for (const [idx, [moveId, weight]] of pool.entries()) {
    let ret: number;
    const move = allMoves[moveId];

    if (move.category === MoveCategory.STATUS) {
      continue;
    }

    const moveType = getMoveType(move, pokemon as EnemyPokemon, willTera);
    const isPriority = move.priority > 0;

    const typeOverlap =
      moveType !== PokemonType.UNKNOWN
      && (isPriority ? existingPriorityMoveTypes.has(moveType) : existingMoveTypes.has(moveType));

    if (typeOverlap) {
      ret = Math.sqrt(weight);
    } else {
      ret = weight / weightDenominator;
      // Do not consider priority moves for STAB
      if (typesForStab.has(moveType) && !(STAB_BLACKLIST.has(moveId) || isPriority)) {
        ret *= 20;
      }
    }

    pool[idx] = [moveId, Math.ceil(ret)];
  }
}

/**
 * Fill in the remaining slots in the Pokémon's moveset from the provided pools
 * @param pokemon - The Pokémon having its moves generated
 * @param tmPool - The TM move pool
 * @param eggMovePool - The egg move pool
 * @param tmCount - A holder for the count of moves that have been added to the moveset from TMs
 * @param eggMoveCount - A holder for the count of moves that have been added to the moveset from egg moves
 * @param baseWeights - The base weights of all moves in the master pool. This mutated as moves are removed from consideration
 */
function fillInRemainingMovesetSlots(
  pokemon: Pokemon,
  tmPool: Map<MoveId, number>,
  eggMovePool: Map<MoveId, number>,
  tmCount: NumberHolder,
  eggMoveCount: NumberHolder,
  baseWeights: Map<MoveId, number>,
): void {
  const tmCap = getMaxTmCount(pokemon.level);
  const eggCap = getMaxEggMoveCount(pokemon.level);
  while (pokemon.moveset.length < 4) {
    const damageMovesInMoveset = getDamagingMoves(pokemon, false).length;
    let damagingMovesInPool = 0;
    const nonLevelMoveCount = tmCount.value + eggMoveCount.value;

    // Filter once to get all moves passing condition
    // The filter function also deletes moves from baseWeights that do not pass the filter
    // to avoid their consideration in future iterations.
    let filteredPool = filterPool(baseWeights, (m: MoveId) => {
      const moveInPool = allMoves[m];
      const result =
        !pokemon.moveset.some(
          moveInMoveset =>
            m === moveInMoveset.moveId
            || (allMoves[m]?.hasAttr("SacrificialAttr") && moveInMoveset.getMove()?.hasAttr("SacrificialAttr")), // Only one self-KO move allowed
        )
        && (nonLevelMoveCount < tmCap || !tmPool.has(m))
        && (nonLevelMoveCount < eggCap || !eggMovePool.has(m));

      // Increment the count of damaging moves in the pool if it passes the filter
      if (result && moveInPool.category !== MoveCategory.STATUS && moveInPool.moveTarget !== MoveTarget.ATTACKER) {
        damagingMovesInPool++;
      } else if (!result) {
        // baseWeights forms the basis
        baseWeights.delete(m);
      }
      return result;
    });

    // This filter must be done after the first as it needs to ensure
    // that there is at least one damaging move in the pool before filtering out
    // status moves
    if (damagingMovesInPool > 0 && damageMovesInMoveset < 2) {
      filteredPool = filteredPool.filter(([moveId]) => {
        const m = allMoves[moveId];
        return m.category !== MoveCategory.STATUS && m.moveTarget !== MoveTarget.ATTACKER;
      });
    }

    // Ensure loop cannot run infinitely if there are no allowed moves left to
    // fill the remaining slots
    if (filteredPool.length === 0) {
      return;
    }

    if (pokemon.hasTrainer()) {
      reWeightRemainingTrainerMovePool(filteredPool, pokemon);
    }
    const totalWeight = filteredPool.reduce((v, m) => v + m[1], 0);
    let rand = randSeedInt(totalWeight);
    let index = 0;
    while (rand > filteredPool[index][1]) {
      rand -= filteredPool[index++][1];
    }
    const selectedMoveId = filteredPool[index][0];
    baseWeights.delete(selectedMoveId);
    if (tmPool.has(selectedMoveId)) {
      tmCount.value++;
      tmPool.delete(selectedMoveId);
    } else if (eggMovePool.has(selectedMoveId)) {
      eggMoveCount.value++;
      eggMovePool.delete(selectedMoveId);
    }
    pokemon.moveset.push(new PokemonMove(selectedMoveId));
  }
}

/**
 * Debugging function to log computed move weights for a Pokémon
 * @param pokemon - The Pokémon for which the move weights were computed
 * @param pool - The move pool containing move IDs and their weights
 * @param note - Short note to include in the log for context
 */
function debugMoveWeights(pokemon: Pokemon, pool: Map<MoveId, number>, note: string): void {
  if (isBeta || isDev || (IS_TEST && __INTERNAL_TEST_EXPORTS.forceLogging)) {
    const moveNameToWeightMap = new Map<string, number>();
    const sortedByValue = Array.from(pool.entries()).sort((a, b) => b[1] - a[1]);
    for (const [moveId, weight] of sortedByValue) {
      moveNameToWeightMap.set(allMoves[moveId].name, weight);
    }
    console.log("%cComputed move weights [%s] for %s", "color: blue", note, pokemon.name, moveNameToWeightMap);
  }
}

/**
 * Generate a moveset for a given Pokémon based on its level, types, stats, and whether it is wild or a trainer's Pokémon.
 * @param pokemon - The Pokémon to generate a moveset for
 * @param forceRivalSignatures - (default `false`) Whether to use {@linkcode FORCED_RIVAL_SIGNATURE_MOVES} when attempting to force a signature move.
 * @returns A reference to the Pokémon's moveset array
 */
export function generateMoveset(pokemon: Pokemon, forceRivalSignatures = false): void {
  globalScene.movesetGenInProgress = true;
  pokemon.moveset = [];
  const isBoss = pokemon.isBoss();
  // Step 1: Generate the pools from various sources: level up, egg moves, and TMs
  const learnPool = getAndWeightLevelMoves(pokemon);
  debugMoveWeights(pokemon, learnPool, "Initial Level Moves");
  const hasTrainer = pokemon.hasTrainer();
  const tmPool = new Map<MoveId, number>();
  const eggMovePool = new Map<MoveId, number>();

  if (hasTrainer || isBoss) {
    filterSupercededMoves(learnPool);
  }

  if (hasTrainer) {
    getAndWeightEggMoves(pokemon, learnPool, eggMovePool);
    if (eggMovePool.size > 0) {
      debugMoveWeights(pokemon, eggMovePool, "Initial Egg Moves");
    }
    getAndWeightTmMoves(pokemon, learnPool, eggMovePool, tmPool);
    if (tmPool.size > 0) {
      debugMoveWeights(pokemon, tmPool, "Initial Tm Moves");
      filterSupercededMoves(tmPool, learnPool, eggMovePool);
    }
  }

  // Now, combine pools into one master pool.
  // The pools are kept around so we know where the move was sourced from
  let movePool = new Map<MoveId, number>([...tmPool.entries(), ...eggMovePool.entries(), ...learnPool.entries()]);

  /** Determine whether this pokemon will instantly tera */
  const willTera = hasTrainer && willTerastallize(pokemon as EnemyPokemon);

  // Step 2: Filter out forbidden moves
  const unfilteredMovePool = new Map(movePool);
  filterMovePool(movePool, isBoss, hasTrainer, pokemon, willTera);
  if (movePool.size === 0 && unfilteredMovePool.size > 0) {
    movePool = unfilteredMovePool;
    filterMovePool(movePool, isBoss, hasTrainer, pokemon, willTera, true);
  }

  // Step 3: Adjust weights for trainers
  if (hasTrainer) {
    adjustWeightsForTrainer(movePool);
  }

  adjustDamageMoveWeights(movePool, pokemon, willTera);

  /** The higher this is, the greater the impact of weight. At `0` all moves are equal weight. */
  let weightMultiplier = BASE_WEIGHT_MULTIPLIER;
  if (isBoss) {
    weightMultiplier += BOSS_EXTRA_WEIGHT_MULTIPLIER;
  }

  const baseWeights = new Map<MoveId, number>(movePool);
  for (const [moveId, weight] of baseWeights) {
    if (weight <= 0) {
      baseWeights.delete(moveId);
      continue;
    }
    baseWeights.set(moveId, Math.ceil(Math.pow(weight, weightMultiplier) * 100));
  }

  const tmCount = new ValueHolder(0);
  const eggMoveCount = new ValueHolder(0);

  debugMoveWeights(pokemon, baseWeights, "Pre STAB Move");

  // Step 4: Attempt to force a signature move
  const forcedSignature = forceSignatureMove(
    pokemon,
    baseWeights,
    tmPool,
    eggMovePool,
    tmCount,
    eggMoveCount,
    forceRivalSignatures,
  );

  // Step 5: Force a STAB move if no signature was generated or was not a damaging STAB move
  if (
    forcedSignature === undefined
    || forcedSignature.category === MoveCategory.STATUS
    || !pokemon.isOfType(getMoveType(forcedSignature, pokemon, willTera))
  ) {
    forceStabMove(baseWeights, tmPool, eggMovePool, pokemon, tmCount, eggMoveCount, willTera);
  }

  // Note: To force a secondary stab, call `forceStabMove` a second time, and pass `false` for the last parameter
  // Should also tweak the function to skip the signature move forcing step

  // Step 5: Fill in remaining slots
  do {
    fillInRemainingMovesetSlots(pokemon, tmPool, eggMovePool, tmCount, eggMoveCount, baseWeights);
  } while (baseWeights.size > 0 && filterUselessMoves(pokemon, willTera));

  globalScene.movesetGenInProgress = false;
}

/**
 * Exports for internal testing purposes.
 * ⚠️ These *must not* be used outside of tests, as they will not be defined.
 * @internal
 */
export const __INTERNAL_TEST_EXPORTS: {
  getAndWeightLevelMoves: typeof getAndWeightLevelMoves;
  getAllowedTmTiers: typeof getAllowedTmTiers;
  getTmPoolForSpecies: typeof getTmPoolForSpecies;
  getAndWeightTmMoves: typeof getAndWeightTmMoves;
  getEggMoveWeight: typeof getEggMoveWeight;
  getEggPoolForSpecies: typeof getEggPoolForSpecies;
  getAndWeightEggMoves: typeof getAndWeightEggMoves;
  filterMovePool: typeof filterMovePool;
  adjustWeightsForTrainer: typeof adjustWeightsForTrainer;
  adjustDamageMoveWeights: typeof adjustDamageMoveWeights;
  calculateTotalPoolWeight: typeof calculateTotalPoolWeight;
  filterPool: typeof filterPool;
  forceStabMove: typeof forceStabMove;
  filterRemainingTrainerMovePool: typeof reWeightRemainingTrainerMovePool;
  fillInRemainingMovesetSlots: typeof fillInRemainingMovesetSlots;
  forceLogging?: boolean;
} = {} as any;

if (IS_TEST) {
  Object.assign(__INTERNAL_TEST_EXPORTS, {
    getAndWeightLevelMoves,
    getAllowedTmTiers,
    getTmPoolForSpecies,
    getAndWeightTmMoves,
    getEggMoveWeight,
    getEggPoolForSpecies,
    getAndWeightEggMoves,
    filterMovePool,
    adjustWeightsForTrainer,
    adjustDamageMoveWeights,
    calculateTotalPoolWeight,
    filterPool,
    forceStabMove,
    filterRemainingTrainerMovePool: reWeightRemainingTrainerMovePool,
    fillInRemainingMovesetSlots,
    forceLogging: false,
  });
}
