import { applyAbAttrs } from "#abilities/apply-ab-attrs";
// import { globalScene } from "#app/global-scene";
// import { getPokemonNameWithAffix } from "#app/messages";
// import { allHeldItems } from "#data/data-lists";
// import { HeldItemEffect } from "#enums/held-item-effect";
// import { type BerryItemId, HeldItemCategoryId } from "#enums/held-item-id";
// import { CommonAnim } from "#enums/move-anims-common";
// import type { Pokemon } from "#field/pokemon";
import { FieldPhase } from "#phases/field-phase";
// import { applyHeldItems } from "#utils/apply-held-items";
// import { isItemInCategory } from "#utils/item-utils";
// import { ValueHolder } from "#utils/value-holder";
// import i18next from "i18next";

/**
 * The phase after attacks where the pokemon eat berries.
 * Also triggers Cud Chew's "repeat berry use" effects
 */
export class BerryPhase extends FieldPhase {
  public readonly phaseName = "BerryPhase";
  start() {
    super.start();

    this.executeForAll(pokemon => {
      applyAbAttrs("CudChewConsumeBerryAbAttr", { pokemon });
    });

    this.end();
  }

  //   /**
  //    * Attempt to eat all of a given {@linkcode Pokemon}'s berries once.
  //    * @param pokemon - The {@linkcode Pokemon} to check
  //    */
  //   eatBerries(pokemon: Pokemon): void {
  //     const hasUsableBerry = pokemon.heldItemManager
  //       .getItems()
  //       .some(
  //         m =>
  //           isItemInCategory(m, HeldItemCategoryId.BERRY)
  //           && allHeldItems[m as BerryItemId].shouldApply(HeldItemEffect.BERRY, { pokemon }),
  //       );

  //     if (!hasUsableBerry) {
  //       return;
  //     }

  //     // TODO: If both opponents on field have unnerve, which one displays its message?
  //     const cancelled = new ValueHolder(false);
  //     pokemon.getOpponents().forEach(opp => applyAbAttrs("PreventBerryUseAbAttr", { pokemon: opp, cancelled }));
  //     if (cancelled.value) {
  //       globalScene.phaseManager.queueMessage(
  //         i18next.t("abilityTriggers:preventBerryUse", {
  //           pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
  //         }),
  //       );
  //       return;
  //     }

  //     globalScene.phaseManager.unshiftNew(
  //       "CommonAnimPhase",
  //       pokemon.getBattlerIndex(),
  //       pokemon.getBattlerIndex(),
  //       CommonAnim.USE_ITEM,
  //     );

  //     applyHeldItems(HeldItemEffect.BERRY, { pokemon });
  //     globalScene.updateItemBar(pokemon.isPlayer());
  //     // TODO: Find a simpler way of applying these changes in groups
  //     if (pokemon.queuedBerryStatChanges.length > 0) {
  //       globalScene.phaseManager.unshiftNew("StatStageChangePhase", {
  //         battlerIndex: pokemon.getBattlerIndex(),
  //         changes: pokemon.queuedBerryStatChanges,
  //         sourcePokemon: pokemon,
  //       });
  //       pokemon.queuedBerryStatChanges = [];
  //     }

  //     // AbilityId.CHEEK_POUCH only works once per round of nom noms
  //     applyAbAttrs("HealFromBerryUseAbAttr", { pokemon });
  //   }
}
