import { TrainerItemId } from "#enums/trainer-item-id";
import type { GameManager } from "#test/framework/game-manager";
import { getEnumStr } from "#test/utils/string-utils";
import { isGameManagerInstance, receivedStr } from "#test/utils/test-utils";
import type { MatcherState, SyncExpectationResult } from "@vitest/expect";

/**
 * Matcher that checks if the player currently has the given trainer item.
 * @param received - The object to check. Should be the current {@linkcode GameManager}
 * @param expectedItem - The {@linkcode TrainerItemId} to check
 * @param count - (Default `1`) The expected stack size of the item
 * @returns Whether the matcher passed
 */
export function toHaveTrainerItem(
  this: MatcherState,
  received: unknown,
  expectedItem: TrainerItemId,
  count = 1,
): SyncExpectationResult {
  if (!isGameManagerInstance(received)) {
    return {
      pass: this.isNot,
      message: () => `Expected to receive a GameManager, but got ${receivedStr(received)}!`,
    };
  }

  const itemStr = getEnumStr(TrainerItemId, expectedItem, { base: 16 });
  const actualCount = received.scene.trainerItems.getStackCount(expectedItem);
  const pass = actualCount === count;

  return {
    pass,
    message: () =>
      pass
        ? `Expected the player to NOT have ${count} of ${itemStr}, but they did!`
        : `Expected the player to have ${count} of ${itemStr}, but got ${actualCount} instead!`,
    expected: count,
    actual: actualCount,
  };
}
