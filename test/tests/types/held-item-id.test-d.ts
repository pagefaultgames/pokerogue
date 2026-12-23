import type { HeldItemCategoryId, HeldItemId } from "#enums/held-item-id";
import type { RewardCategoryId, RewardId } from "#enums/reward-id";
import type { TrainerItemId } from "#enums/trainer-item-id";
import { describe, expectTypeOf, it } from "vitest";

describe("Item ID checks", () => {
  it("should keep held item, trainer item, and category IDs disjoint", () => {
    expectTypeOf<HeldItemId & HeldItemCategoryId>().toBeNever();
    expectTypeOf<HeldItemId & TrainerItemId>().toBeNever();
    expectTypeOf<TrainerItemId & HeldItemCategoryId>().toBeNever();
  });

  it("should keep reward IDs disjoint from item and category IDs", () => {
    expectTypeOf<RewardId & HeldItemId>().toBeNever();
    expectTypeOf<RewardId & TrainerItemId>().toBeNever();
    expectTypeOf<RewardId & RewardCategoryId>().toBeNever();
  });
});
