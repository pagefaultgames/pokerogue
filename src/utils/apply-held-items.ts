import { allHeldItems } from "#data/data-lists";
import { HeldItemEffect } from "#enums/held-item-effect";
import type { HeldItemId } from "#enums/held-item-id";
import type { Pokemon } from "#field/pokemon";
import type { BerryHalfHpHeldItemAttr } from "#items/berry";
import type { CosmeticHeldItem, HeldItem } from "#items/held-item";
import type { HeldItemEffectParamMap } from "#types/held-item-parameter";
import { areItemsSuppressed } from "#utils/item-utils";

/**
 * Attempt to apply a single held item's attributes for the given {@linkcode HeldItemEffect}.
 * @param itemId - The {@linkcode HeldItemId} of the item to apply
 * @param effect - The {@linkcode HeldItemEffect} to apply
 * @param params - The parameters for `effect`
 */
export function applySingleHeldItem<T extends HeldItemEffect>(
  itemId: HeldItemId,
  effect: T,
  params: HeldItemEffectParamMap[T],
): void {
  const { pokemon } = params;
  if (!pokemon.heldItemManager.hasItem(itemId)) {
    return;
  }

  const heldItem = allHeldItems[itemId] as HeldItem | CosmeticHeldItem;
  if (heldItem.hasEffect(effect)) {
    // Suppressed items are not applied.
    if (heldItem.isSuppressable && areItemsSuppressed(pokemon)) {
      return;
    }
    (heldItem satisfies HeldItem).apply(effect, params);
  }
}

/**
 * Apply all items held by `params.pokemon` that handle the given {@linkcode HeldItemEffect}.
 * @param effect - The {@linkcode HeldItemEffect} to apply
 * @param params - The parameters for `effect`
 */
export function applyHeldItems<T extends HeldItemEffect>(effect: T, params: HeldItemEffectParamMap[T]): void {
  const { pokemon } = params;

  for (const itemId of pokemon.heldItemManager.getItems()) {
    applySingleHeldItem(itemId, effect, params);
  }
}

/**
 * Apply whichever {@linkcode HeldItemEffect.BERRY_HALF_HP_HEAL} berry held by `pokemon`
 * will heal the most HP.
 * @param pokemon - The {@linkcode Pokemon} to heal
 */
export function applyBestHalfHpBerry(pokemon: Pokemon): void {
  let bestItemId: HeldItemId | undefined;
  let bestHealAmount = -1;

  for (const itemId of pokemon.heldItemManager
    .getItems()
    .filter(h => allHeldItems[h].hasEffect(HeldItemEffect.BERRY_HALF_HP_HEAL))) {
    const berry = allHeldItems[itemId] as HeldItem;
    const attr = berry.getAttrs(HeldItemEffect.BERRY_HALF_HP_HEAL)[0] as BerryHalfHpHeldItemAttr;
    const healAmount = attr.getHealAmount(pokemon);
    if (healAmount > bestHealAmount) {
      bestHealAmount = healAmount;
      bestItemId = itemId;
    }
  }

  if (bestItemId != null) {
    applySingleHeldItem(bestItemId, HeldItemEffect.BERRY_HALF_HP_HEAL, { pokemon });
  }
}
