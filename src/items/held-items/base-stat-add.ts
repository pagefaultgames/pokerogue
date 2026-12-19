import { HeldItemEffect } from "#enums/held-item-effect";
import { PERMANENT_STATS, type PermanentStat, Stat } from "#enums/stat";
import type { Pokemon } from "#field/pokemon";
import { HeldItemAttr } from "#items/held-item-attr";
import type { BaseStatParams } from "#types/held-item-parameter";
import Phaser from "phaser";

export type BaseStatModifiers = Partial<Record<PermanentStat, number>>;
export type BaseStatModifierProvider = BaseStatModifiers | ((pokemon: Pokemon) => BaseStatModifiers);

const OLD_GATEAU_STAT_MODIFIER = 20;

/**
 * Attribute that adds flat modifiers to a Pokemon's base stats, clamping each modified stat to `[1, 999999]`.
 */
export class BaseStatAddHeldItemAttr extends HeldItemAttr<typeof HeldItemEffect.BASE_STAT_ADD> {
  public override readonly effect = HeldItemEffect.BASE_STAT_ADD;
  private readonly getModifiers: (pokemon: Pokemon) => BaseStatModifiers;

  constructor(modifiers: BaseStatModifierProvider) {
    super();
    this.getModifiers = typeof modifiers === "function" ? modifiers : () => modifiers;
  }

  public override apply({ pokemon, baseStats }: BaseStatParams): void {
    const modifiers = this.getModifiers(pokemon);
    for (const stat of PERMANENT_STATS) {
      const mod = modifiers[stat];
      if (mod !== undefined) {
        baseStats[stat] = Phaser.Math.Clamp(Math.floor(baseStats[stat] + mod), 1, 999999);
      }
    }
  }
}

/**
 * Build base stat modifiers for Shuckle Juice items: adds `statModifier` to all base stats,
 * with HP receiving half the modifier.
 */
export function createShuckleJuiceModifiers(statModifier: number): BaseStatModifiers {
  return Object.fromEntries(
    PERMANENT_STATS.map(stat => [stat, stat === Stat.HP ? statModifier / 2 : statModifier]),
  ) as BaseStatModifiers;
}

/**
 * Compute base stat modifiers for Old Gateau: adds `+20` to the lower of HP/Spd,
 * the lower of Atk/SpAtk, and the lower of Def/SpDef.
 */
export function getOldGateauModifiers(pokemon: Pokemon): BaseStatModifiers {
  const baseStats = pokemon.getSpeciesForm().baseStats;
  return {
    [baseStats[Stat.HP] < baseStats[Stat.SPD] ? Stat.HP : Stat.SPD]: OLD_GATEAU_STAT_MODIFIER,
    [baseStats[Stat.ATK] < baseStats[Stat.SPATK] ? Stat.ATK : Stat.SPATK]: OLD_GATEAU_STAT_MODIFIER,
    [baseStats[Stat.DEF] < baseStats[Stat.SPDEF] ? Stat.DEF : Stat.SPDEF]: OLD_GATEAU_STAT_MODIFIER,
  };
}
