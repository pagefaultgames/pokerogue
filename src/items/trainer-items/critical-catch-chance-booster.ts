import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { TrainerItemAttr } from "#items/trainer-item-attr";
import type { TrainerItemManager } from "#items/trainer-item-manager";
import type { NumberHolderParams } from "#types/trainer-item-parameter";

export class CriticalCatchChanceBoosterTrainerItemAttr extends TrainerItemAttr<
  typeof TrainerItemEffect.CRITICAL_CATCH_CHANCE_BOOSTER
> {
  public override readonly effect = TrainerItemEffect.CRITICAL_CATCH_CHANCE_BOOSTER;

  /** The decimal boost to the critical catch chance per stack (the first stack grants two boosts' worth). */
  private readonly boost: number;

  constructor(boost: number) {
    super();
    this.boost = boost;
  }

  public override apply({ numberHolder: boost }: NumberHolderParams, manager: TrainerItemManager): void {
    const stack = manager.getStackCount(this.type);
    boost.value *= 1 + this.boost * (stack + 1);
  }
}
