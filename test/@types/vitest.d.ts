import "vitest";

import type { activeOverrides } from "#app/overrides";
import type { Phase } from "#app/phase";
import type { ArenaTag } from "#data/arena-tag";
import type { BattlerTag, BattlerTagTypeMap } from "#data/battler-tags";
import type { PositionalTag } from "#data/positional-tags/positional-tag";
import type { Status } from "#data/status-effect";
import type { Terrain, TerrainType } from "#data/terrain";
import type { Weather } from "#data/weather";
import type { AbilityId } from "#enums/ability-id";
import type { ArenaTagSide } from "#enums/arena-tag-side";
import type { ArenaTagType } from "#enums/arena-tag-type";
import type { BattlerTagType } from "#enums/battler-tag-type";
import type { HeldItemCategoryId, HeldItemId } from "#enums/held-item-id";
import type { MoveId } from "#enums/move-id";
import type { PokemonType } from "#enums/pokemon-type";
import type { PositionalTagType } from "#enums/positional-tag-type";
import type { BattleStat, EffectiveStat, StatStage } from "#enums/stat";
import type { StatusEffect } from "#enums/status-effect";
import type { TrainerItemId } from "#enums/trainer-item-id";
import type { WeatherType } from "#enums/weather-type";
import type { Arena } from "#field/arena";
import type { Pokemon } from "#field/pokemon";
import type { PokemonMove } from "#moves/pokemon-move";
import type { OneOther } from "#test/@types/test-helpers";
import type { GameManager } from "#test/framework/game-manager";
import type { ToHaveAppliedItemOptions } from "#test/matchers/to-have-applied-item";
import type { PartiallyFilledArenaTag } from "#test/matchers/to-have-arena-tag";
import type { PartiallyFilledBattlerTag } from "#test/matchers/to-have-battler-tag";
import type { ExpectedHeldItemType } from "#test/matchers/to-have-held-item";
import type { ToHaveHpOptions } from "#test/matchers/to-have-hp";
import type { PartiallyFilledPositionalTag } from "#test/matchers/to-have-positional-tag";
import type { PartiallyFilledStatus } from "#test/matchers/to-have-status-effect";
import type { ToHaveTypesOptions } from "#test/matchers/to-have-types";
import type { PhaseString } from "#types/phase-types";
import type { GetEffectiveStatParams } from "#types/pokemon-common";
import type { TurnMove } from "#types/turn-move";
import type { AtLeastOne } from "#types/type-helpers";
import type { toDmgValue } from "#utils/common";
import type { If, IntClosedRange, Integer, IsNumericLiteral, IsStringLiteral, NonNegativeInteger } from "type-fest";
import type { expect } from "vitest";
import type { GetMatchers, MatchersBase, RestrictMatcher } from "./matcher-helpers";

// #region Helper Types

/**
 * Type helper to restrict a type to only numeric integer literals.
 * @internal
 */
type IntLiteral<T extends number> = If<IsNumericLiteral<T>, NonNegativeInteger<T>, never>;
/**
 * Type helper to restrict a type to only non-numeric literals, of any form.
 * @internal
 */
type NonNumericLiteral<T extends number> = If<IsNumericLiteral<T>, never, T>;

// #endregion Helper Types

/**
 * Interface containing all additional Vitest test matchers.
 * @internal
 */
interface ExtraAssertions<R extends void | Promise<void>, T, Negative extends boolean>
  extends GenericMatchers<R, T>,
    RestrictMatcher<GetMatchers<GameManagerMatchers<R>, Negative>, GameManager, T>,
    RestrictMatcher<GetMatchers<ArenaMatchers<R>, Negative>, GameManager, T>,
    RestrictMatcher<GetMatchers<PokemonMatchers<R>, Negative>, Pokemon, T> {}

declare module "vitest" {
  interface Assertion<R extends void | Promise<void> = void, T = unknown, Negative extends boolean = false>
    extends ExtraAssertions<R, T, Negative> {
    /**
     * Invert a matcher's conditions, causing it to fail whenever it would normally succeed
     * (and vice versa).
     * @privateRemarks
     * Matchers with custom "invalid" conditions can (and should) ignore this in case of invalid input.
     * Certain others have different rules for negated assertions with respect to allowed parameters.
     * @example
     * ```ts
     * expect(1).not.toBe(2);
     * expect(game).not.toHavePositionalTag(PositionalTagType.WISH);
     * ```
     */
    not: NegativeAssertion<R, T>;

    // #region Banned Chai Assertions

    // enforce consistent style by banning chai assertions at a type level (except `not` which is also in jest).
    // NB: We cannot place these in a nice interface since TS will complain about `Assertion` extending 2 interfaces with clashing types.
    // We also cannot make these anything other than `never` as TS will error about incompatible types (which prevents any custom error messages)

    // LanguageChains
    to: never;
    be: never;
    been: never;
    is: never;
    that: never;
    which: never;
    and: never;
    has: never;
    have: never;
    with: never;
    at: never;
    of: never;
    same: never;
    but: never;
    does: never;

    // NumericComparison
    above: never;
    gt: never;
    greaterThan: never;
    least: never;
    gte: never;
    greaterThanOrEqual: never;
    below: never;
    lt: never;
    lessThan: never;
    most: never;
    lte: never;
    lessThanOrEqual: never;
    within: never;

    // TypeComparison
    instanceof: never;
    instanceOf: never;

    // Assertion properties
    deep: never;
    ordered: never;
    nested: never;
    own: never;
    any: never;
    all: never;
    a: never;
    an: never;
    include: never;
    includes: never;
    contain: never;
    contains: never;
    ok: never;
    true: never;
    false: never;
    null: never;
    undefined: never;
    NaN: never;
    exist: never;
    empty: never;
    arguments: never;
    Arguments: never;
    finite: never;
    equal: never;
    equals: never;
    eq: never;
    eql: never;
    eqls: never;
    containSubset: never;
    property: never;
    ownProperty: never;
    haveOwnProperty: never;
    ownPropertyDescriptor: never;
    haveOwnPropertyDescriptor: never;
    length: never;
    lengthOf: never;
    match: never;
    matches: never;
    string: never;
    keys: never;
    key: never;
    throw: never;
    throws: never;
    Throw: never;
    respondTo: never;
    respondsTo: never;
    itself: never;
    satisfy: never;
    satisfies: never;
    closeTo: never;
    approximately: never;
    members: never;
    increase: never;
    increases: never;
    decrease: never;
    decreases: never;
    change: never;
    changes: never;
    extensible: never;
    sealed: never;
    frozen: never;
    oneOf: never;

    // #endregion Banned Chai Assertions
  }

  type NegativeAssertion<R extends void | Promise<void>, T> = Assertion<R, T, true>;
}

// #region Generic Matchers

interface GenericMatchers<R extends void | Promise<void>, T> {
  /**
   * Check whether an array contains EXACTLY the given items (in any order).
   *
   * Different from {@linkcode expect.arrayContaining} as the latter only checks for subset equality
   * (as opposed to full equality).
   *
   * @param expected - The expected contents of the array, in any order
   * @see {@linkcode expect.arrayContaining}
   */
  toEqualUnsorted: T extends readonly (infer U)[] ? (expected: readonly U[]) => R : never;

  /**
   * Check whether a {@linkcode Map} contains the given key.
   * @param expectedKey - The key whose inclusion is being checked
   * @param expectedValue - The desired value for the given key-value pair;
   * if omitted, will only check that the given key exists (disregarding its value)
   * @privateRemarks
   * While this functionality _could_ be simulated by writing
   * `expect(m.get(key)).toBe(y)` or
   * `expect(m.get(key)).toBe(expect.anything())`,
   * this is preferred due to being more ergonomic and providing better error handling.
   */
  toHaveKey: T extends ReadonlyMap<infer K, infer V> ? (expectedKey: K, expectedValue?: V) => R : never;
}

// #endregion Generic Matchers

// #region GameManager Matchers

interface GameManagerMatchers<R extends void | Promise<void>> {
  /**
   * Check whether the {@linkcode GameManager} has shown the given message at least once in the current test case.
   * @param expectedMessage - The message that should have been displayed
   * @remarks
   * Strings consumed by this function should _always_ be produced by a call to `i18next.t`
   * to avoid hardcoding locales text into test files.
   * @example
   * ```ts
   * expect(game).toHaveShownMessage(i18next.t("moveTriggers:splash"));
   * ```
   */
  // TODO: The typing for this can be refined further once i18next type safety is added
  toHaveShownMessage<T extends string>(expectedMessage: IsStringLiteral<T> extends true ? never : T): R;

  /**
   * Check whether the currently-running {@linkcode Phase} is of the given type.
   * @param expectedPhase - The {@linkcode PhaseString | name} of the `Phase` that should be running
   */
  toBeAtPhase(expectedPhase: PhaseString): R;

  /**
   * Check whether the player currently has a given trainer item.
   * @param expectedItem - The {@linkcode TrainerItemId} to check
   * @param count - (Default `1`) The expected stack size of the item
   */
  toHaveTrainerItem(expectedItem: TrainerItemId, count?: number): void;
}

// #endregion GameManager Matchers

// #region Arena Matchers

declare class ArenaMatchers<R extends void | Promise<void>> implements MatchersBase<keyof ArenaMatchersCommon<R>, R> {
  common: ArenaMatchersCommon<R>;
  negative: ArenaMatchersNegative<R>;
  positive: ArenaMatchersPositive<R>;
}

interface ArenaMatchersCommon<R extends void | Promise<void>> {
  /**
   * Check whether the currently active {@linkcode Weather} is of the specified type.
   * @param expectedWeatherType - The {@linkcode WeatherType} that should be active
   */
  toHaveWeather(expectedWeatherType: WeatherType): R;

  /**
   * Check whether the currently active {@linkcode Terrain} is of the specified type.
   * @param expectedTerrainType - The {@linkcode TerrainType} that should be active
   */
  toHaveTerrain(expectedTerrainType: TerrainType): R;

  /**
   * Check whether the {@linkcode Arena} contains the given {@linkcode ArenaTag}.
   * @param expectedTag - A partially filled `ArenaTag` containing the desired properties to check
   */
  toHaveArenaTag<A extends ArenaTagType>(expectedTag: PartiallyFilledArenaTag<A>): R;
  /**
   * Check whether the current {@linkcode Arena} contains the given {@linkcode ArenaTag}.
   * @param expectedType - The {@linkcode ArenaTagType} of the desired tag
   * @param side - (Default {@linkcode ArenaTagSide.BOTH}) The {@linkcode ArenaTagSide | side(s) of the field} the tag should affect
   */
  toHaveArenaTag(expectedType: ArenaTagType, side?: ArenaTagSide): R;

  /**
   * Check whether the current {@linkcode Arena} contains a `PositionalTag` with the given properties.
   * @param expectedTag - A partially filled {@linkcode PositionalTag} containing the desired properties to check
   */
  toHavePositionalTag<P extends PositionalTagType>(expectedTag: PartiallyFilledPositionalTag<P>): R;
}

interface ArenaMatchersPositive<R extends void | Promise<void>> {
  /**
   * Check whether the current {@linkcode Arena} contains the given number of {@linkcode PositionalTag}s.
   * @param expectedType - The {@linkcode PositionalTagType} of the desired tag
   * @param count - (Default `1`) The number of instances of `expectedType` that should be active;
   * must be within the range `[1, 4]`
   * @remarks
   * If you want to check that a given tag is _not_ present on-field, use the negated form of this matcher instead.
   */
  toHavePositionalTag(expectedType: PositionalTagType, count?: IntClosedRange<1, 4>): R;
}
interface ArenaMatchersNegative<R extends void | Promise<void>> {
  /**
   * Check whether the current {@linkcode Arena} contains **no** copies of a given {@linkcode PositionalTag}.
   * @param expectedType - The {@linkcode PositionalTagType} of the tag whose absence is being checked
   */
  toHavePositionalTag(expectedType: PositionalTagType): R;
}

// #endregion Arena Matchers

// #region Pokemon Matchers

interface PokemonMatchers<R extends void | Promise<void>> {
  /**
   * Check whether a {@linkcode Pokemon} has applied the given {@linkcode HeldItem}.
   * Used during unit tests to ensure effects were applied correctly.
   * @param id - The {@linkcode HeldItemId} of the item being applied
   * @param effect - One of `item`'s applicable {@linkcode HeldItemEffect} whose application will be checked
   * @param options - A partially-filled parameters object used to query the arguments `item` was called with
   */
  toHaveAppliedItem<T extends ApplicableHeldItemIdEffect, E extends ExtractItemEffect<T>>(
    id: T,
    effect: E,
    options?: ToHaveAppliedItemOptions<E>,
  ): void;

  /**
   * Check whether a {@linkcode Pokemon}'s current typing includes the given types.
   * @param expectedTypes - The expected {@linkcode PokemonType}(s) to check against (single or array); must be non-empty
   * @param options - The {@linkcode ToHaveTypesOptions | options} passed to the matcher
   */
  // TODO: Ban passing a literal single-element array to the matcher for consistency
  toHaveTypes(expectedTypes: PokemonType | readonly [PokemonType, ...PokemonType[]], options?: ToHaveTypesOptions): R;

  /**
   * Check whether a {@linkcode Pokemon} has used a move matching the given criteria.
   * @param expectedMove - The {@linkcode MoveId} the Pokemon is expected to have used,
   * or a partially filled {@linkcode TurnMove} containing the desired properties to check
   * @param index - (Default `0`) The index of the move history entry to check, in order from most recent to least recent;
   * must be a non-negative integer
   * @see {@linkcode Pokemon.getLastXMoves}
   */
  toHaveUsedMove<I extends number>(
    expectedMove: MoveId | OneOther<TurnMove, "move">,
    index?: If<IsNumericLiteral<I>, NonNegativeInteger<I>, I>,
  ): R;

  /**
   * Check whether a {@linkcode Pokemon}'s effective stat equals a certain value.
   * @param stat - The {@linkcode EffectiveStat} to check
   * @param expectedValue - The expected value of `stat`; must be a non-negative integer
   * @param options - The {@linkcode GetEffectiveStatParams | options} passed to the matcher
   * @remarks
   * This checks the value after all stat value modifications have occured.
   * If you want to query the raw stat value **before** modifiers are applied, use {@linkcode Pokemon.getStat} instead.
   */
  // TODO: Rework into a "getStatMulti" function once better segregation of stat multipliers is achieved
  toHaveEffectiveStat<S extends number>(
    stat: EffectiveStat,
    expectedValue: If<IsNumericLiteral<S>, NonNegativeInteger<S>, S>,
    options?: AtLeastOne<GetEffectiveStatParams>,
  ): R;

  /**
   * Check whether a {@linkcode Pokemon} has a specific non-volatile status effect.
   * @param expectedStatusEffect - The {@linkcode StatusEffect} the Pokemon is expected to have,
   * or a partially filled {@linkcode Status} object containing the desired properties to check
   */
  toHaveStatusEffect(expectedStatusEffect: StatusEffect | PartiallyFilledStatus): R;

  /**
   * Check whether a {@linkcode Pokemon} has a specific stat stage.
   * @param stat - The desired {@linkcode BattleStat} to check
   * @param expectedStage - The {@linkcode StatStage | stage} that `stat` is expected to have reached;
   * must be within the interval `[-6, 6]`
   * @throws {Error}
   * Fails test if `expectedStage` is out of legal bounds.
   */
  toHaveStatStage(stat: BattleStat, expectedStage: StatStage): R;

  /**
   * Check whether a {@linkcode Pokemon} has a {@linkcode BattlerTag} with the given properties.
   * @param expectedTag - A partially filled `BattlerTag` containing the desired properties to check
   */
  toHaveBattlerTag<B extends BattlerTagType>(expectedTag: PartiallyFilledBattlerTag<B>): R;
  /**
   * Check whether a {@linkcode Pokemon} has the given {@linkcode BattlerTag}.
   * @param expectedTag - The `BattlerTag` that the Pokemon is expected to possess
   */
  toHaveBattlerTag<B extends BattlerTagType>(expectedTag: BattlerTagTypeMap[B]): R;
  /**
   * Check whether a {@linkcode Pokemon} has a {@linkcode BattlerTag} of the given type.
   * @param expectedType - The {@linkcode BattlerTagType} that should be present
   */
  toHaveBattlerTag(expectedType: BattlerTagType): R;

  /**
   * Check whether a {@linkcode Pokemon} has applied a specific {@linkcode AbilityId}.
   * @param expectedAbilityId - The `AbilityId` that should have been applied
   */
  // TODO: Naming this `toHaveAppliedAbility` would make more sense
  toHaveAbilityApplied(expectedAbilityId: AbilityId): R;

  /**
   * Check whether a {@linkcode Pokemon} has a specific amount of HP.
   * @param expectedHp - The amount of {@linkcode Stat.HP | HP} the Pokemon should have
   */
  toHaveHp<H extends number>(expectedHp: IntLiteral<H>): R;
  /**
   * Check whether a {@linkcode Pokemon} has a specific amount of HP.
   * @param expectedHp - The amount of {@linkcode Stat.HP | HP} the Pokemon should have
   * @param options - The {@linkcode ToHaveHpOptions | options} for the matcher;
   * should be omitted if `expectedHp` is already an integer
   */
  toHaveHp<H extends number>(expectedHp: NonNumericLiteral<H>, options?: ToHaveHpOptions): R;

  /**
   * Check whether a {@linkcode Pokemon} has taken a specific amount of damage.
   * @param expectedDamageTaken - The amount of damage that should have been taken
   */
  // TODO: Consider renaming to "toHaveLostHp"
  toHaveTakenDamage<D extends number>(expectedDamageTaken: IntLiteral<D>): R;
  /**
   * Check whether a {@linkcode Pokemon} has taken a specific amount of damage.
   * @param expectedDamageTaken - The amount of damage that should have been taken
   * @param roundDown - (Default `true`) Whether to round down `expectedDamageTaken` with {@linkcode toDmgValue};
   * should be omitted if `expectedDamageTaken` is already an integer
   */
  toHaveTakenDamage<D extends number>(expectedDamageTaken: NonNumericLiteral<D>, roundDown?: false): R;

  /**
   * Check whether a {@linkcode Pokemon} is currently fainted.
   * @remarks
   * When checking whether an enemy wild Pokemon is fainted, one must store a reference to it in a variable _before_ the fainting effect occurs.
   * Otherwise, the Pokemon will be removed from the field and garbage collected.
   * @see {@linkcode Pokemon.isFainted}
   */
  toHaveFainted(): R;

  /**
   * Check whether a {@linkcode Pokemon} is at full HP.
   */
  toHaveFullHp(): R;

  /**
   * Check whether a {@linkcode Pokemon} has consumed the given amount of PP for one of its moves.
   * @param moveId - The {@linkcode MoveId} corresponding to the {@linkcode PokemonMove} that should have consumed PP
   * @param ppUsed - The amount of PP that should have been consumed,
   * or `all` to indicate the move should be _out_ of PP
   * @throws {Error}
   * Fails test if the Pokemon's moveset has been set via {@linkcode activeOverrides.MOVESET_OVERRIDE}/{@linkcode activeOverrides.ENEMY_MOVESET_OVERRIDE}
   * or does not contain exactly one copy of `moveId`.
   */
  toHaveUsedPP<P extends number | "all">(moveId: MoveId, ppUsed: If<IsNumericLiteral<P>, Integer<P>, P>): R;

  /**
   * Check whether a {@linkcode Pokemon} has a given held item.
   * @param received - The object to check. Should be a {@linkcode Pokemon}
   * @param expectedId - The {@linkcode HeldItemId} or {@linkcode HeldItemCategoryId} to check
   * @param count - (Default `1`) The number of items that should be present
   */
  toHaveHeldItem(expectedId: HeldItemId | HeldItemCategoryId, count?: number): void;
  /**
   * Check whether a {@linkcode Pokemon} has a given held item.
   * @param received - The object to check. Should be a {@linkcode Pokemon}
   * @param expectedSpecs - A partially-filled {@linkcode HeldItemSpecs} containing the desired values
   */
  toHaveHeldItem(expectedSpecs: ExpectedHeldItemType): void;
}

// #endregion Pokemon Matchers

// biome-ignore lint/complexity/noUselessEmptyExport: Prevents exporting internal types (cf. https://github.com/microsoft/TypeScript/issues/57764)
export {};
