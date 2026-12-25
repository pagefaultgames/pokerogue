import type { FormChangeItemId } from "#enums/form-change-item-id";
import { HeldItemNames } from "#enums/held-item-id";
import { CosmeticHeldItem } from "#items/held-item";

export class FormChangeHeldItem extends CosmeticHeldItem {
  constructor(type: FormChangeItemId) {
    super({ type });
  }

  get iconName(): string {
    return HeldItemNames[this.id].toLowerCase();
  }
}
