import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { HeldItemEffect } from "#enums/held-item-effect";
import { HeldItemAttr } from "#items/held-item-attr";
import type { HitHealParams } from "#types/held-item-parameter";
import { toDmgValue } from "#utils/common";
import i18next from "i18next";

/**
 * Attribute used for items that heal the holder by a fraction of the damage dealt in battle.
 * @see {@link https://bulbapedia.bulbagarden.net/wiki/Shell_Bell}
 * @sealed
 */
export class HitHealHeldItemAttr extends HeldItemAttr<typeof HeldItemEffect.HIT_HEAL> {
  public override readonly effect = HeldItemEffect.HIT_HEAL;

  /** The fraction of damage dealt healed per stack, expressed as a decimal. */
  public readonly healFraction: number;

  constructor(healFraction: number) {
    super();
    this.healFraction = healFraction;
  }

  public override shouldApply({ pokemon }: HitHealParams): boolean {
    return pokemon.turnData.totalDamageDealt > 0 && !pokemon.isFullHp();
  }

  public override apply({ pokemon }: HitHealParams): void {
    const stackCount = pokemon.heldItemManager.getStackCount(this.type);

    globalScene.phaseManager.unshiftNew(
      "PokemonHealPhase",
      pokemon.getBattlerIndex(),
      toDmgValue(pokemon.turnData.totalDamageDealt * stackCount * this.healFraction),
      {
        message: i18next.t("modifier:hitHealApply", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          typeName: this.item.name,
        }),
      },
    );
  }
}
