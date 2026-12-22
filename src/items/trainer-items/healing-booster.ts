import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { TrainerItemAttr } from "#items/trainer-item-attr";
import type { TrainerItemManager } from "#items/trainer-item-manager";
import type { NumberHolderParams } from "#types/trainer-item-parameter";

export class HealingBoosterTrainerItemAttr extends TrainerItemAttr<typeof TrainerItemEffect.HEALING_BOOSTER> {
  public override readonly effect = TrainerItemEffect.HEALING_BOOSTER;
  /** The decimal boost to healing per stack. */
  private readonly boost: number;

  constructor(boost: number) {
    super();

    this.boost = boost;
  }

  public override apply({ numberHolder: healingMultiplier }: NumberHolderParams, manager: TrainerItemManager): void {
    const stack = manager.getStackCount(this.type);
    healingMultiplier.value *= 1 + this.boost * stack;
  }
}
