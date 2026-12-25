import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { globalScene } from "#app/global-scene";
import { ArenaTagType } from "#enums/arena-tag-type";
import { BattlerTagType } from "#enums/battler-tag-type";
import {
  HeldItemCategoryId,
  HeldItemCategoryNames,
  HeldItemId,
  HeldItemNames,
  ITEM_CATEGORY_MASK,
} from "#enums/held-item-id";
import { TrainerItemId, TrainerItemNames } from "#enums/trainer-item-id";
import type { Pokemon } from "#field/pokemon";
import type { HeldItemConfiguration, HeldItemPool, HeldItemSpecs } from "#types/held-item-types";
import type { TrainerItemPool, TrainerItemSpecs } from "#types/trainer-item-data-types";
import { toCamelCase } from "#utils/strings";
import { ValueHolder } from "./value-holder";

/**
 * Check whether held items of a given Pokemon should be suppressed
 * by Embargo or Magic Room.
 * @param pokemon The Pokemon to check
 */
export function areItemsSuppressed(pokemon: Pokemon): boolean {
  const itemsSuppressed = new ValueHolder(false);
  globalScene.arena.applyTags(ArenaTagType.MAGIC_ROOM, itemsSuppressed);
  const embargoTag = pokemon.getTag(BattlerTagType.EMBARGO);
  if (embargoTag) {
    embargoTag.apply(itemsSuppressed);
  }
  applyAbAttrs("SuppressHeldItemsAbAttr", { pokemon, itemsSuppressed });
  return itemsSuppressed.value;
}

export function isHeldItemSpecs(entry: unknown): entry is HeldItemSpecs {
  if (typeof entry !== "object" || entry === null) {
    return false;
  }
  const specs = entry as HeldItemSpecs;

  return typeof specs.id === "number" && typeof specs.stack === "number" && HeldItemNames[specs.id] != null;
}

export function isHeldItemSpecsArray(items: HeldItemConfiguration | HeldItemSpecs[]): items is HeldItemSpecs[] {
  return items.every(isHeldItemSpecs);
}

export function isTrainerItemSpecs(entry: unknown): entry is TrainerItemSpecs {
  if (typeof entry !== "object" || entry === null) {
    return false;
  }
  const specs = entry as TrainerItemSpecs;

  return typeof specs.id === "number" && typeof specs.stack === "number" && specs.id in TrainerItemNames;
}

export function isTrainerItemPool(value: any): value is TrainerItemPool {
  return Array.isArray(value) && value.length > 0 && value.every(entry => "entry" in entry && "weight" in entry);
}

/**
 * Check whether an item or category is covered by a list of requested items/categories.
 * An item ID matches if it appears in the list directly or if its category does.
 * Passing a category ID matches only if that category itself is requested.
 */
export function isItemInRequested(
  itemId: HeldItemId | HeldItemCategoryId,
  requestedItems: readonly (HeldItemCategoryId | HeldItemId)[],
): boolean {
  return requestedItems.some(entry => itemId === entry || (itemId & ITEM_CATEGORY_MASK) === entry);
}

/** Type guard to check if an entry is a HeldItemPool. */
export function isHeldItemPool(entry: unknown): entry is HeldItemPool {
  return Array.isArray(entry);
}

/**
 * Check whether a held item belongs to a category.
 * @param itemId - The {@linkcode HeldItemId} to check
 * @param category - The {@linkcode HeldItemCategoryId} to check against
 * @returns Whether `itemId` belongs to `category`
 */
export function isItemInCategory(itemId: HeldItemId, category: HeldItemCategoryId): boolean {
  return getHeldItemCategory(itemId) === category;
}

export function isCategoryId(id: number): id is HeldItemCategoryId {
  return Object.values<number>(HeldItemCategoryId).includes(id);
}

/**
 * Get the category a held item belongs to.
 * @param itemId - The {@linkcode HeldItemId} to check
 * @returns The {@linkcode HeldItemCategoryId} of the item
 */
export function getHeldItemCategory(itemId: HeldItemId): HeldItemCategoryId {
  return (itemId & ITEM_CATEGORY_MASK) as HeldItemCategoryId;
}

/**
 * Compute the locales key of the category of the provided held item.
 * @param itemId - The ID of the item
 * @returns The locales key of the category associated with the item
 *
 * @remarks
 * There is not a locales entry for every category and this function does not
 * verify that one exists. As a result, category keys should only be used as fallbacks
 * for item-specific keys. This allows using one category key instead of individually
 * defined keys for repetitive items (i.e. x items) without code changes.
 */
function getHeldItemCategoryKey(itemId: HeldItemId): string {
  const category = getHeldItemCategory(itemId);
  switch (category) {
    case HeldItemCategoryId.RARE_FORM_CHANGE:
      return "item:formChange.description";
    default:
      if (itemId === HeldItemId.LUCKY_EGG || itemId === HeldItemId.GOLDEN_EGG) {
        // can't put this in the switch because the category is shared with soothe bell
        return "item:pokemonExpBooster.description";
      }
      return `item:${toCamelCase(HeldItemCategoryNames[category])}.description`;
  }
}

/**
 * Compute the locales key of the category of the provided trainer item.
 * @param itemId - The ID of the trainer item
 * @returns The locales key of the category, or `undefined` if it doesn't exist
 *
 * @remarks
 * Unlike held items, these are not automatically derived (there is no category enum).
 */
function getTrainerItemCategoryKey(itemId: TrainerItemId): string | undefined {
  if (itemId >= TrainerItemId.LURE && itemId <= TrainerItemId.MAX_LURE) {
    return "item:doubleBattleChanceBooster.description";
  }
  if (itemId >= TrainerItemId.X_ATTACK && itemId <= TrainerItemId.X_ACCURACY) {
    return "item:tempStatStageBooster.description";
  }
  if (itemId >= TrainerItemId.EXP_CHARM && itemId <= TrainerItemId.GOLDEN_EXP_CHARM) {
    return "item:expBooster.description";
  }
  if (
    itemId === TrainerItemId.ENEMY_ATTACK_POISON_CHANCE
    || itemId === TrainerItemId.ENEMY_ATTACK_PARALYZE_CHANCE
    || itemId === TrainerItemId.ENEMY_ATTACK_BURN_CHANCE
  ) {
    return "item:enemyAttackStatusEffectChance.description";
  }
}

/**
 * Resolve a {@linkcode HeldItemId} into an [itemKey, categoryKey] tuple.
 * @param itemId - The ID of the item
 * @param customKey - A key to use instead of the default derived from {@linkcode HeldItemNames}
 * @returns The [itemKey, categoryKey] tuple
 */
export function resolveHeldItemDescriptionKey(
  itemId: HeldItemId,
  customKey?: string,
): [itemKey: string, categoryKey: string] {
  const itemKey = customKey ?? `item:${toCamelCase(HeldItemNames[itemId])}.description`;
  return [itemKey, getHeldItemCategoryKey(itemId)];
}

export function resolveTrainerItemDescriptionKey(
  itemId: TrainerItemId,
  customKey?: string,
): [itemKey: string, categoryKey: string] | [itemKey: string] {
  const itemKey = customKey ?? `item:${toCamelCase(TrainerItemNames[itemId])}.description`;
  const categoryKey = getTrainerItemCategoryKey(itemId);

  return categoryKey == null ? [itemKey] : [itemKey, categoryKey];
}
