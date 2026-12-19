import type { PoolRarityTier } from "#enums/reward-tier";
import type { POOL_RARITY_TIERS } from "#items/rarity-tier-utils";
import { describe, expectTypeOf, it } from "vitest";

describe("POOL_RARITY_TIERS", () => {
  it("should list every PoolRarityTier", () => {
    expectTypeOf<(typeof POOL_RARITY_TIERS)[number]>().toEqualTypeOf<PoolRarityTier>();
  });
});
