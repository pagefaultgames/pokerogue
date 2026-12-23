import { allHeldItems } from "#data/data-lists";
import type { HeldItemEffect } from "#enums/held-item-effect";
import type { HeldItemId } from "#enums/held-item-id";
import type { CosmeticHeldItem, HeldItem } from "#items/held-item";
import type { HeldItemEffectParamMap } from "#types/held-item-parameter";
import { areItemsSuppressed } from "#utils/item-utils";

/**
 * Attempt to apply a single held item's attributes for the given {@linkcode HeldItemEffect}.
 * @param itemId - The {@linkcode HeldItemId} of the item to apply
 * @param effect - The {@linkcode HeldItemEffect} to apply
 * @param params - The parameters for `effect`
 * @returns Whether at least one attribute of `itemId` was applied
 */
export function applySingleHeldItem<T extends HeldItemEffect>(
  itemId: HeldItemId,
  effect: T,
  params: HeldItemEffectParamMap[T],
): boolean {
  const { pokemon } = params;
  if (!pokemon.heldItemManager.hasItem(itemId)) {
    return false;
  }

  const heldItem = allHeldItems[itemId] as HeldItem | CosmeticHeldItem;
  if ("effects" in heldItem && heldItem.hasEffect(effect)) {
    // Suppressed items are not applied.
    if (heldItem.isSuppressable && areItemsSuppressed(pokemon)) {
      return false;
    }
    return (heldItem satisfies HeldItem).apply(effect, params);
  }

  return false;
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
