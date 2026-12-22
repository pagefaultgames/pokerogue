import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { allHeldItems } from "#data/data-lists";
import { HeldItemEffect } from "#enums/held-item-effect";
import type { HeldItemId } from "#enums/held-item-id";
import type { Pokemon } from "#field/pokemon";
import { HeldItemAttr } from "#items/held-item-attr";
import { isTransferableHeldItem } from "#items/held-item-manager";
import { tryStealHeldItem } from "#items/item-utility";
import type {
  ContactItemStealParams,
  HeldItemEffectParamMap,
  TurnEndItemStealParams,
} from "#types/held-item-parameter";
import { coerceArray } from "#utils/common";
import i18next from "i18next";

/**
 * Abstract class for held items that steal other Pokemon's items.
 * @see {@linkcode TurnEndItemStealHeldItemAttr}
 * @see {@linkcode ContactItemStealChanceHeldItemAttr}
 */
type ItemStealEffect = typeof HeldItemEffect.TURN_END_ITEM_STEAL | typeof HeldItemEffect.CONTACT_ITEM_STEAL_CHANCE;

abstract class ItemTransferHeldItemAttr<T extends ItemStealEffect> extends HeldItemAttr<T> {
  /** @sealed */
  public override apply(params: HeldItemEffectParamMap[T]): void {
    const opponents = this.getTargets(params);

    if (opponents.length === 0) {
      return;
    }

    const { pokemon } = params;
    const targetPokemon = opponents[pokemon.randBattleSeedInt(opponents.length)];

    const transferredItemCount = this.getTransferredItemCount(params);
    if (!transferredItemCount) {
      return;
    }

    const transferredItems: HeldItemId[] = [];
    const heldItems = targetPokemon.heldItemManager.getFilteredItems(isTransferableHeldItem).toArray();

    for (let i = 0; i < transferredItemCount; i++) {
      if (heldItems.length === 0) {
        break;
      }
      const randItemIndex = pokemon.randBattleSeedInt(heldItems.length);
      const randItem = heldItems[randItemIndex];
      if (tryStealHeldItem(randItem, targetPokemon, pokemon)) {
        transferredItems.push(randItem);
        heldItems.splice(randItemIndex, 1);
      }
    }

    for (const mt of transferredItems) {
      globalScene.phaseManager.queueMessage(this.getTransferMessage(params, targetPokemon, mt));
    }
  }

  protected abstract getTargets(params: HeldItemEffectParamMap[T]): Pokemon[];

  protected abstract getTransferredItemCount(params: HeldItemEffectParamMap[T]): number;

  protected abstract getTransferMessage(
    params: HeldItemEffectParamMap[T],
    targetPokemon: Pokemon,
    itemId: HeldItemId,
  ): string;
}

/**
 * Attribute for held items that steal items from the enemy at the end of each turn.
 * @sealed
 */
export class TurnEndItemStealHeldItemAttr extends ItemTransferHeldItemAttr<typeof HeldItemEffect.TURN_END_ITEM_STEAL> {
  public override readonly effect = HeldItemEffect.TURN_END_ITEM_STEAL;

  public override shouldApply({ pokemon }: TurnEndItemStealParams): boolean {
    return !pokemon.isFainted();
  }

  /**
   * Determines the targets to transfer items from when this applies.
   * @param pokemon the {@linkcode Pokemon} holding this item
   * @returns the opponents of the source {@linkcode Pokemon}
   */
  protected override getTargets(params: TurnEndItemStealParams): Pokemon[] {
    return params.pokemon.getOpponents();
  }

  protected override getTransferredItemCount(): number {
    return 1;
  }

  protected override getTransferMessage(
    { pokemon }: TurnEndItemStealParams,
    targetPokemon: Pokemon,
    itemId: HeldItemId,
  ): string {
    return i18next.t("itemApply:turnHeldItemTransferApply", {
      pokemonNameWithAffix: getPokemonNameWithAffix(targetPokemon),
      itemName: allHeldItems[itemId].name,
      pokemonName: pokemon.getNameToRender(),
      typeName: this.item.name,
    });
  }
}

/**
 * Attribute for held items that add a chance to steal items from the target of a
 * successful attack.
 * @sealed
 */
export class ContactItemStealChanceHeldItemAttr extends ItemTransferHeldItemAttr<
  typeof HeldItemEffect.CONTACT_ITEM_STEAL_CHANCE
> {
  public override readonly effect = HeldItemEffect.CONTACT_ITEM_STEAL_CHANCE;
  /** The chance per stack of stealing an item, expressed as a decimal. */
  public readonly chance: number;

  constructor(chance: number) {
    super();

    this.chance = chance;
  }

  /**
   * Determines the target to steal items from when this applies.
   * @param _holderPokemon - The {@linkcode Pokemon} holding this item
   * @param targetPokemon - The {@linkcode Pokemon} the holder is targeting with an attack
   * @returns The target {@linkcode Pokemon} as array for further use in `apply` implementations
   */
  protected override getTargets({ target }: ContactItemStealParams): Pokemon[] {
    return coerceArray(target);
  }

  protected override getTransferredItemCount({ pokemon }: ContactItemStealParams): number {
    const stackCount = pokemon.heldItemManager.getStackCount(this.type);
    return pokemon.randBattleSeedInt(100) < Math.round(stackCount * this.chance * 100) ? 1 : 0;
  }

  protected override getTransferMessage(
    { pokemon }: ContactItemStealParams,
    targetPokemon: Pokemon,
    itemId: HeldItemId,
  ): string {
    return i18next.t("itemApply:contactHeldItemTransferApply", {
      pokemonNameWithAffix: getPokemonNameWithAffix(targetPokemon),
      itemName: allHeldItems[itemId].name,
      pokemonName: pokemon.getNameToRender(),
      typeName: this.item.name,
    });
  }
}
