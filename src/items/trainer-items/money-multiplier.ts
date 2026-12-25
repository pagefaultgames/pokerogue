import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { TrainerItemAttr } from "#items/trainer-item-attr";
import type { TrainerItemManager } from "#items/trainer-item-manager";
import type { NumberHolderParams } from "#types/trainer-item-parameter";

export class MoneyMultiplierTrainerItemAttr extends TrainerItemAttr<typeof TrainerItemEffect.MONEY_MULTIPLIER> {
  public override readonly effect = TrainerItemEffect.MONEY_MULTIPLIER;

  /** The decimal boost to money gained per stack. */
  private readonly boost: number;

  constructor(boost: number) {
    super();
    this.boost = boost;
  }

  public override apply({ numberHolder: moneyMultiplier }: NumberHolderParams, manager: TrainerItemManager): void {
    const stack = manager.getStackCount(this.type);
    moneyMultiplier.value += Math.floor(moneyMultiplier.value * this.boost * stack);
  }
}
