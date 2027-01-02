/*
 * SPDX-FileCopyrightText: 2026 Pagefault Games
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { MoveId } from "#enums/move-id";
import { MoveResult } from "#enums/move-result";
import { SpeciesId } from "#enums/species-id";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

describe("Phases - MoveEffectPhase", () => {
  let phaserGame: Phaser.Game;
  let game: GameManager;

  beforeAll(() => {
    phaserGame = new Phaser.Game({
      type: Phaser.HEADLESS,
    });
  });

  beforeEach(() => {
    game = new GameManager(phaserGame);
    game.override
      .ability(AbilityId.BALL_FETCH)
      .battleStyle("single")
      .criticalHits(false)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyMoveset(MoveId.SPLASH)
      .startingLevel(100)
      .enemyLevel(100);
  });

  it("should mark a move blocked by Protect as failed instead of missed", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const feebas = game.field.getPlayerPokemon();

    game.move.use(MoveId.TACKLE);
    await game.move.forceEnemyMove(MoveId.PROTECT);
    game.setTurnOrder([BattlerIndex.ENEMY, BattlerIndex.PLAYER]);
    await game.toEndOfTurn();

    expect(feebas).toHaveUsedMove({ move: MoveId.TACKLE, result: MoveResult.FAIL });
  });

  it("should mark a move with no effect on its target as failed instead of missed", async () => {
    game.override.enemySpecies(SpeciesId.GASTLY);
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const feebas = game.field.getPlayerPokemon();

    game.move.use(MoveId.TACKLE);
    await game.toEndOfTurn();

    expect(feebas).toHaveUsedMove({ move: MoveId.TACKLE, result: MoveResult.FAIL });
  });

  it("should mark a move as missed when every hit check misses", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const feebas = game.field.getPlayerPokemon();
    vi.spyOn(feebas, "getAccuracyMultiplier").mockReturnValue(0);

    game.move.use(MoveId.TACKLE);
    await game.toEndOfTurn();

    expect(feebas).toHaveUsedMove({ move: MoveId.TACKLE, result: MoveResult.MISS });
  });
});
