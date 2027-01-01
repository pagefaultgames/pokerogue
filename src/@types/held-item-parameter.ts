import type { HeldItemEffect } from "#enums/held-item-effect";
import type { MoveId } from "#enums/move-id";
import type { PokemonType } from "#enums/pokemon-type";
import type { Stat } from "#enums/stat";
import type { Pokemon } from "#field/pokemon";
import type { StatChange } from "#types/stat-change";
import type { ValueHolder } from "#utils/value-holder";
import type { Writable } from "type-fest";

/** Base interface for all held item parameter types. */
export interface DefaultHeldItemParams {
  /** The pokemon with the item */
  readonly pokemon: Pokemon;
}

export interface AccuracyBoostParams extends DefaultHeldItemParams {
  /** Holds the move's accuracy, which may be modified after item application */
  readonly moveAccuracy: ValueHolder<number>;
}

export interface AttackTypeBoostParams extends DefaultHeldItemParams {
  /** The resolved type of the move */
  readonly moveType: PokemonType;
  /** The move's power, modified in place on the params object after item application */
  movePower: number;
}

export interface BaseStatParams extends DefaultHeldItemParams {
  /** Array of the pokemon's base stats; modified in place after item application */
  readonly baseStats: number[];
}

/** Options for eating a berry outside of the usual berry triggers, e.g. via Teatime or Pluck. */
export interface ForcedBerryParams {
  /**
   * The Pokemon whose berry is being eaten, if not the one eating it.
   * @defaultValue The Pokemon eating the berry
   */
  readonly owner?: Pokemon;
  /**
   * Whether to track the berry for Harvest.
   * @defaultValue Whether the berry is eaten by its own owner
   */
  readonly updateHarvest?: boolean;
}

export interface BerryParams extends DefaultHeldItemParams {
  /**
   * If present, the berry is eaten regardless of its usual trigger conditions.
   * The item is also neither removed nor preserved by Berry Pouch, so
   * callers are responsible for extra effects like these.
   */
  readonly forced?: ForcedBerryParams;
  /**
   * Optional accumulator for stat changes from pinch berries so simultaneous
   * berry activations can be merged into a single {@linkcode StatStageChangePhase}.
   */
  readonly statChanges?: Writable<StatChange>[];
}

export interface BypassSpeedChanceParams extends DefaultHeldItemParams {}

export interface CritBoostParams extends DefaultHeldItemParams {
  /** The critical hit stage */
  readonly critStage: ValueHolder<number>;
}

export interface DamageMoneyRewardParams extends DefaultHeldItemParams {
  /** The damage, used to calculate the money reward */
  readonly damage: number;
}

export interface ExpBoostParams extends DefaultHeldItemParams {
  /** Holds the amount of experience gained, which may be modified after item application */
  readonly expAmount: ValueHolder<number>;
}

export interface FieldEffectExtendParams extends DefaultHeldItemParams {
  /** Holder for the field effect duration*/
  readonly fieldEffectDuration: ValueHolder<number>;
}

export interface FlinchChanceParams extends DefaultHeldItemParams {
  /** Holds whether the attack will cause a flinch */
  readonly flinched: ValueHolder<boolean>;
}

export interface FriendshipBoostParams extends DefaultHeldItemParams {
  /** Holder for the friendship amount to be changed by the item */
  readonly friendship: ValueHolder<number>;
}

export interface HitHealParams extends DefaultHeldItemParams {}

export interface InstantReviveParams extends DefaultHeldItemParams {
  /**
   * Set to `true` by applied attributes that queue a revive, allowing callers
   * (i.e. {@linkcode FaintPhase}) to skip faint handling.
   */
  readonly reviveApplied?: ValueHolder<boolean>;
}

export interface TurnEndItemStealParams extends DefaultHeldItemParams {}

export interface ContactItemStealParams extends DefaultHeldItemParams {
  /** The pokemon to steal from */
  readonly target: Pokemon;
}

export interface MultiHitCountParams extends DefaultHeldItemParams {
  /** The move being used */
  readonly moveId: MoveId;
  /** Holder for the move's hit count for the turn */
  readonly count: ValueHolder<number>;
}

export interface MultiHitDamageParams extends DefaultHeldItemParams {
  /** The move being used */
  readonly moveId: MoveId;
  /** Holder for the damage multiplier applied to a strike of the move */
  readonly damageMultiplier: ValueHolder<number>;
}

export interface NatureWeightBoostParams extends DefaultHeldItemParams {
  /** Holder for the multiplier */
  readonly multiplier: ValueHolder<number>;
}

export interface ResetNegativeStatStageParams extends DefaultHeldItemParams {}

export interface StatBoostParams extends DefaultHeldItemParams {
  /** The stat whose value is being impacted */
  readonly stat: Stat;
  /** Holds the stat's value, which may be modified after item application */
  readonly statHolder: ValueHolder<number>;
}

export interface EndureChanceParams extends DefaultHeldItemParams {
  /** Whether damage is endured */
  readonly endure: ValueHolder<boolean>;
}

export interface TurnEndHealParams extends DefaultHeldItemParams {}

export interface TurnEndStatusParams extends DefaultHeldItemParams {}

export type HeldItemEffectParamMap = {
  [HeldItemEffect.ATTACK_TYPE_BOOST]: AttackTypeBoostParams;
  [HeldItemEffect.TURN_END_HEAL]: TurnEndHealParams;
  [HeldItemEffect.HIT_HEAL]: HitHealParams;
  [HeldItemEffect.RESET_NEGATIVE_STAT_STAGE]: ResetNegativeStatStageParams;
  [HeldItemEffect.EXP_BOOSTER]: ExpBoostParams;
  [HeldItemEffect.BERRY_PINCH]: BerryParams;
  [HeldItemEffect.BERRY_HALF_HP_HEAL]: BerryParams;
  [HeldItemEffect.BERRY_PP]: BerryParams;
  [HeldItemEffect.BERRY_HIT_SUPEREFFECTIVE]: BerryParams;
  [HeldItemEffect.BERRY_STATUS]: BerryParams;
  [HeldItemEffect.BASE_STAT_MULTIPLY]: BaseStatParams;
  [HeldItemEffect.INSTANT_REVIVE]: InstantReviveParams;
  [HeldItemEffect.STAT_MULTIPLY]: StatBoostParams;
  [HeldItemEffect.CRIT_BOOST]: CritBoostParams;
  [HeldItemEffect.TURN_END_STATUS]: TurnEndStatusParams;
  [HeldItemEffect.ENDURE_CHANCE]: EndureChanceParams;
  [HeldItemEffect.BYPASS_SPEED_CHANCE]: BypassSpeedChanceParams;
  [HeldItemEffect.FLINCH_CHANCE]: FlinchChanceParams;
  [HeldItemEffect.FIELD_EFFECT_EXTEND]: FieldEffectExtendParams;
  [HeldItemEffect.FRIENDSHIP_BOOSTER]: FriendshipBoostParams;
  [HeldItemEffect.NATURE_WEIGHT_BOOSTER]: NatureWeightBoostParams;
  [HeldItemEffect.ACCURACY_BOOSTER]: AccuracyBoostParams;
  [HeldItemEffect.MULTI_HIT_COUNT]: MultiHitCountParams;
  [HeldItemEffect.MULTI_HIT_DAMAGE]: MultiHitDamageParams;
  [HeldItemEffect.DAMAGE_MONEY_REWARD]: DamageMoneyRewardParams;
  [HeldItemEffect.CONTACT_ITEM_STEAL_CHANCE]: ContactItemStealParams;
  [HeldItemEffect.TURN_END_ITEM_STEAL]: TurnEndItemStealParams;
  [HeldItemEffect.BASE_STAT_ADD]: BaseStatParams;
  [HeldItemEffect.MACHO_BRACE]: StatBoostParams;
};

/**
 * Dummy, TypeScript-only constant to ensure that all {@linkcode HeldItemEffect}s have an entry in {@linkcode HeldItemEffectParamMap}.
 * If any are missing, TypeScript will throw an error on this line.
 * @remarks
 * ⚠️ Does not exist at runtime, so it must not be used!
 */
declare const EnsureAllEffectsAreMapped: HeldItemEffectParamMap[HeldItemEffect] & never;
