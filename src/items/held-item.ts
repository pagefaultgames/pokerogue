import { globalScene } from "#app/global-scene";
import type { HeldItemEffect } from "#enums/held-item-effect";
import { type HeldItemId, HeldItemNames } from "#enums/held-item-id";
import type { Pokemon } from "#field/pokemon";
import type { ConsumableHeldItemAttr, HeldItemAttr, HeldItemRecord } from "#items/held-item-attr";
import type { HeldItemBuilder } from "#items/held-item-builder";
import { MAX_STACK_COUNT_TINT } from "#items/item-utility";
import type { HeldItemEffectParamMap } from "#types/held-item-parameter";
import { toCamelCase } from "#utils/strings";
import i18next from "i18next";
import type { NonEmptyTuple } from "type-fest";

export interface HeldItemBaseConfig {
  type: HeldItemId;
  maxStackCount?: number;
  nameParams?: Parameters<typeof i18next.t> | undefined;
  descriptionParams?: Parameters<typeof i18next.t> | undefined;
  iconName?: string | undefined;
}

/**
 * Base class for all held items, both functional and cosmetic.
 */
export abstract class HeldItemBase {
  public readonly id: HeldItemId;
  public readonly maxStackCount: number;

  /**
   * Optional parameters used to localize this item's name.
   * If omitted, falls back to the default localization key derived from {@linkcode id}.
   */
  private readonly nameParams?: Parameters<typeof i18next.t> | undefined;
  /**
   * Optional parameters used to localize this item's description.
   * If omitted, falls back to the default localization key derived from {@linkcode id}.
   */
  private readonly descriptionParams?: Parameters<typeof i18next.t> | undefined;
  public readonly customIconName?: string | undefined;

  /**
   * Whether this item can be transferred to another {@linkcode Pokemon}.
   * @defaultValue `true`
   */
  public isTransferable = true;
  /**
   * Whether this item can be stolen by another {@linkcode Pokemon}.
   * @defaultValue `true`
   */
  public isStealable = true;
  /**
   * Whether this item's effect can be suppressed by a move or ability.
   * @defaultValue `true`
   */
  public isSuppressable = true;

  public get name(): string {
    return this.nameParams
      ? i18next.t(...this.nameParams)
      : i18next.t(`item:${toCamelCase(HeldItemNames[this.id])}.name`);
  }

  public get description(): string {
    return this.descriptionParams
      ? i18next.t(...this.descriptionParams)
      : i18next.t(`item:${toCamelCase(HeldItemNames[this.id])}.description`);
  }

  public get iconName(): string {
    return this.customIconName ?? `${HeldItemNames[this.id]?.toLowerCase()}`;
  }

  /**
   * The name of the sound effect played when this item is obtained or transferred.
   * @defaultValue `"se/restore"`
   *
   * @privateRemarks
   * The default value is arbitrary from before the modifier rework.
   * We may want to revisit it at some point.
   */
  public get soundName(): string {
    return "se/restore";
  }

  constructor(config: HeldItemBaseConfig) {
    this.id = config.type;
    this.maxStackCount = config.maxStackCount ?? 1;
    this.nameParams = config.nameParams;
    this.descriptionParams = config.descriptionParams;
    this.customIconName = config.iconName;
  }

  createSummaryIcon(pokemon?: Pokemon, overrideStackCount?: number): Phaser.GameObjects.Container {
    const stackCount = overrideStackCount ?? (pokemon ? this.getStackCount(pokemon) : 0);

    const item = globalScene.add.sprite(0, 12, "items").setFrame(this.iconName).setOrigin(0, 0.5);
    const container = globalScene.add.container().setScale(0.5).add(item);

    const stackText = this.getIconStackText(stackCount);
    if (stackText) {
      container.add(stackText);
    }

    return container;
  }

  createPokemonIcon(pokemon: Pokemon): Phaser.GameObjects.Container {
    const pokemonIcon = globalScene.addPokemonIcon(pokemon, -2, 10, 0, 0.5, undefined, true);

    const item = globalScene.add
      .sprite(16, 16, "items")
      .setScale(0.5)
      .setOrigin(0, 0.5)
      .setTexture("items", this.iconName);
    const container = globalScene.add.container(0, 0, [pokemonIcon, item]).setName(pokemon.id.toString());

    const stackText = this.getIconStackText(this.getStackCount(pokemon));
    if (stackText) {
      container.add(stackText);
    }

    return container;
  }

  getIconStackText(stackCount: number): Phaser.GameObjects.BitmapText | null {
    if (this.maxStackCount === 1) {
      return null;
    }

    const text = globalScene.add
      .bitmapText(10, 15, "item-count", stackCount.toString(), 11)
      .setLetterSpacing(-0.5)
      .setOrigin(0);
    if (stackCount >= this.maxStackCount) {
      text.setTint(MAX_STACK_COUNT_TINT);
    }

    return text;
  }

  getStackCount(pokemon: Pokemon): number {
    const stackCount = pokemon.heldItemManager.getStackCount(this.id);
    return stackCount;
  }

  getScoreMultiplier(): number {
    return 1;
  }
}

/**
 * Class for all non-cosmetic held items
 * (i.e. ones that can have their effects applied during or outside of battle).
 *
 * @typeParam Attrs - A union of {@linkcode HeldItemAttr}s that this class supports.
 * @see {@linkcode HeldItemBuilder}
 * @privateRemarks
 * While exposing the exact kinds of attributes this class supports technically breaks encapsulation,
 * this is required for existing code to work without excessive type assertions.
 */
export class HeldItem<Attrs extends HeldItemAttr = HeldItemAttr> extends HeldItemBase {
  /**
   * An object matching each supported {@linkcode HeldItemEffect} to the attributes that implement said effect.
   */
  private readonly effects: HeldItemRecord<Attrs>;

  protected constructor({
    effects,
    ...baseConfig
  }: HeldItemBaseConfig & {
    effects: HeldItemRecord<Attrs>;
  }) {
    super(baseConfig);

    this.effects = effects;
  }

  /**
   * Check whether this item handles the given effect at runtime.
   * Narrows the item's effect set to include `E`.
   * @param effect - The {@linkcode HeldItemEffect} to check
   * @returns Whether this item has at least 1 attribute for `effect`.
   * @sealed
   */
  public hasEffect<E extends HeldItemEffect>(effect: E): this is HeldItem<Attrs | HeldItemAttr<E>> {
    return this.effects[effect].length > 0;
  }

  /**
   * Apply all of this item's attributes that pertain to the given effect, subject to their individual
   * {@linkcode HeldItemAttr.shouldApply | shouldApply} conditions.
   * @param effect - The {@linkcode HeldItemEffect | effect} to apply
   * @param params - The parameters to pass to the item attributes' `apply` methods
   * @remarks
   * The execution order of multiple attributes is not guaranteed and should not be relied upon. \
   * Notably, this means that combining {@linkcode ConsumableHeldItemAttr}s with other attributes that depend on the item's current stack count
   * (including other consumable attributes) is undefined behavior.
   * @sealed
   */
  public apply<E extends Attrs["effect"]>(effect: E, params: HeldItemEffectParamMap[E]): void {
    for (const attr of this.getAttrs(effect) as readonly HeldItemAttr<E>[]) {
      if (attr.shouldApply(params)) {
        attr.apply(params);
      }
    }
  }

  /**
   * Check whether at least one of this item's attributes pertaining to the given effect
   * would currently apply, according to their individual {@linkcode HeldItemAttr.shouldApply | shouldApply} conditions.
   * @param effect - The {@linkcode HeldItemEffect | effect} to check
   * @param params - The parameters to pass to the attributes' `shouldApply` methods
   * @returns Whether any attribute for `effect` should apply
   * @sealed
   */
  public shouldApply<E extends Attrs["effect"]>(effect: E, params: HeldItemEffectParamMap[E]): boolean {
    return (this.getAttrs(effect) as readonly HeldItemAttr<E>[]).some(attr => attr.shouldApply(params));
  }

  /**
   * Retrieve all attributes of this item pertaining to the given effect.
   * @param effect - The {@linkcode HeldItemEffect | effect} to retrieve
   * @returns An array containing all attributes this item has for `effect`.
   * Is guaranteed to be non-empty for properly constructed `HeldItem`s.
   * @remarks
   * The order of the attributes within the returned array is not guaranteed and should not be relied upon.
   * @sealed
   */
  public getAttrs<E extends Attrs["effect"]>(effect: E): NonEmptyTuple<Extract<Attrs, HeldItemAttr<E>>> {
    return this.effects[effect] as NonEmptyTuple<Extract<Attrs, HeldItemAttr<E>>>;
  }
}

/**
 * Class for held items that have no registered {@linkcode HeldItemEffect}s.
 * May be instantiated directly, via {@linkcode CosmeticHeldItemBuilder}, or subclassed.
 *
 * @remarks
 * By default, cosmetic held items are non-stealable, non-transferable, and un-suppressable
 * unless overridden via builder flags or constructor options.
 */
export class CosmeticHeldItem extends HeldItemBase {
  /**
   * This field does not exist at runtime and must not be used.
   * Its sole purpose is to ensure that typescript is able to properly differentiate cosmetic items from normal ones.
   */
  declare private _: never;

  /**
   * Dummy implementation to avoid `effect in x` whenever checking held item effects.
   * @returns `false`
   */
  public hasEffect<E extends HeldItemEffect>(_effect: E): false {
    return false;
  }

  public override isStealable = false;
  public override isSuppressable = false;
  public override isTransferable = false;
}
