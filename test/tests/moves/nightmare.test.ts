/*
 * SPDX-FileCopyrightText: 2024-2026 Pagefault Games
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { AbilityId } from "#enums/ability-id";
import { BattlerTagType } from "#enums/battler-tag-type";
import { MoveId } from "#enums/move-id";
import { MoveResult } from "#enums/move-result";
import { SpeciesId } from "#enums/species-id";
import { StatusEffect } from "#enums/status-effect";
import type { Pokemon } from "#field/pokemon";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Move - Nightmare", () => {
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

  it.each([
    {
      reason: "asleep",
      setup(p: Pokemon): void {
        p.doSetStatus(StatusEffect.SLEEP);
      },
    },
    {
      reason: "comatose",
      setup(p: Pokemon): void {
        game.field.mockAbility(p, AbilityId.COMATOSE);
      },
    },
  ])("should succeed if the target is $reason", async ({ setup }) => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    setup(enemy);

    game.move.use(MoveId.NIGHTMARE);
    await game.toEndOfTurn();

    expect(player).toHaveUsedMove({ move: MoveId.NIGHTMARE, result: MoveResult.SUCCESS });
    expect(enemy).toHaveBattlerTag(BattlerTagType.NIGHTMARE);
  });

  it("should fail if the target is not sleeping", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();

    game.move.use(MoveId.NIGHTMARE);
    await game.toEndOfTurn();

    expect(player).toHaveUsedMove({ move: MoveId.NIGHTMARE, result: MoveResult.FAIL });
    expect(enemy).not.toHaveBattlerTag(BattlerTagType.NIGHTMARE);
  });

  it("should remove the tag once the target wakes up", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemy = game.field.getEnemyPokemon();

    enemy.doSetStatus(StatusEffect.SLEEP);
    enemy.addTag(BattlerTagType.NIGHTMARE);

    enemy.clearStatus(false, false);

    expect(enemy).not.toHaveBattlerTag(BattlerTagType.NIGHTMARE);
  });

  // Tests for the tag dealing damage are at test/battler-tags/damage-over-time.test.ts
});
