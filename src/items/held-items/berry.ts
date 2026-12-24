import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { getStatusEffectHealText } from "#data/status-effect";
import { BattlerTagType } from "#enums/battler-tag-type";
import { type BerryItemEffect, HeldItemEffect } from "#enums/held-item-effect";
import { type BerryItemId, HeldItemId } from "#enums/held-item-id";
import { HitResult } from "#enums/hit-result";
import { type BattleStat, Stat } from "#enums/stat";
import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { BerryUsedEvent } from "#events/battle-scene";
import type { Pokemon } from "#field/pokemon";
import { ConsumableHeldItemAttr } from "#items/held-item-attr";
import type { BerryParams, ForcedBerryParams } from "#types/held-item-parameter";
import type { StatChange } from "#types/stat-change";
import { randSeedInt, toDmgValue } from "#utils/common";
import { ValueHolder } from "#utils/value-holder";
import i18next from "i18next";
import type { Writable } from "type-fest";

export abstract class BerryHeldItemAttr<T extends BerryItemEffect> extends ConsumableHeldItemAttr<T> {
  public abstract override readonly effect: T;
  public readonly berryType: BerryItemId;

  constructor(berryType: BerryItemId) {
    super();
    this.berryType = berryType;
  }

  public override shouldApply({ pokemon, forced }: BerryParams): boolean {
    return !!forced || this.shouldEatBerry(pokemon);
  }

  public override apply({ pokemon, forced, statChanges }: BerryParams): void {
    if (forced) {
      this.applyForced(pokemon, forced, statChanges);
      return;
    }

    const preserve = new ValueHolder(false);
    globalScene.applyPlayerItems(TrainerItemEffect.PRESERVE_BERRY, { pokemon, doPreserve: preserve });
    const consumed = !preserve.value;

    this.applyBerryEffect(pokemon, statChanges);
    this.consume(pokemon, consumed);

    // Update berry eaten trackers for Belch, Harvest, Cud Chew, etc.
    // Don't recover if we proc berry pouch (no item duplication)
    pokemon.recordEatenBerry(this.berryType, consumed);
    // TODO: remove event emission after battle move flyout PR is merged (which moves it into `getBerryEffectFunc`)

    globalScene.eventTarget.dispatchEvent(new BerryUsedEvent(pokemon, this.berryType));
  }

  /**
   * Make a Pokemon eat this berry outside of the usual berry triggers.
   * @param consumer - The {@linkcode Pokemon} eating the berry
   * @param forced - The {@linkcode ForcedBerryParams | options} for how the berry is eaten
   */
  private applyForced(
    consumer: Pokemon,
    { owner = consumer, updateHarvest = consumer === owner }: ForcedBerryParams,
    statChanges?: Writable<StatChange>[],
  ) {
    this.applyBerryEffect(consumer, statChanges);
    applyAbAttrs("PostItemLostAbAttr", { pokemon: owner });
    applyAbAttrs("HealFromBerryUseAbAttr", { pokemon: consumer });
    consumer.recordEatenBerry(this.berryType, updateHarvest);
    globalScene.eventTarget.dispatchEvent(new BerryUsedEvent(consumer, this.berryType));
  }

  /**
   * Check whether the berry's normal trigger condition is met for the given Pokemon.
   * @param pokemon - The {@linkcode Pokemon} holding the berry
   */
  protected abstract shouldEatBerry(pokemon: Pokemon): boolean;

  /**
   * Apply the berry's effect to the consuming Pokemon.
   * @param consumer - The {@linkcode Pokemon} eating the berry
   */
  public abstract applyBerryEffect(consumer: Pokemon, statChanges?: Writable<StatChange>[]): void;

  /**
   * Heal the consumer by `baseHeal` HP (doubled by Ripen).
   * @sealed
   */
  protected healBerry(consumer: Pokemon, baseHeal: number): void {
    const hpHealed = new ValueHolder(baseHeal);
    applyAbAttrs("DoubleBerryEffectAbAttr", { pokemon: consumer, effectValue: hpHealed });
    globalScene.phaseManager.unshiftNew("PokemonHealPhase", consumer.getBattlerIndex(), hpHealed.value, {
      message: i18next.t("battle:hpHealBerry", {
        pokemonNameWithAffix: getPokemonNameWithAffix(consumer),
        berryName: this.item.name,
      }),
    });
  }
}

/** Attribute for berries which activate at <= 25% HP. */
export class BerryPinchHeldItemAttr extends BerryHeldItemAttr<typeof HeldItemEffect.BERRY_PINCH> {
  public override readonly effect = HeldItemEffect.BERRY_PINCH;

  protected override shouldEatBerry(pokemon: Pokemon): boolean {
    const hpRatioReq = new ValueHolder(0.25);
    applyAbAttrs("ReduceBerryUseThresholdAbAttr", { pokemon, hpRatioReq });
    if (pokemon.getHpRatio() >= hpRatioReq.value) {
      return false;
    }

    switch (this.berryType) {
      case HeldItemId.LIECHI_BERRY:
      case HeldItemId.GANLON_BERRY:
      case HeldItemId.PETAYA_BERRY:
      case HeldItemId.APICOT_BERRY:
      case HeldItemId.SALAC_BERRY: {
        // Offset HeldItemId such that LIECHI -> Stat.ATK = 1, GANLON -> Stat.DEF = 2, so on and so forth
        const stat: BattleStat = this.berryType - HeldItemId.ENIGMA_BERRY;
        return pokemon.getStatStage(stat) < 6;
      }
      case HeldItemId.LANSAT_BERRY:
        return !pokemon.getTag(BattlerTagType.CRIT_BOOST);
      case HeldItemId.STARF_BERRY:
        return true;
      default:
        return false;
    }
  }

  private applyStatChange(
    consumer: Pokemon,
    stat: BattleStat,
    stages: number,
    statChanges?: Writable<StatChange>[],
  ): void {
    if (statChanges != null) {
      const existing = statChanges.find(c => c.stat === stat);
      if (existing) {
        existing.stages += stages;
      } else {
        statChanges.push({ stat, stages });
      }
      return;
    }

    globalScene.phaseManager.unshiftNew("StatStageChangePhase", {
      battlerIndex: consumer.getBattlerIndex(),
      changes: [{ stat, stages }],
      sourcePokemon: consumer,
    });
  }

  public override applyBerryEffect(consumer: Pokemon, statChanges?: Writable<StatChange>[]): void {
    switch (this.berryType) {
      case HeldItemId.LIECHI_BERRY:
      case HeldItemId.GANLON_BERRY:
      case HeldItemId.PETAYA_BERRY:
      case HeldItemId.APICOT_BERRY:
      case HeldItemId.SALAC_BERRY: {
        // Offset HeldItemId such that LIECHI --> Stat.ATK = 1, GANLON --> Stat.DEF = 2, etc etc.
        const stat: BattleStat = this.berryType - HeldItemId.ENIGMA_BERRY;
        const statStages = new ValueHolder(1);
        applyAbAttrs("DoubleBerryEffectAbAttr", { pokemon: consumer, effectValue: statStages });
        this.applyStatChange(consumer, stat, statStages.value, statChanges);
        break;
      }
      case HeldItemId.LANSAT_BERRY:
        consumer.addTag(BattlerTagType.CRIT_BOOST);
        break;
      case HeldItemId.STARF_BERRY: {
        const randStat = randSeedInt(Stat.SPD, Stat.ATK);
        const stages = new ValueHolder(2);
        applyAbAttrs("DoubleBerryEffectAbAttr", { pokemon: consumer, effectValue: stages });
        this.applyStatChange(consumer, randStat, stages.value, statChanges);
        break;
      }
      default:
        console.error("Incorrect HeldItemId %d passed to BerryPinchHeldItemAttr", this.berryType);
    }
  }
}

/** Attribute for berries which activate at <= 50% HP. */
export class BerryHalfHpHeldItemAttr extends BerryHeldItemAttr<typeof HeldItemEffect.BERRY_HALF_HP_HEAL> {
  public override readonly effect = HeldItemEffect.BERRY_HALF_HP_HEAL;

  protected override shouldEatBerry(pokemon: Pokemon): boolean {
    return pokemon.getHpRatio() < 0.5;
  }

  /**
   * Calculate the base HP healed by this berry for the given consumer (before Ripen).
   * @param consumer - The {@linkcode Pokemon} eating the berry
   */
  public getHealAmount(consumer: Pokemon): number {
    switch (this.berryType) {
      case HeldItemId.ORAN_BERRY:
        return Math.max(10, toDmgValue(consumer.getMaxHp() * 0.1));
      case HeldItemId.SITRUS_BERRY:
        return toDmgValue(consumer.getMaxHp() / 4);
      default:
        console.error("Incorrect HeldItemId %d passed to BerryHalfHpHeldItemAttr", this.berryType);
        return 0;
    }
  }

  public override applyBerryEffect(consumer: Pokemon): void {
    this.healBerry(consumer, this.getHealAmount(consumer));
  }
}

/** Attribute for berries which activate when a move runs out of PP. */
export class BerryPpHeldItemAttr extends BerryHeldItemAttr<typeof HeldItemEffect.BERRY_PP> {
  public override readonly effect = HeldItemEffect.BERRY_PP;

  protected override shouldEatBerry(pokemon: Pokemon): boolean {
    return !!pokemon.getMoveset().find(m => !m.getPpRatio());
  }

  public override applyBerryEffect(consumer: Pokemon): void {
    // Pick the first move completely out of PP, or else the first one that has any PP missing
    const ppRestoreMove =
      consumer.getMoveset().find(m => m.ppUsed === m.getMovePp())
      ?? consumer.getMoveset().find(m => m.ppUsed < m.getMovePp());
    if (ppRestoreMove) {
      ppRestoreMove.ppUsed = Math.max(ppRestoreMove.ppUsed - 10, 0);
      globalScene.phaseManager.queueMessage(
        i18next.t("battle:ppHealBerry", {
          pokemonNameWithAffix: getPokemonNameWithAffix(consumer),
          moveName: ppRestoreMove.getName(),
          berryName: this.item.name,
        }),
      );
    }
  }
}

/** Attribute for berries which activate when hit by a supereffective move. */
export class BerryHitSupereffectiveHeldItemAttr extends BerryHeldItemAttr<
  typeof HeldItemEffect.BERRY_HIT_SUPEREFFECTIVE
> {
  public override readonly effect = HeldItemEffect.BERRY_HIT_SUPEREFFECTIVE;

  protected override shouldEatBerry(pokemon: Pokemon): boolean {
    // this is defensive as this attribute should never be called without a supereffective hit
    return pokemon.turnData.attacksReceived.some(
      a => a.result === HitResult.SUPER_EFFECTIVE || a.result === HitResult.EXTREMELY_EFFECTIVE,
    );
  }

  public override applyBerryEffect(consumer: Pokemon): void {
    this.healBerry(consumer, toDmgValue(consumer.getMaxHp() / 4));
  }
}

/** Attribute for berries which activate when statused (non-volatile and confusion). */
export class BerryStatusHeldItemAttr extends BerryHeldItemAttr<typeof HeldItemEffect.BERRY_STATUS> {
  public override readonly effect = HeldItemEffect.BERRY_STATUS;

  protected override shouldEatBerry(pokemon: Pokemon): boolean {
    return !!pokemon.status || !!pokemon.getTag(BattlerTagType.CONFUSED);
  }

  public override applyBerryEffect(consumer: Pokemon): void {
    if (consumer.status) {
      globalScene.phaseManager.queueMessage(
        getStatusEffectHealText(consumer.status.effect, getPokemonNameWithAffix(consumer)),
      );
    }
    consumer.resetStatus(true, true);
    consumer.updateInfo();
  }
}
