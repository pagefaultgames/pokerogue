/**
 * Setup file for custom matchers.
 * Make sure to define the call signatures in `#test/@types/vitest.d.ts` too!
 * @module
 */

import { toBeAtPhase } from "#test/matchers/to-be-at-phase";
import { toEqualUnsorted } from "#test/matchers/to-equal-unsorted";
import { toHaveAbilityApplied } from "#test/matchers/to-have-ability-applied";
import { toHaveAppliedItem } from "#test/matchers/to-have-applied-item";
import { toHaveArenaTag } from "#test/matchers/to-have-arena-tag";
import { toHaveBattlerTag } from "#test/matchers/to-have-battler-tag";
import { toHaveEffectiveStat } from "#test/matchers/to-have-effective-stat";
import { toHaveFainted } from "#test/matchers/to-have-fainted";
import { toHaveFullHp } from "#test/matchers/to-have-full-hp";
import { toHaveHeldItem } from "#test/matchers/to-have-held-item";
import { toHaveHp } from "#test/matchers/to-have-hp";
import { toHaveKey } from "#test/matchers/to-have-key";
import { toHavePositionalTag } from "#test/matchers/to-have-positional-tag";
import { toHaveShownMessage } from "#test/matchers/to-have-shown-message";
import { toHaveStatStage } from "#test/matchers/to-have-stat-stage";
import { toHaveStatusEffect } from "#test/matchers/to-have-status-effect";
import { toHaveTakenDamage } from "#test/matchers/to-have-taken-damage";
import { toHaveTerrain } from "#test/matchers/to-have-terrain";
import { toHaveTrainerItem } from "#test/matchers/to-have-trainer-item";
import { toHaveTypes } from "#test/matchers/to-have-types";
import { toHaveUsedMove } from "#test/matchers/to-have-used-move";
import { toHaveUsedPP } from "#test/matchers/to-have-used-pp";
import { toHaveWeather } from "#test/matchers/to-have-weather";
import { expect } from "vitest";

expect.extend({
  toEqualUnsorted,
  toHaveKey,
  toHaveShownMessage,
  toBeAtPhase,
  toHaveWeather,
  toHaveTerrain,
  toHaveArenaTag,
  toHavePositionalTag,
  toHaveTypes,
  toHaveUsedMove,
  toHaveEffectiveStat,
  toHaveStatusEffect,
  toHaveStatStage,
  toHaveBattlerTag,
  toHaveAbilityApplied,
  toHaveHp,
  toHaveAppliedItem,
  toHaveTakenDamage,
  toHaveFullHp,
  toHaveFainted,
  toHaveUsedPP,
  toHaveHeldItem,
  toHaveTrainerItem,
});
