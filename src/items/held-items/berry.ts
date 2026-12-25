import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { globalScene } from "#app/global-scene";
import { getBerryEffectFunc, getBerryPredicate } from "#data/berry";
import { HeldItemEffect } from "#enums/held-item-effect";
import type { BerryItemId } from "#enums/held-item-id";
import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { BerryUsedEvent } from "#events/battle-scene";
import type { Pokemon } from "#field/pokemon";
import { ConsumableHeldItemAttr } from "#items/held-item-attr";
import type { BerryParams, ForcedBerryParams } from "#types/held-item-parameter";
import { BooleanHolder } from "#utils/common";

export class BerryHeldItemAttr extends ConsumableHeldItemAttr<typeof HeldItemEffect.BERRY> {
  public override readonly effect = HeldItemEffect.BERRY;
  public readonly berryType: BerryItemId;

  constructor(berryType: BerryItemId) {
    super();
    this.berryType = berryType;
  }

  public override shouldApply({ pokemon, forced }: BerryParams): boolean {
    return !!forced || getBerryPredicate(this.berryType)(pokemon);
  }

  public override apply({ pokemon, forced }: BerryParams): void {
    if (forced) {
      this.applyForced(pokemon, forced);
      return;
    }

    const preserve = new BooleanHolder(false);
    globalScene.applyPlayerItems(TrainerItemEffect.PRESERVE_BERRY, { pokemon, doPreserve: preserve });
    const consumed = !preserve.value;

    getBerryEffectFunc(this.berryType)(pokemon);
    this.consume(pokemon, consumed);

    // Update berry eaten trackers for Belch, Harvest, Cud Chew, etc.
    // Don't recover if we proc berry pouch (no item duplication)
    pokemon.recordEatenBerry(this.berryType, consumed);
    // TODO: remove event emission after battle move flyout PR is merged (which moves it into `getBerryEffectFunc`)

    globalScene.eventTarget.dispatchEvent(new BerryUsedEvent(pokemon, this.berryType));
  }

  /**
   * Make a Pokemon eat this berry outside of the usual berry triggers.
   * @param consumer - The {@linkcode Pokemon} eating the berry
   * @param forced - The {@linkcode ForcedBerryParams | options} for how the berry is eaten
   */
  private applyForced(consumer: Pokemon, { owner = consumer, updateHarvest = consumer === owner }: ForcedBerryParams) {
    getBerryEffectFunc(this.berryType)(consumer);
    applyAbAttrs("PostItemLostAbAttr", { pokemon: owner });
    applyAbAttrs("HealFromBerryUseAbAttr", { pokemon: consumer });
    consumer.recordEatenBerry(this.berryType, updateHarvest);
  }
}
