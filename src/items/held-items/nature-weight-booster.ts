import { HeldItemEffect } from "#enums/held-item-effect";
import { HeldItemAttr } from "#items/held-item-attr";
import type { NatureWeightBoostParams } from "#types/held-item-parameter";

export class NatureWeightBoosterHeldItemAttr extends HeldItemAttr<typeof HeldItemEffect.NATURE_WEIGHT_BOOSTER> {
  public override readonly effect = HeldItemEffect.NATURE_WEIGHT_BOOSTER;

  /** The decimal boost to the nature weight multiplier per stack. */
  private readonly boost: number;

  constructor(boost: number) {
    super();
    this.boost = boost;
  }

  public override shouldApply({ multiplier }: NatureWeightBoostParams): boolean {
    return multiplier.value !== 1;
  }

  public override apply({ pokemon, multiplier }: NatureWeightBoostParams): void {
    const stackCount = pokemon.heldItemManager.getStackCount(this.type);
    multiplier.value += this.boost * stackCount * Math.sign(multiplier.value - 1);
  }
}
