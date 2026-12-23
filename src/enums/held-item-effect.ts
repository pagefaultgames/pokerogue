import type { ValueOf } from "type-fest";

/** Enum representing the various "categories" of item effects that can be applied. */
export const HeldItemEffect = {
  ATTACK_TYPE_BOOST: 1,
  TURN_END_HEAL: 2,
  HIT_HEAL: 3,
  RESET_NEGATIVE_STAT_STAGE: 4,
  EXP_BOOSTER: 5,
  /** Berries which activate at <= 25% HP */
  BERRY_PINCH: 6,
  /** Berries which activate at <= 50% HP */
  BERRY_HALF_HP_HEAL: 7,
  /** Berries which activate when a move runs out of PP */
  BERRY_PP: 8,
  /** Berries which activate when hit by a supereffective move */
  BERRY_HIT_SUPEREFFECTIVE: 9,
  /** Berries which activate when statused (non-volatile and confusion)*/
  BERRY_STATUS: 10,
  BASE_STAT_MULTIPLY: 11,
  INSTANT_REVIVE: 12,
  STAT_MULTIPLY: 13,
  CRIT_BOOST: 14,
  TURN_END_STATUS: 15,
  ENDURE_CHANCE: 16,
  BYPASS_SPEED_CHANCE: 17,
  FLINCH_CHANCE: 18,
  FIELD_EFFECT_EXTEND: 19,
  FRIENDSHIP_BOOSTER: 20,
  NATURE_WEIGHT_BOOSTER: 21,
  ACCURACY_BOOSTER: 22,
  MULTI_HIT_DAMAGE: 23,
  MULTI_HIT_COUNT: 24,
  DAMAGE_MONEY_REWARD: 25,
  TURN_END_ITEM_STEAL: 26,
  CONTACT_ITEM_STEAL_CHANCE: 27,
  // TODO: Why do these start at 50?
  BASE_STAT_ADD: 50,
  MACHO_BRACE: 51,
} as const;

export type HeldItemEffect = ValueOf<typeof HeldItemEffect>;

/** All {@linkcode HeldItemEffect}s for berries. */
export const berryItemEffects = [
  HeldItemEffect.BERRY_PINCH,
  HeldItemEffect.BERRY_HALF_HP_HEAL,
  HeldItemEffect.BERRY_PP,
  HeldItemEffect.BERRY_HIT_SUPEREFFECTIVE,
  HeldItemEffect.BERRY_STATUS,
] as const;

/** Union of all {@linkcode HeldItemEffect}s for berries. */
export type BerryItemEffect = (typeof berryItemEffects)[number];

/** Type matching held item effects to their names. */
export type HeldItemEffectNames = {
  [k in keyof typeof HeldItemEffect as (typeof HeldItemEffect)[k]]: k;
};
