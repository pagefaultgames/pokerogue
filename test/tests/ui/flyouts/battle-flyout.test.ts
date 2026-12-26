/*
 * SPDX-FileCopyrightText: 2026 Pagefault Games
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import type { EnemyPokemon, Pokemon } from "#field/pokemon";
import { PokemonMove } from "#moves/pokemon-move";
import { GameManager } from "#test/framework/game-manager";
import type { TupleRange } from "#types/type-helpers";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

function getFlyoutTexts(enemy: EnemyPokemon): string[] {
  const flyout = enemy["battleInfo"]["flyoutMenu"];
  return flyout["flyoutText"].map(t => t.text);
}

/** Set a Pokemon's moveset without using overrides (breaks object identity) or `changeMoveset` (updates the very flyout we are testing). */
function setMoveset(p: Pokemon, moveIds: TupleRange<1, 4, MoveId>): void {
  p.moveset = moveIds.map(id => new PokemonMove(id));
}

describe("UI - Battle Flyout", () => {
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
      .enemySpecies(SpeciesId.FEEBAS)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyLevel(50)
      .startingLevel(50);
  });

  it("should reveal an enemy move with its PP count when used", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemy = game.field.getEnemyPokemon();
    setMoveset(enemy, [MoveId.TACKLE, MoveId.GROWL]);

    expect(getFlyoutTexts(enemy)).toEqual(["???", "???", "???", "???"]);

    game.move.use(MoveId.SPLASH);
    await game.move.selectEnemyMove(MoveId.TACKLE);
    await game.toEndOfTurn();

    expect(getFlyoutTexts(enemy)).toEqual(["Tackle  34/35", "???", "???", "???"]);
  });

  it("should support max PP increases", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemy = game.field.getEnemyPokemon();
    setMoveset(enemy, [MoveId.TACKLE]);
    enemy.moveset[0].ppUp = 3;
    expect(enemy.moveset[0].getMovePp()).toBe(56);

    game.move.use(MoveId.SPLASH);
    await game.toEndOfTurn();

    expect(getFlyoutTexts(enemy)[0]).toContain("55/56");
  });

  it("should show a Mimicked move temporarily and restore permanent slots on switch-out", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemy = game.field.getEnemyPokemon();
    setMoveset(enemy, [MoveId.MIMIC, MoveId.GROWL]);

    game.move.use(MoveId.SPLASH);
    await game.move.forceEnemyMove(MoveId.MIMIC);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);
    await game.toEndOfTurn();

    expect(getFlyoutTexts(enemy)).toEqual(["Splash  40/40", "???", "???", "???"]);

    enemy.resetSummonData();
    expect(getFlyoutTexts(enemy)).toEqual(["Mimic  9/10", "???", "???", "???"]);
  });

  it("should reveal the enemy's real moveset and PP when the player Transforms into it", async () => {
    await game.classicMode.startBattle(SpeciesId.DITTO);

    const enemy = game.field.getEnemyPokemon();
    setMoveset(enemy, [MoveId.TACKLE, MoveId.GROWL]);
    enemy.moveset[0].ppUsed = 1;

    game.move.use(MoveId.TRANSFORM);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);
    await game.phaseInterceptor.to("PokemonTransformPhase");

    expect(getFlyoutTexts(enemy)).toEqual(["Tackle  34/35", "Growl  40/40", "???", "???"]);
  });

  it("should show temporary copied 5-PP moves when an enemy Transforms into the player", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    setMoveset(player, [MoveId.SPLASH]);
    setMoveset(enemy, [MoveId.TRANSFORM, MoveId.TACKLE]);
    player.moveset[0].ppUp = 1;

    enemy.emitMoveReveal(enemy.moveset[1]);
    expect(getFlyoutTexts(enemy)).toEqual(["???", "Tackle  35/35", "???", "???"]);

    // Transform into player: copies Splash at 5/5 and masks permanent slot 1
    game.move.select(MoveId.SPLASH);
    game.scene.phaseManager.unshiftNew("PokemonTransformPhase", enemy.getBattlerIndex(), player.getBattlerIndex());
    await game.phaseInterceptor.to("PokemonTransformPhase");
    expect(getFlyoutTexts(enemy)).toEqual(["Splash  5/5", "???", "???", "???"]);

    // Switching out restores permanent slot 1
    enemy.resetSummonData();
    expect(getFlyoutTexts(enemy)).toEqual(["???", "Tackle  35/35", "???", "???"]);
  });

  it("should not leak an enemy ally's unseen moves when an enemy Transforms into its ally", async () => {
    game.override.battleStyle("double");
    await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.FEEBAS);

    const [enemy1, enemy2] = game.scene.getEnemyField();
    setMoveset(enemy1, [MoveId.TRANSFORM]);
    setMoveset(enemy2, [MoveId.TACKLE, MoveId.GROWL]);

    game.move.use(MoveId.SPLASH);
    game.scene.phaseManager.unshiftNew("PokemonTransformPhase", enemy1.getBattlerIndex(), enemy2.getBattlerIndex());
    await game.phaseInterceptor.to("PokemonTransformPhase");

    expect(getFlyoutTexts(enemy1)).toEqual(["???", "???", "???", "???"]);
  });

  it("should update PP counts of already-revealed moves without revealing unseen slots on full PP restoration", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemy = game.field.getEnemyPokemon();
    setMoveset(enemy, [MoveId.TACKLE, MoveId.GROWL]);

    game.move.use(MoveId.SPLASH);
    await game.move.forceEnemyMove(MoveId.TACKLE);
    await game.toEndOfTurn();

    expect(getFlyoutTexts(enemy)).toEqual(["Tackle  34/35", "???", "???", "???"]);

    game.scene.phaseManager.unshiftNew("PokemonHealPhase", enemy.getBattlerIndex(), 0, {
      showFullHpMessage: false,
      healStatus: false,
      fullRestorePP: true,
    });
    await game.toNextTurn();

    expect(getFlyoutTexts(enemy)).toEqual(["Tackle  35/35", "???", "???", "???"]);
  });
});
