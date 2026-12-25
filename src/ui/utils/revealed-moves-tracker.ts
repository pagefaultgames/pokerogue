import { MoveId } from "#enums/move-id";
import type { Pokemon } from "#field/pokemon";
import { isBetween } from "#utils/common";
import type { TupleOf } from "type-fest";

export interface MoveslotInfo {
  readonly moveId: MoveId;
  readonly ppUsed: number;
  readonly maxPp: number;
}

/**
 * A sparse array tracking information about a {@linkcode Pokemon}'s revealed moves. \
 * Entries that are `undefined` indicate moves which have not been used yet.
 */
export type MoveslotInfoTuple = Partial<TupleOf<4, MoveslotInfo>>;

/** All valid 0-indexed move slot positions. */
export const MOVE_SLOT_INDICES = [0, 1, 2, 3] as const;

export type MoveRevealScope = "permanent" | "temporary" | "both";

export class RevealedMovesTracker {
  private readonly moveInfo: MoveslotInfoTuple = [];
  private tempMoveInfo: MoveslotInfoTuple = [];

  /**
   * @returns The {@linkcode MoveslotInfo} at the given index, or `undefined` if it's untracked.
   */
  public getInfo(slotIndex: number): MoveslotInfo | undefined {
    return this.tempMoveInfo[slotIndex] ?? this.moveInfo[slotIndex];
  }

  /**
   * Reveal a single move slot's info, or update an existing one.
   */
  public revealMove(slotIndex: number, info: MoveslotInfo, scope: MoveRevealScope): void {
    if (
      !isBetween(slotIndex, 0, MOVE_SLOT_INDICES.length - 1)
      || info.moveId === MoveId.STRUGGLE
      || info.moveId === MoveId.NONE
    ) {
      return;
    }

    if (scope === "permanent" || scope === "both") {
      this.moveInfo[slotIndex] = info;
    }
    if (scope === "temporary" || scope === "both") {
      this.tempMoveInfo[slotIndex] = info;
    }
  }

  /**
   * Reset the PP used counts of all already-revealed moveset slots, without revealing unknown moves.
   */
  public restorePp(): void {
    for (const slotIndex of MOVE_SLOT_INDICES) {
      if (this.tempMoveInfo[slotIndex]) {
        this.tempMoveInfo[slotIndex] = { ...this.tempMoveInfo[slotIndex], ppUsed: 0 };
      } else if (this.moveInfo[slotIndex]) {
        this.moveInfo[slotIndex] = { ...this.moveInfo[slotIndex], ppUsed: 0 };
      }
    }
  }

  /**
   * Reset the tracker's temporary move info.
   */
  public resetTemp(): void {
    this.tempMoveInfo = [];
  }
}
