import Phaser from "phaser";

/**
 * Abstract base class for item managers. \
 * Stores a `Map` of item IDs to their associated data, with shared methods
 * for querying, retrieving, and altering them.
 *
 * @typeParam Id - The numeric ID of the items being stored
 * @typeParam Data - The data type associated with the given ID; must include
 * @typeParam Specs - The serializable item specification type (Data + `id`).
 */
// NB: To anyone looking at this, please upvote https://github.com/microsoft/TypeScript/issues/7061
// so we can make `Specs` a proper type alias instead of a free type parameter and remove numerous `as Specs` calls
export abstract class ItemManager<Id extends number, Data extends { stack: number; tempStack?: number }> {
  protected readonly items: Map<Id, Data> = new Map();

  /** Look up the item definition's max stack count for the given ID. */
  protected abstract getMaxStackCount(id: Id): number;

  /** Type guard to check whether an input is a full `Specs` object. */
  protected abstract isSpecs(entry: Id | (Data & { id: Id })): entry is Data & { id: Id };

  public getItemSpecs(id: Id): (Data & { id: Id }) | undefined {
    const item = this.items.get(id);
    if (!item) {
      return;
    }
    return {
      ...item,
      id,
    };
  }

  public getAllItemSpecs(): (Data & { id: Id })[] {
    return this.items
      .entries()
      .map(([id, item]) => ({ ...item, id }))
      .toArray();
  }

  /**
   * Returns an iterator over all items currently in the manager.
   * By default, items for which the stack size is temporarily 0 are not included.
   * @param excludeTempStack - (Default `false`) Whether the temporary stack should be excluded.
   */
  public getItems(excludeTempStack = false): IteratorObject<Id, BuiltinIteratorReturn> {
    return this.items.keys().filter(k => this.getStackCount(k, excludeTempStack) > 0);
  }

  public getItemCount(): number {
    return this.items.size;
  }

  /**
   * Returns the stack size of the requested item.
   * This also includes the temporary stack, unless explicitly requested.
   * @param itemType - The item to get the stack for
   * @param excludeTempStack - (Default `false`) Whether the temporary stack should be excluded.
   */
  public getStackCount(itemType: Id, excludeTempStack = false): number {
    const item = this.items.get(itemType);
    if (!item) {
      return 0;
    }
    if (excludeTempStack) {
      return item.stack;
    }
    return item.stack + (item.tempStack ?? 0);
  }

  public hasItem(itemType: Id, excludeTempStack = false): boolean {
    return this.getStackCount(itemType, excludeTempStack) > 0;
  }

  public isMaxStack(itemType: Id, excludeTempStack = false): boolean {
    const stack = this.getStackCount(itemType, excludeTempStack);
    return stack >= this.getMaxStackCount(itemType);
  }

  /**
   * Check whether the manager has room for more stacks of an item before reaching its maximum.
   * @param itemType - The item to check
   * @param stacks - (Default `1`) The number of stacks that would be added
   * @param excludeTempStack - (Default `false`) Whether the temporary stack should be excluded.
   * @returns Whether `stacks` more of `itemType` fit without being capped
   */
  public hasRoomFor(itemType: Id, stacks = 1, excludeTempStack = false): boolean {
    return this.getMaxStackCount(itemType) - this.getStackCount(itemType, excludeTempStack) >= stacks;
  }

  // Only to be used in tests, can bypass maxstack
  public setStack(itemType: Id, count: number): void {
    const item = this.items.get(itemType);
    if (!item) {
      return;
    }
    item.stack = count;
  }

  public add(itemType: Data & { id: Id }): boolean;
  public add(itemType: Id | (Data & { id: Id }), qty?: number): boolean;
  public add(itemType: Id | (Data & { id: Id }), qty = 1): boolean {
    if (this.isSpecs(itemType)) {
      return this.addItemWithSpecs(itemType);
    }
    const maxStack = this.getMaxStackCount(itemType);

    const item = this.items.get(itemType);
    if (!item) {
      this.items.set(itemType, { stack: Math.min(qty, maxStack) } as Data);
      return true;
    }

    if (item.stack < maxStack) {
      item.stack = Math.min(item.stack + qty, maxStack);
      // Update temp stack in case it now exceeds limits
      this.clampTempStack(itemType);
      return true;
    }

    return false;
  }

  private addItemWithSpecs(itemSpecs: Data & { id: Id }): boolean {
    const { id } = itemSpecs;
    const maxStack = this.getMaxStackCount(id);
    const existing = this.items.get(id);

    const tempStack = existing?.stack ?? 0;

    this.items.set(id, {
      ...itemSpecs,
      stack: Math.min(itemSpecs.stack + tempStack, maxStack),
    } as unknown as Data);

    return true;
  }

  /**
   * Adds to the temporary stack for the given item, then clamps the stack size.
   * @param itemType - The item to add.
   * @param qty - How much to increase the stack.
   */
  public addTempStack(itemType: Id, qty: number): boolean {
    if (!this.hasItem(itemType)) {
      this.add(itemType, 0);
    }
    const item = this.items.get(itemType);
    if (!item) {
      return false;
    }
    const tempStack = item.tempStack ?? 0;
    item.tempStack = tempStack + qty;
    this.clampTempStack(itemType);
    return true;
  }

  /**
   * Ensure that the size of the temporary stack is within the limits.
   * stack + tempStack must never be less than 0 or more than the maximum stack size.
   * @param itemType - The item to clamp.
   */
  private clampTempStack(itemType: Id): void {
    const item = this.items.get(itemType);
    if (!item) {
      return;
    }
    const permanentStack = this.getStackCount(itemType, true);
    const maxStack = this.getMaxStackCount(itemType);
    const tempStack = item.tempStack ?? 0;
    item.tempStack = Phaser.Math.Clamp(tempStack, -permanentStack, maxStack - permanentStack);
  }

  public clearTempStacks(): void {
    for (const [id, item] of this.items.entries()) {
      item.tempStack = 0;
      if (item.stack <= 0) {
        this.items.delete(id);
      }
    }
  }

  /**
   * Remove stacks of an item from the manager, deleting the entry if the stack reaches 0.
   * @param itemType - The item ID to remove
   * @param removeStack - (Default `1`) Number of stacks to remove, or `"all"` to remove the entire entry
   */
  public remove(itemType: Id, removeStack: number | "all" = 1): void {
    const item = this.items.get(itemType);
    if (!item) {
      return;
    }

    if (removeStack === "all") {
      this.items.delete(itemType);
      return;
    }

    item.stack = Math.max(0, item.stack - removeStack);
    this.clampTempStack(itemType);
    if (item.stack <= 0 && (item.tempStack ?? 0) <= 0) {
      this.items.delete(itemType);
    }
  }

  /**
   * Remove all item data from the manager.
   */
  public clearItems(): void {
    this.items.clear();
  }
}
