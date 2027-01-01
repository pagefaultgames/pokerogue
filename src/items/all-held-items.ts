/*
 * SPDX-FileCopyrightText: 2025 Pagefault Games
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */
import { allHeldItems } from "#data/data-lists";
import { FormChangeItemId } from "#enums/form-change-item-id";
import { type BerryItemEffect, HeldItemEffect } from "#enums/held-item-effect";
import {
  type BaseStatItemId,
  BERRY_IDS,
  type BerryItemId,
  HeldItemId,
  HeldItemNames,
  type TypeBoostItemId,
} from "#enums/held-item-id";
import { PokemonType } from "#enums/pokemon-type";
import { SpeciesId } from "#enums/species-id";
import { PERMANENT_STATS, Stat } from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import { AccuracyBoosterHeldItemAttr } from "#items/accuracy-booster";
import { AttackTypeBoostHeldItemAttr, attackTypeToHeldItem } from "#items/attack-type-booster";
import { BaseStatAddHeldItemAttr, createShuckleJuiceModifiers, getOldGateauModifiers } from "#items/base-stat-add";
import { BaseStatMultiplyHeldItemAttr, permanentStatToHeldItem, statBoostItems } from "#items/base-stat-multiply";
import {
  BerryHalfHpHeldItemAttr,
  type BerryHeldItemAttr,
  BerryHitSupereffectiveHeldItemAttr,
  BerryPinchHeldItemAttr,
  BerryPpHeldItemAttr,
  BerryStatusHeldItemAttr,
} from "#items/berry";
import { BypassSpeedChanceHeldItemAttr } from "#items/bypass-speed-chance";
import { CritBoostHeldItemAttr, SpeciesCritBoostHeldItemAttr } from "#items/crit-booster";
import { DamageMoneyRewardHeldItemAttr } from "#items/damage-money-reward";
import { EndureChanceHeldItemAttr } from "#items/endure-chance";
import { GimmighoulEvoTrackerHeldItem } from "#items/evo-tracker";
import { ExpBoosterHeldItemAttr } from "#items/exp-booster";
import { FieldEffectExtendHeldItemAttr } from "#items/field-effect-extend";
import { FlinchChanceHeldItemAttr } from "#items/flinch-chance";
import { FormChangeHeldItem } from "#items/form-change-item";
import { FriendshipBoosterHeldItemAttr } from "#items/friendship-booster";
import type { CosmeticHeldItem, HeldItem } from "#items/held-item";
import { CosmeticHeldItemBuilder, HeldItemBuilder } from "#items/held-item-builder";
import { HitHealHeldItemAttr } from "#items/hit-heal";
import { InstantReviveHeldItemAttr } from "#items/instant-revive";
import { ContactItemStealChanceHeldItemAttr, TurnEndItemStealHeldItemAttr } from "#items/item-steal";
import { MachoBraceHeldItemAttr } from "#items/macho-brace";
import { MultiHitCountHeldItemAttr, MultiHitDamageModifyHeldItemAttr } from "#items/multi-hit";
import { NatureWeightBoosterHeldItemAttr } from "#items/nature-weight-booster";
import { ResetNegativeStatStageHeldItemAttr } from "#items/reset-negative-stat-stage";
import { EvolutionStatBoostHeldItemAttr, SpeciesStatBoostHeldItemAttr } from "#items/stat-multiply";
import { TurnEndHealHeldItemAttr } from "#items/turn-end-heal";
import { TurnEndStatusHeldItemAttr } from "#items/turn-end-status";
import { getEnumValues } from "#utils/enums";
import type { Constructor } from "type-fest";

// #region Berries
const twoStackBerryIds: readonly BerryItemId[] = [
  HeldItemId.LUM_BERRY,
  HeldItemId.LEPPA_BERRY,
  HeldItemId.SITRUS_BERRY,
  HeldItemId.ENIGMA_BERRY,
  HeldItemId.ORAN_BERRY,
];

/** Map of each {@linkcode BerryItemId} to its {@linkcode BerryItemEffect}. */
export const berryIdToEffect = {
  [HeldItemId.SITRUS_BERRY]: HeldItemEffect.BERRY_HALF_HP_HEAL,
  [HeldItemId.LUM_BERRY]: HeldItemEffect.BERRY_STATUS,
  [HeldItemId.ENIGMA_BERRY]: HeldItemEffect.BERRY_HIT_SUPEREFFECTIVE,
  [HeldItemId.LIECHI_BERRY]: HeldItemEffect.BERRY_PINCH,
  [HeldItemId.GANLON_BERRY]: HeldItemEffect.BERRY_PINCH,
  [HeldItemId.PETAYA_BERRY]: HeldItemEffect.BERRY_PINCH,
  [HeldItemId.APICOT_BERRY]: HeldItemEffect.BERRY_PINCH,
  [HeldItemId.SALAC_BERRY]: HeldItemEffect.BERRY_PINCH,
  [HeldItemId.LANSAT_BERRY]: HeldItemEffect.BERRY_PINCH,
  [HeldItemId.STARF_BERRY]: HeldItemEffect.BERRY_PINCH,
  [HeldItemId.LEPPA_BERRY]: HeldItemEffect.BERRY_PP,
  [HeldItemId.ORAN_BERRY]: HeldItemEffect.BERRY_HALF_HP_HEAL,
} as const satisfies Record<BerryItemId, BerryItemEffect>;

const berryEffectToAttrClass = {
  [HeldItemEffect.BERRY_PINCH]: BerryPinchHeldItemAttr,
  [HeldItemEffect.BERRY_HALF_HP_HEAL]: BerryHalfHpHeldItemAttr,
  [HeldItemEffect.BERRY_PP]: BerryPpHeldItemAttr,
  [HeldItemEffect.BERRY_HIT_SUPEREFFECTIVE]: BerryHitSupereffectiveHeldItemAttr,
  [HeldItemEffect.BERRY_STATUS]: BerryStatusHeldItemAttr,
} as const satisfies Record<BerryItemEffect, Constructor<BerryHeldItemAttr<BerryItemEffect>, [berry: BerryItemId]>>;

const berryItems = Object.values(BERRY_IDS).reduce(
  (ret, berry) => {
    const maxStackCount = twoStackBerryIds.includes(berry) ? 2 : 3;
    ret[berry] = new HeldItemBuilder(berry, maxStackCount) //
      .attr(berryEffectToAttrClass[berryIdToEffect[berry]], berry)
      .iconName(HeldItemNames[berry].toLowerCase())
      .build();
    return ret;
  },
  {} as Record<BerryItemId, HeldItem<BerryHeldItemAttr<BerryItemEffect>>>,
);
//#endregion Berries

//#region Type Boosters
const typeBoostHeldItems = (
  getEnumValues(PokemonType).slice(1, -1) as Exclude<PokemonType, PokemonType.UNKNOWN | PokemonType.STELLAR>[]
).reduce(
  (ret, pokemonType) => {
    const id = attackTypeToHeldItem[pokemonType] satisfies TypeBoostItemId;
    ret[id] = new HeldItemBuilder(id, 99) //
      .attr(AttackTypeBoostHeldItemAttr, pokemonType, 0.2)
      .build();
    return ret;
  },
  {} as Record<TypeBoostItemId, HeldItem<AttackTypeBoostHeldItemAttr>>,
);
//#endregion Type Boosters

//#region Vitamins
const vitaminItems = PERMANENT_STATS.reduce(
  (ret, stat) => {
    const id = permanentStatToHeldItem[stat];
    id satisfies BaseStatItemId;
    ret[id] = new HeldItemBuilder(id, 30) //
      .attr(BaseStatMultiplyHeldItemAttr, stat)
      .unstealable()
      .untransferable()
      .unsuppressable()
      .iconName(statBoostItems[stat])
      .build();
    return ret;
  },
  {} as Record<BaseStatItemId, HeldItem<BaseStatMultiplyHeldItemAttr>>,
);

//#endregion Vitamins

//#region Form change items
const formChangeItems = Object.values(FormChangeItemId).reduce(
  (ret, id) => {
    ret[id] = new FormChangeHeldItem(id);
    return ret;
  },
  {} as Record<FormChangeItemId, FormChangeHeldItem>,
);
//#endregion Form change items

//#region Initialization
const heldItems = {
  ...berryItems,
  ...typeBoostHeldItems,
  ...vitaminItems,
  ...formChangeItems,
  [HeldItemId.REVIVER_SEED]: new HeldItemBuilder(HeldItemId.REVIVER_SEED, 1) //
    .attr(InstantReviveHeldItemAttr, 0.5)
    .build(),
  [HeldItemId.WHITE_HERB]: new HeldItemBuilder(HeldItemId.WHITE_HERB, 2) //
    .attr(ResetNegativeStatStageHeldItemAttr)
    .build(),

  // Items that boost specific stats
  [HeldItemId.EVIOLITE]: new HeldItemBuilder(HeldItemId.EVIOLITE, 1) //
    .attr(EvolutionStatBoostHeldItemAttr, [Stat.DEF, Stat.SPDEF], 1.5)
    .build(),
  [HeldItemId.LIGHT_BALL]: new HeldItemBuilder(HeldItemId.LIGHT_BALL, 1) //
    .attr(SpeciesStatBoostHeldItemAttr, [Stat.ATK, Stat.SPATK], 2, [SpeciesId.PIKACHU])
    .build(),
  [HeldItemId.THICK_CLUB]: new HeldItemBuilder(HeldItemId.THICK_CLUB, 1) //
    .attr(SpeciesStatBoostHeldItemAttr, [Stat.ATK], 2, [SpeciesId.CUBONE, SpeciesId.MAROWAK, SpeciesId.ALOLA_MAROWAK])
    .build(),
  [HeldItemId.METAL_POWDER]: new HeldItemBuilder(HeldItemId.METAL_POWDER, 1) //
    .attr(SpeciesStatBoostHeldItemAttr, [Stat.DEF], 2, [SpeciesId.DITTO])
    .build(),
  [HeldItemId.QUICK_POWDER]: new HeldItemBuilder(HeldItemId.QUICK_POWDER, 1) //
    .attr(SpeciesStatBoostHeldItemAttr, [Stat.SPD], 2, [SpeciesId.DITTO])
    .build(),
  [HeldItemId.DEEP_SEA_SCALE]: new HeldItemBuilder(HeldItemId.DEEP_SEA_SCALE, 1) //
    .attr(SpeciesStatBoostHeldItemAttr, [Stat.SPDEF], 2, [SpeciesId.CLAMPERL])
    .build(),
  [HeldItemId.DEEP_SEA_TOOTH]: new HeldItemBuilder(HeldItemId.DEEP_SEA_TOOTH, 1) //
    .attr(SpeciesStatBoostHeldItemAttr, [Stat.SPATK], 2, [SpeciesId.CLAMPERL])
    .build(),

  // crit rate boosters
  [HeldItemId.SCOPE_LENS]: new HeldItemBuilder(HeldItemId.SCOPE_LENS, 1) //
    .attr(CritBoostHeldItemAttr, 1)
    .build(),
  [HeldItemId.LEEK]: new HeldItemBuilder(HeldItemId.LEEK, 1) //
    .attr(SpeciesCritBoostHeldItemAttr, 2, [SpeciesId.FARFETCHD, SpeciesId.GALAR_FARFETCHD, SpeciesId.SIRFETCHD])
    .build(),

  [HeldItemId.LUCKY_EGG]: new HeldItemBuilder(HeldItemId.LUCKY_EGG, 99) //
    .attr(ExpBoosterHeldItemAttr, 0.4)
    .build(),
  [HeldItemId.GOLDEN_EGG]: new HeldItemBuilder(HeldItemId.GOLDEN_EGG, 99) //
    .attr(ExpBoosterHeldItemAttr, 1)
    .build(),
  [HeldItemId.SOOTHE_BELL]: new HeldItemBuilder(HeldItemId.SOOTHE_BELL, 3) //
    .attr(FriendshipBoosterHeldItemAttr, 0.5)
    .build(),

  [HeldItemId.LEFTOVERS]: new HeldItemBuilder(HeldItemId.LEFTOVERS, 4) //
    .attr(TurnEndHealHeldItemAttr, 0.0625)
    .build(),
  [HeldItemId.SHELL_BELL]: new HeldItemBuilder(HeldItemId.SHELL_BELL, 4) //
    .attr(HitHealHeldItemAttr, 0.125)
    .iconName("shell_bell")
    .build(),

  [HeldItemId.FOCUS_BAND]: new HeldItemBuilder(HeldItemId.FOCUS_BAND, 5) //
    .attr(EndureChanceHeldItemAttr, 0.1)
    .build(),
  [HeldItemId.QUICK_CLAW]: new HeldItemBuilder(HeldItemId.QUICK_CLAW, 3) //
    .attr(BypassSpeedChanceHeldItemAttr, 0.1)
    .build(),
  [HeldItemId.KINGS_ROCK]: new HeldItemBuilder(HeldItemId.KINGS_ROCK, 3) //
    .attr(FlinchChanceHeldItemAttr, 0.1)
    .build(),
  [HeldItemId.MYSTICAL_ROCK]: new HeldItemBuilder(HeldItemId.MYSTICAL_ROCK, 2) //
    .attr(FieldEffectExtendHeldItemAttr, 2)
    .build(),
  [HeldItemId.SOUL_DEW]: new HeldItemBuilder(HeldItemId.SOUL_DEW, 10) //
    .attr(NatureWeightBoosterHeldItemAttr, 0.1)
    .build(),
  [HeldItemId.WIDE_LENS]: new HeldItemBuilder(HeldItemId.WIDE_LENS, 3) //
    .attr(AccuracyBoosterHeldItemAttr, 0.05)
    .build(),
  [HeldItemId.MULTI_LENS]: new HeldItemBuilder(HeldItemId.MULTI_LENS, 2) //
    .attr(MultiHitCountHeldItemAttr)
    .attr(MultiHitDamageModifyHeldItemAttr, 0.25)
    .build(),
  [HeldItemId.GOLDEN_PUNCH]: new HeldItemBuilder(HeldItemId.GOLDEN_PUNCH, 5) //
    .attr(DamageMoneyRewardHeldItemAttr, 0.5)
    .build(),
  [HeldItemId.BATON]: new CosmeticHeldItemBuilder(HeldItemId.BATON) //
    .transferable()
    .stealable()
    .suppressable()
    .build(),
  [HeldItemId.GRIP_CLAW]: new HeldItemBuilder(HeldItemId.GRIP_CLAW, 5) //
    .attr(ContactItemStealChanceHeldItemAttr, 0.1)
    .build(),
  [HeldItemId.MINI_BLACK_HOLE]: new HeldItemBuilder(HeldItemId.MINI_BLACK_HOLE, 1) //
    .attr(TurnEndItemStealHeldItemAttr)
    .unstealable()
    .untransferable()
    .build(),

  [HeldItemId.FLAME_ORB]: new HeldItemBuilder(HeldItemId.FLAME_ORB, 1) //
    .attr(TurnEndStatusHeldItemAttr, StatusEffect.BURN)
    .build(),
  [HeldItemId.TOXIC_ORB]: new HeldItemBuilder(HeldItemId.TOXIC_ORB, 1) //
    .attr(TurnEndStatusHeldItemAttr, StatusEffect.TOXIC)
    .build(),

  [HeldItemId.SHUCKLE_JUICE_GOOD]: new HeldItemBuilder(HeldItemId.SHUCKLE_JUICE_GOOD, 1) //
    .attr(BaseStatAddHeldItemAttr, createShuckleJuiceModifiers(10))
    .unstealable()
    .untransferable()
    .unsuppressable()
    .description("item:shuckleJuiceGood.description")
    .iconName("berry_juice_good")
    .build(),
  [HeldItemId.SHUCKLE_JUICE_BAD]: new HeldItemBuilder(HeldItemId.SHUCKLE_JUICE_BAD, 1) //
    .attr(BaseStatAddHeldItemAttr, createShuckleJuiceModifiers(-15))
    .unstealable()
    .untransferable()
    .unsuppressable()
    .description("item:shuckleJuiceBad.description")
    .iconName("berry_juice_bad")
    .build(),
  [HeldItemId.OLD_GATEAU]: new HeldItemBuilder(HeldItemId.OLD_GATEAU, 1) //
    .attr(BaseStatAddHeldItemAttr, getOldGateauModifiers)
    .unstealable()
    .untransferable()
    .unsuppressable()
    .build(),
  [HeldItemId.MACHO_BRACE]: new HeldItemBuilder(HeldItemId.MACHO_BRACE, 50) //
    .attr(MachoBraceHeldItemAttr, 0.1, 0.05)
    .unstealable()
    .untransferable()
    .unsuppressable()
    .build(),
  [HeldItemId.GIMMIGHOUL_EVO_TRACKER]: new GimmighoulEvoTrackerHeldItem(
    HeldItemId.GIMMIGHOUL_EVO_TRACKER,
    999,
    SpeciesId.GIMMIGHOUL,
    10,
  ),
} as const satisfies Readonly<Record<HeldItemId, CosmeticHeldItem | HeldItem>>;

/**
 * Resolved type of {@linkcode allHeldItems}.
 * @privateRemarks
 * Declared in a separate file to avoid circular imports.
 */
export type AllHeldItems = typeof heldItems;

export function initHeldItems(): void {
  Object.assign(allHeldItems, heldItems);
  Object.freeze(allHeldItems);
}

// #endregion Initialization
