import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { TrainerItemAttr } from "#items/trainer-item-attr";
import type { TrainerItemManager } from "#items/trainer-item-manager";
import type { NumberHolderParams } from "#types/trainer-item-parameter";

export class ExpBoosterTrainerItemAttr extends TrainerItemAttr<typeof TrainerItemEffect.EXP_BOOSTER> {
  public override readonly effect = TrainerItemEffect.EXP_BOOSTER;
  /** The decimal boost to experience gained per stack. */
  private readonly boost: number;

  constructor(boost: number) {
    super();

    this.boost = boost;
  }

  public override apply({ numberHolder: expAmount }: NumberHolderParams, manager: TrainerItemManager): void {
    const stack = manager.getStackCount(this.type);
    expAmount.value = Math.floor(expAmount.value * (1 + stack * this.boost));
  }
}
