import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { TrainerItemAttr } from "#items/trainer-item-attr";
import type { TrainerItemManager } from "#items/trainer-item-manager";
import type { PreserveBerryParams } from "#types/trainer-item-parameter";

// Berry Pouch
export class PreserveBerryTrainerItemAttr extends TrainerItemAttr<typeof TrainerItemEffect.PRESERVE_BERRY> {
  public override readonly effect = TrainerItemEffect.PRESERVE_BERRY;

  private readonly chance: number;

  /**
   * @param chance - The chance each stack of this item has to preserve a berry, expressed as a decimal.
   */
  constructor(chance: number) {
    super();
    this.chance = chance;
  }

  public override apply({ pokemon, doPreserve }: PreserveBerryParams, manager: TrainerItemManager): void {
    const stack = manager.getStackCount(this.type);
    doPreserve.value ||= pokemon.randBattleSeedInt(100) < Math.round(stack * this.chance * 100);
  }
}
