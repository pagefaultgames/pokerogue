import type { ValueOf } from "type-fest";

/** Enum representing the various "categories" of item effects that can be applied. */
export const HeldItemEffect = {
  ATTACK_TYPE_BOOST: 1,
  TURN_END_HEAL: 2,
  HIT_HEAL: 3,
  RESET_NEGATIVE_STAT_STAGE: 4,
  EXP_BOOSTER: 5,
  BASE_STAT_MULTIPLY: 6,
  INSTANT_REVIVE: 7,
  STAT_MULTIPLY: 8,
  CRIT_BOOST: 9,
  TURN_END_STATUS: 10,
  ENDURE_CHANCE: 11,
  BYPASS_SPEED_CHANCE: 12,
  FLINCH_CHANCE: 13,
  FIELD_EFFECT_EXTEND: 14,
  FRIENDSHIP_BOOSTER: 15,
  NATURE_WEIGHT_BOOSTER: 16,
  ACCURACY_BOOSTER: 17,
  MULTI_HIT_DAMAGE: 18,
  MULTI_HIT_COUNT: 19,
  DAMAGE_MONEY_REWARD: 20,
  TURN_END_ITEM_STEAL: 21,
  CONTACT_ITEM_STEAL_CHANCE: 22,
  /** Berries which activate at <= 25% HP */
  BERRY_PINCH: 23,
  /** Berries which activate at <= 50% HP */
  BERRY_HALF_HP_HEAL: 24,
  /** Berries which activate when a move runs out of PP */
  BERRY_PP: 25,
  /** Berries which activate after being hit by a supereffective move */
  BERRY_HIT_SUPEREFFECTIVE: 27,
  /** Berries which activate when statused (non-volatile and confusion)*/
  BERRY_STATUS: 28,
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
