export enum RarityTier {
  COMMON,
  GREAT,
  ULTRA,
  ROGUE,
  MASTER,
  LUXURY,
}

/** Valid rarity tiers for reward pools. */
export type PoolRarityTier = Exclude<RarityTier, RarityTier.LUXURY>;
