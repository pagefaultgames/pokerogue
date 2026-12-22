import { allHeldItems } from "#data/data-lists";
import type { FormChangeItemId } from "#enums/form-change-item-id";
import { HeldItemCategoryId, type HeldItemId } from "#enums/held-item-id";
import type { CosmeticHeldItem, HeldItem } from "#items/held-item";
import { ItemManager } from "#items/item-manager";
import type { HeldItemData, HeldItemSpecs } from "#types/held-item-data-types";
import { isCategoryId, isHeldItemSpecs, isItemInCategory, isItemInRequested } from "#utils/item-utils";

/** Predicate matching held items that can be transferred between Pokemon. */
export const isTransferableHeldItem = (id: HeldItemId): boolean => allHeldItems[id].isTransferable;

/** Predicate matching held items that can be stolen in battle. */
export const isStealableHeldItem = (id: HeldItemId): boolean => allHeldItems[id].isStealable;

/** Predicate matching held items whose effects can be suppressed. */
export const isSuppressableHeldItem = (id: HeldItemId): boolean => allHeldItems[id].isSuppressable;

/**
 * The `HeldItemManager` is a manager for a {@linkcode Pokemon}'s held items. \
 * It stores data about the items its associated `Pokemon` is holding,
 * with methods to query, retrieve and alter them as needed.
 */
export class HeldItemManager extends ItemManager<HeldItemId, HeldItemData> {
  // #region Abstract method implementations
  protected override getMaxStackCount(id: HeldItemId): number {
    return (allHeldItems[id] satisfies HeldItem | CosmeticHeldItem).maxStackCount;
  }

  protected override isSpecs(entry: unknown): entry is HeldItemSpecs {
    return isHeldItemSpecs(entry);
  }

  // #region HeldItem-specific methods

  /**
   * Returns an iterator over all held items currently in the manager matching `predicate`.
   * @param predicate - Filter predicate applied to each held item ID
   * @param excludeTempStack - (Default `false`) Whether the temporary stack should be excluded.
   */
  public getFilteredItems<T extends HeldItemId = HeldItemId>(
    predicate: (id: HeldItemId) => id is T,
    excludeTempStack?: boolean,
  ): IteratorObject<T, BuiltinIteratorReturn, unknown>;
  public getFilteredItems(
    predicate: (id: HeldItemId) => boolean,
    excludeTempStack?: boolean,
  ): IteratorObject<HeldItemId, BuiltinIteratorReturn, unknown>;
  public getFilteredItems(
    predicate: (id: HeldItemId) => boolean,
    excludeTempStack = false,
  ): IteratorObject<HeldItemId, BuiltinIteratorReturn, unknown> {
    return this.getItems(excludeTempStack).filter(predicate);
  }

  public override hasItem(itemType: HeldItemId | HeldItemCategoryId, excludeTempStack = false): boolean {
    if (isCategoryId(itemType)) {
      return this.getItems(excludeTempStack).some(id => isItemInCategory(id, itemType));
    }
    return super.hasItem(itemType, excludeTempStack);
  }

  public hasTransferableItem(itemType: HeldItemId | HeldItemCategoryId): boolean {
    if (isCategoryId(itemType)) {
      return this.getFilteredItems(isTransferableHeldItem).some(id => isItemInCategory(id, itemType));
    }
    return this.items.has(itemType) && allHeldItems[itemType].isTransferable;
  }

  public filterRequestedItems(
    requestedItems: (HeldItemCategoryId | HeldItemId)[],
    transferableOnly = true,
    exclude = false,
  ): HeldItemId[] {
    const currentItems = transferableOnly ? this.getFilteredItems(isTransferableHeldItem) : this.getItems();

    return currentItems.filter(it => exclude !== isItemInRequested(it, requestedItems)).toArray();
  }

  public hasActiveFormChangeItem(id: FormChangeItemId): boolean {
    return !!this.items.get(id)?.active;
  }

  public getFormChangeItems(): FormChangeItemId[] {
    return this.filterRequestedItems(
      [HeldItemCategoryId.FORM_CHANGE, HeldItemCategoryId.RARE_FORM_CHANGE],
      false,
    ) as FormChangeItemId[];
  }

  public toggleActive(id: FormChangeItemId): boolean {
    const item = this.items.get(id);
    if (item) {
      item.active = !item.active;
      return true;
    }
    return false;
  }

  // #endregion
}
