import { getPokemonNameWithAffix } from "#app/messages";
import { allMoves } from "#data/data-lists";
import { AbilityId } from "#enums/ability-id";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { ArenaTagType } from "#enums/arena-tag-type";
import { BattlerIndex } from "#enums/battler-index";
import { MoveId } from "#enums/move-id";
import { MoveResult } from "#enums/move-result";
import { MoveUseMode } from "#enums/move-use-mode";
import { SpeciesId } from "#enums/species-id";
import { GameManager } from "#test/framework/game-manager";
import i18next from "i18next";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

describe("Arena - Gravity", () => {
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
      .battleStyle("single")
      .ability(AbilityId.UNNERVE)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemySpecies(SpeciesId.FLETCHLING)
      .enemyLevel(5);
  });

  // Reference: https://bulbapedia.bulbagarden.net/wiki/Gravity_(move)

  it("should multiply all non-OHKO move accuracy by 1.67x", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const accSpy = vi.spyOn(allMoves[MoveId.TACKLE], "calculateBattleAccuracy");

    game.move.use(MoveId.GRAVITY);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);
    await game.move.forceEnemyMove(MoveId.TACKLE);
    await game.toEndOfTurn();

    expect(game).toHaveArenaTag({ tagType: ArenaTagType.GRAVITY, side: ArenaTagSide.BOTH, turnCount: 4 });
    expect(accSpy).toHaveLastReturnedWith(allMoves[MoveId.TACKLE].accuracy * 1.67);
  });

  it("should not affect OHKO move accuracy", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const accSpy = vi.spyOn(allMoves[MoveId.FISSURE], "calculateBattleAccuracy");
    game.move.use(MoveId.GRAVITY);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);
    await game.move.forceEnemyMove(MoveId.FISSURE);
    await game.toEndOfTurn();

    expect(game).toHaveArenaTag(ArenaTagType.GRAVITY);
    expect(accSpy).toHaveLastReturnedWith(allMoves[MoveId.FISSURE].accuracy);
  });

  it("should forcibly ground all Pokemon for the duration of the effect", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    expect(player.isGrounded()).toBe(true);
    expect(enemy.isGrounded()).toBe(false);

    game.move.use(MoveId.GRAVITY);
    await game.toEndOfTurn();

    expect(game).toHaveArenaTag(ArenaTagType.GRAVITY);
    expect(player.isGrounded()).toBe(true);
    expect(enemy.isGrounded()).toBe(true);
    expect(enemy["isForciblyGrounded"]()).toBe(true);
  });

  it("should cancel applicable moves (including follow-ups) when set mid-turn", async () => {
    game.override.battleStyle("double");
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    game.move.use(MoveId.GRAVITY);
    await game.move.forceEnemyMove(MoveId.METRONOME);
    game.move.forceMetronomeMove(MoveId.SPLASH);
    await game.move.forceEnemyMove(MoveId.MAGNET_RISE);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY, BattlerIndex.ENEMY_2]);
    await game.toEndOfTurn();

    const [enemy1, enemy2] = game.scene.getEnemyField();
    expect(enemy1).toHaveUsedMove({
      move: MoveId.NONE,
      useMode: MoveUseMode.FOLLOW_UP,
      result: MoveResult.FAIL,
    });
    expect(enemy2).toHaveUsedMove({ 
      move: MoveId.NONE,
      result: MoveResult.FAIL,
    });
    expect(game).toHaveShownMessage(
      i18next.t("battle:moveDisabledGravity", {
        pokemonNameWithAffix: getPokemonNameWithAffix(enemy1),
        moveName: allMoves[MoveId.SPLASH].name,
      }),
    );
    expect(game).toHaveShownMessage(
      i18next.t("battle:moveDisabledGravity", {
        pokemonNameWithAffix: getPokemonNameWithAffix(enemy2),
        moveName: allMoves[MoveId.MAGNET_RISE].name,
      }),
    );
  });

  // TODO: Make a test that hopefully doesn't stall out
  it.todo("should prevent affected moves from being selected");
});
