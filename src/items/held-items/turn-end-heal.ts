import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { HeldItemEffect } from "#enums/held-item-effect";
import { HeldItemAttr } from "#items/held-item-attr";
import type { TurnEndHealParams } from "#types/held-item-parameter";
import { toDmgValue } from "#utils/common";
import i18next from "i18next";

/**
 * Class used for items that heal the holder at the end of each turn.
 * @see {@link https://bulbapedia.bulbagarden.net/wiki/Leftovers}
 * @sealed
 */
export class TurnEndHealHeldItemAttr extends HeldItemAttr<typeof HeldItemEffect.TURN_END_HEAL> {
  public override readonly effect = HeldItemEffect.TURN_END_HEAL;

  /** The fraction of the holder's maximum HP healed per stack each turn, expressed as a decimal. */
  private readonly healFraction: number;

  constructor(healFraction: number) {
    super();
    this.healFraction = healFraction;
  }

  public override shouldApply({ pokemon }: TurnEndHealParams): boolean {
    return !pokemon.isFullHp();
  }

  public override apply({ pokemon }: TurnEndHealParams): void {
    const stackCount = pokemon.heldItemManager.getStackCount(this.type);
    globalScene.phaseManager.unshiftNew(
      "PokemonHealPhase",
      pokemon.getBattlerIndex(),
      toDmgValue(pokemon.getMaxHp() * this.healFraction) * stackCount,
      {
        message: i18next.t("modifier:turnHealApply", {
          pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
          typeName: this.item.name,
        }),
      },
    );
  }
}
