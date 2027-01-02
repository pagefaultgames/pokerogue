/*
 * SPDX-FileCopyrightText: 2026 Pagefault Games
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { MoveId } from "#enums/move-id";
import { MOVE_SLOT_INDICES, type MoveslotInfo, RevealedMovesTracker } from "#ui/revealed-moves-tracker";
import { beforeEach, describe, expect, it } from "vitest";

const move = (moveId: MoveId, ppUsed = 0, maxPp = 10): MoveslotInfo => ({
  moveId,
  ppUsed,
  maxPp,
});

describe("RevealedMovesTracker", () => {
  let tracker: RevealedMovesTracker;
  beforeEach(() => {
    tracker = new RevealedMovesTracker();
  });

  it("should start with all slots unrevealed", () => {
    for (const slot of MOVE_SLOT_INDICES) {
      expect(tracker.getInfo(slot)).toBeUndefined();
    }
  });

  it("should ignore Struggle, MoveId.NONE, and out-of-bounds slot indices", () => {
    tracker.revealMove(0, move(MoveId.STRUGGLE), "permanent");
    tracker.revealMove(1, move(MoveId.NONE), "permanent");
    tracker.revealMove(-1, move(MoveId.TACKLE), "permanent");
    tracker.revealMove(MOVE_SLOT_INDICES.length, move(MoveId.TACKLE), "permanent");

    for (const slot of MOVE_SLOT_INDICES) {
      expect(tracker.getInfo(slot)).toBeUndefined();
    }
  });

  it("should prefer temporary slots over permanent slots", () => {
    const tackle = move(MoveId.TACKLE, 2, 35);
    const surf = move(MoveId.SURF, 1, 5);

    tracker.revealMove(0, tackle, "permanent");
    tracker.revealMove(0, surf, "temporary");
    tracker.revealMove(1, move(MoveId.EMBER, 0, 5), "temporary");

    expect(tracker.getInfo(0)).toEqual(surf);
    expect(tracker.getInfo(1)).toEqual(move(MoveId.EMBER, 0, 5));

    tracker.resetTemp();

    expect(tracker.getInfo(0)).toEqual(tackle);
    expect(tracker.getInfo(1)).toBeUndefined();
  });

  it("should replace both layers when scope is 'both'", () => {
    tracker.revealMove(0, move(MoveId.MIMIC, 1, 10), "permanent");
    tracker.revealMove(0, move(MoveId.SKETCH, 0, 1), "temporary");

    const sketched = move(MoveId.FLAMETHROWER, 0, 15);
    tracker.revealMove(0, sketched, "both");

    expect(tracker.getInfo(0)).toEqual(sketched);

    // Persists after temporary moves are reset on switch-out
    tracker.resetTemp();
    expect(tracker.getInfo(0)).toEqual(sketched);
  });

  it("should restore PP only on already-revealed slots without revealing unknown ones", () => {
    tracker.revealMove(0, move(MoveId.TACKLE, 5, 35), "permanent");
    tracker.revealMove(1, move(MoveId.SURF, 3, 5), "temporary");

    tracker.restorePp();

    expect(tracker.getInfo(0)).toEqual(move(MoveId.TACKLE, 0, 35));
    expect(tracker.getInfo(1)).toEqual(move(MoveId.SURF, 0, 5));
    expect(tracker.getInfo(2)).toBeUndefined();
    expect(tracker.getInfo(3)).toBeUndefined();
  });

  it("masks permanent slots during replaceTempMoveset and restores them on resetTemp", () => {
    const tackle = move(MoveId.TACKLE, 1, 35);
    const iceBeam = move(MoveId.ICE_BEAM, 2, 10);

    tracker.revealMove(0, tackle, "permanent");
    tracker.revealMove(2, iceBeam, "permanent");

    // Transforming into a 1-move target hides permanent slot 2
    tracker.replaceTempMoveset([move(MoveId.SPLASH, 0, 5)]);
    expect(tracker.getInfo(0)).toEqual(move(MoveId.SPLASH, 0, 5));
    expect(tracker.getInfo(2)).toBeUndefined();

    // Transforming into an enemy ally (empty list) hides all permanent slots
    tracker.replaceTempMoveset([]);
    expect(tracker.getInfo(0)).toBeUndefined();
    expect(tracker.getInfo(2)).toBeUndefined();

    // Switching out restores permanent slots
    tracker.resetTemp();
    expect(tracker.getInfo(0)).toEqual(tackle);
    expect(tracker.getInfo(2)).toEqual(iceBeam);
  });
});
