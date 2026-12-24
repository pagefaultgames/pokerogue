import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { TrainerItemAttr } from "#items/trainer-item-attr";
import type { TrainerItemManager } from "#items/trainer-item-manager";
import type { NumberHolderParams } from "#types/trainer-item-parameter";

export class HiddenAbilityChanceBoosterTrainerItemAttr extends TrainerItemAttr<
  typeof TrainerItemEffect.HIDDEN_ABILITY_CHANCE_BOOSTER
> {
  public override readonly effect = TrainerItemEffect.HIDDEN_ABILITY_CHANCE_BOOSTER;

  public override apply({ numberHolder: boost }: NumberHolderParams, manager: TrainerItemManager): void {
    const stack = manager.getStackCount(this.type);
    boost.value *= Math.pow(2, -1 - stack);
  }
}
