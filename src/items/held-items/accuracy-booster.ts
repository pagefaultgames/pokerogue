import { HeldItemEffect } from "#enums/held-item-effect";
import { HeldItemAttr } from "#items/held-item-attr";
import type { AccuracyBoostParams } from "#types/held-item-parameter";

/**
 * Attribute used for items that boost move accuracy by a flat amount.
 * @sealed
 */
export class AccuracyBoosterHeldItemAttr extends HeldItemAttr<typeof HeldItemEffect.ACCURACY_BOOSTER> {
  public override readonly effect = HeldItemEffect.ACCURACY_BOOSTER;
  private readonly accuracyBoost: number;

  constructor(accuracyBoost: number) {
    super();
    this.accuracyBoost = accuracyBoost;
  }

  public override apply({ pokemon, moveAccuracy }: AccuracyBoostParams): void {
    const stackCount = pokemon.heldItemManager.getStackCount(this.type);
    moveAccuracy.value += this.accuracyBoost * 100 * stackCount;
  }
}
