import { globalScene } from "#app/global-scene";
import { RarityTier } from "#enums/rarity-tier";
import { TrainerItemId } from "#enums/trainer-item-id";
import type { TrainerItemManager } from "#items/trainer-item-manager";
import type { TrainerItemPool, TrainerItemPoolEntry, TrainerItemTieredPool } from "#types/trainer-item-data-types";
import { weightedPick } from "#utils/random";
import type { NonEmptyTuple } from "type-fest";

const enemyBuffTokenPool: TrainerItemTieredPool = {
  [RarityTier.COMMON]: [
    { entry: TrainerItemId.ENEMY_DAMAGE_BOOSTER, weight: 9 },
    { entry: TrainerItemId.ENEMY_DAMAGE_REDUCTION, weight: 9 },
    { entry: TrainerItemId.ENEMY_ATTACK_POISON_CHANCE, weight: 3 },
    { entry: TrainerItemId.ENEMY_ATTACK_PARALYZE_CHANCE, weight: 3 },
    { entry: TrainerItemId.ENEMY_ATTACK_BURN_CHANCE, weight: 3 },
    { entry: TrainerItemId.ENEMY_STATUS_EFFECT_HEAL_CHANCE, weight: 9 },
    { entry: TrainerItemId.ENEMY_ENDURE_CHANCE, weight: 4 },
    { entry: TrainerItemId.ENEMY_FUSED_CHANCE, weight: 1 },
  ],
  [RarityTier.GREAT]: [
    { entry: TrainerItemId.ENEMY_DAMAGE_BOOSTER, weight: 5 },
    { entry: TrainerItemId.ENEMY_DAMAGE_REDUCTION, weight: 5 },
    { entry: TrainerItemId.ENEMY_STATUS_EFFECT_HEAL_CHANCE, weight: 5 },
    { entry: TrainerItemId.ENEMY_ENDURE_CHANCE, weight: 5 },
    { entry: TrainerItemId.ENEMY_FUSED_CHANCE, weight: 1 },
  ],
  [RarityTier.ULTRA]: [
    { entry: TrainerItemId.ENEMY_DAMAGE_BOOSTER, weight: 10 },
    { entry: TrainerItemId.ENEMY_DAMAGE_REDUCTION, weight: 10 },
    { entry: TrainerItemId.ENEMY_HEAL, weight: 10 },
    { entry: TrainerItemId.ENEMY_STATUS_EFFECT_HEAL_CHANCE, weight: 10 },
    { entry: TrainerItemId.ENEMY_ENDURE_CHANCE, weight: 10 },
    { entry: TrainerItemId.ENEMY_FUSED_CHANCE, weight: 5 },
  ],
  // nothing in rogue/master tier
};

/**
 * Pick a random trainer item from a pool, according to the weights of its entries.
 * Entries that cannot take at least `requiredSpace` more stacks are never picked.
 * @param pool - The {@linkcode TrainerItemPool} to pick from
 * @param manager - The {@linkcode TrainerItemManager} that the item would be added to
 * @param requiredSpace - (Default `1`) The number of stacks that an item must have room for to be picked
 * @returns The picked item
 */
export function getNewTrainerItemFromPool(
  pool: TrainerItemPool,
  manager: TrainerItemManager,
  requiredSpace = 1,
): TrainerItemId | null {
  const weights = getPoolWeights(pool, manager, requiredSpace);

  const poolMap = new Map<TrainerItemPoolEntry, number>();
  for (const [index, entry] of pool.entries()) {
    poolMap.set(entry, weights[index]);
  }
  const pickedPoolEntry = weightedPick(poolMap);
  return pickedPoolEntry.entry;
}

/** Get the weights of a pool's entries, with entries lacking room for `requiredSpace` stacks given a weight of 0. */
function getPoolWeights(
  pool: TrainerItemPool,
  manager: TrainerItemManager,
  requiredSpace: number,
): NonEmptyTuple<number> {
  return pool.map(({ entry, weight }) => (manager.hasRoomFor(entry, requiredSpace) ? weight : 0));
}

export function assignEnemyBuffTokenForWave(tier: RarityTier, tieredPool: TrainerItemTieredPool = enemyBuffTokenPool) {
  let tierStackCount: number;
  switch (tier) {
    case RarityTier.ULTRA:
      tierStackCount = 5;
      break;
    case RarityTier.GREAT:
      tierStackCount = 3;
      break;
    default:
      tierStackCount = 1;
      break;
  }

  const pool = tieredPool[tier];
  if (!pool) {
    return;
  }

  const manager = globalScene.enemyTrainerItems;

  // Prefer a token that has room for the whole stack, otherwise settle for one that has room for at least one more
  const requiredSpace = [tierStackCount, 1].find(space =>
    pool.some(({ entry, weight }) => weight > 0 && manager.hasRoomFor(entry, space)),
  );
  if (requiredSpace == null) {
    return;
  }

  const candidate = getNewTrainerItemFromPool(pool, manager, requiredSpace);
  if (candidate == null) {
    return;
  }

  manager.add(candidate, tierStackCount);
}
