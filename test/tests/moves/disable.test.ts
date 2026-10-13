import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { BattlerTagType } from "#enums/battler-tag-type";
import { MoveId } from "#enums/move-id";
import { MoveResult } from "#enums/move-result";
import { MoveUseMode } from "#enums/move-use-mode";
import { SpeciesId } from "#enums/species-id";
import { Stat } from "#enums/stat";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Moves - Disable", () => {
  let phaserGame: Phaser.Game;
  let game: GameManager;

  beforeAll(() => {
    phaserGame = new Phaser.Game({
      type: Phaser.HEADLESS,
    });
  });

  beforeEach(async () => {
    game = new GameManager(phaserGame);
    game.override
      .battleStyle("single")
      .ability(AbilityId.BALL_FETCH)
      .enemyAbility(AbilityId.BALL_FETCH)
      .moveset([MoveId.DISABLE, MoveId.SPLASH])
      .enemyMoveset(MoveId.SPLASH)
      .enemySpecies(SpeciesId.SHUCKLE);
  });

  it("should restrict the last move used", async () => {
    await game.classicMode.startBattle(SpeciesId.PIKACHU);

    const enemyMon = game.field.getEnemyPokemon();

    game.move.select(MoveId.SPLASH);
    await game.move.forceEnemyMove(MoveId.GROWL);
    await game.toNextTurn();

    game.move.select(MoveId.DISABLE);
    await game.move.forceEnemyMove(MoveId.SPLASH);
    game.setTurnOrder([BattlerIndex.ENEMY, BattlerIndex.PLAYER]);
    await game.toNextTurn();

    expect(enemyMon.getLastXMoves(-1)).toHaveLength(2);
    expect(enemyMon.hasRestrictingTag(MoveId.SPLASH)).toBe(true);
    expect(enemyMon.hasRestrictingTag(MoveId.GROWL)).toBe(false);
  });

  it("should fail if enemy has no move history", async () => {
    await game.classicMode.startBattle(SpeciesId.PIKACHU);

    const playerMon = game.field.getPlayerPokemon();
    const enemyMon = game.field.getEnemyPokemon();

    game.move.select(MoveId.DISABLE);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);
    await game.toNextTurn();

    expect(playerMon).toHaveUsedMove({ move: MoveId.DISABLE, result: MoveResult.FAIL });
    expect(enemyMon.hasRestrictingTag(MoveId.SPLASH)).toBe(false);
  });

  it("causes STRUGGLE if all usable moves are disabled", async () => {
    await game.classicMode.startBattle(SpeciesId.PIKACHU);

    const enemyMon = game.field.getEnemyPokemon();

    game.move.select(MoveId.DISABLE);
    game.setTurnOrder([BattlerIndex.ENEMY, BattlerIndex.PLAYER]);
    await game.toNextTurn();

    game.move.select(MoveId.SPLASH);
    await game.toNextTurn();

    const enemyHistory = enemyMon.getLastXMoves(-1);
    expect(enemyHistory).toHaveLength(2);
    expect(enemyHistory.map(m => m.move)).toEqual([MoveId.STRUGGLE, MoveId.SPLASH]);
  });

  it("should fail if it would otherwise disable struggle", async () => {
    await game.classicMode.startBattle(SpeciesId.PIKACHU);

    const playerMon = game.field.getPlayerPokemon();
    const enemyMon = game.field.getEnemyPokemon();

    game.move.select(MoveId.DISABLE);
    await game.move.forceEnemyMove(MoveId.STRUGGLE);
    game.setTurnOrder([BattlerIndex.ENEMY, BattlerIndex.PLAYER]);
    await game.toNextTurn();

    expect(playerMon).toHaveUsedMove({ move: MoveId.DISABLE, result: MoveResult.FAIL });
    expect(enemyMon).toHaveUsedMove(MoveId.STRUGGLE);
    expect(enemyMon.hasRestrictingTag(MoveId.STRUGGLE)).toBe(false);
  });

  it("should interrupt target's move if used first", async () => {
    await game.classicMode.startBattle(SpeciesId.PIKACHU);

    const enemyMon = game.field.getEnemyPokemon();
    // add splash to enemy move history
    enemyMon.pushMoveHistory({
      move: MoveId.SPLASH,
      targets: [BattlerIndex.ENEMY],
      useMode: MoveUseMode.NORMAL,
    });

    game.move.select(MoveId.DISABLE);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);
    await game.toNextTurn();

    const enemyHistory = enemyMon.getLastXMoves(-1);
    expect(enemyHistory).toHaveLength(2);
    expect(enemyHistory[0].result).toBe(MoveResult.FAIL);
  });

  it.each([
    { name: "Solar Beam", moveId: MoveId.SOLAR_BEAM },
    { name: "Fly", moveId: MoveId.FLY },
  ])("should cancel $name mid-charge and make it charge again once it is usable", async ({ moveId }) => {
    // No Guard allows Disable to hit semi-invulnerable targets
    game.override.enemyAbility(AbilityId.NO_GUARD);
    await game.classicMode.startBattle(SpeciesId.PIKACHU);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();

    game.move.use(moveId);
    await game.move.forceEnemyMove(MoveId.DISABLE);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);
    await game.toNextTurn();

    expect(player.hasRestrictingTag(moveId)).toBe(true);
    expect(player).not.toHaveBattlerTag(BattlerTagType.CHARGING);
    expect(player).not.toHaveBattlerTag(BattlerTagType.FLYING);
    expect(player.getMoveQueue()).toHaveLength(0);

    player.removeTag(BattlerTagType.DISABLED);
    game.move.use(moveId);
    await game.move.forceEnemyMove(MoveId.SPLASH);
    await game.toEndOfTurn();

    expect(player).toHaveUsedMove({ move: moveId, result: MoveResult.OTHER });
    expect(player).toHaveBattlerTag(BattlerTagType.CHARGING);
    expect(enemy).toHaveFullHp();
  });

  it.each([
    { name: "Nature Power", moveId: MoveId.NATURE_POWER },
    { name: "Mirror Move", moveId: MoveId.MIRROR_MOVE },
    { name: "Copycat", moveId: MoveId.COPYCAT },
    { name: "Metronome", moveId: MoveId.METRONOME },
  ])("should ignore virtual moves called by $name", async ({ moveId }) => {
    game.move.forceMetronomeMove(MoveId.ABSORB);
    await game.classicMode.startBattle(SpeciesId.PIKACHU);

    const playerMon = game.field.getPlayerPokemon();
    playerMon.pushMoveHistory({ move: MoveId.SPLASH, targets: [BattlerIndex.ENEMY], useMode: MoveUseMode.NORMAL });
    game.scene.currentBattle.lastMove = MoveId.SPLASH;

    game.move.select(MoveId.DISABLE);
    await game.move.forceEnemyMove(moveId);
    game.setTurnOrder([BattlerIndex.ENEMY, BattlerIndex.PLAYER]);
    await game.toNextTurn();

    const enemyMon = game.field.getEnemyPokemon();
    expect(enemyMon.hasRestrictingTag(moveId), `calling move ${MoveId[moveId]} was not disabled`).toBe(true);
    expect(enemyMon.getLastXMoves(-1)).toHaveLength(2);
    const calledMove = enemyMon.getLastXMoves()[0].move;
    expect(
      enemyMon.hasRestrictingTag(calledMove),
      `called move ${MoveId[calledMove]} (from ${MoveId[moveId]}) was incorrectly disabled`,
    ).toBe(false);
  });

  it("should ignore dancer copied moves, even if also in moveset", async () => {
    game.override
      .enemyAbility(AbilityId.DANCER)
      .moveset([MoveId.DISABLE, MoveId.SWORDS_DANCE])
      .enemyMoveset([MoveId.SPLASH, MoveId.SWORDS_DANCE]);
    await game.classicMode.startBattle(SpeciesId.PIKACHU);

    game.move.select(MoveId.SWORDS_DANCE);
    await game.move.selectEnemyMove(MoveId.SPLASH);
    game.setTurnOrder([BattlerIndex.ENEMY, BattlerIndex.PLAYER]);
    await game.toNextTurn();

    game.move.select(MoveId.DISABLE);
    await game.move.selectEnemyMove(MoveId.SWORDS_DANCE);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);
    await game.toNextTurn();

    // Dancer-induced Swords Dance was ignored in favor of splash,
    // leaving the subsequent _normal_ swords dance free to work as normal
    const shuckle = game.field.getEnemyPokemon();
    expect.soft(shuckle.hasRestrictingTag(MoveId.SPLASH)).toBe(true);
    expect.soft(shuckle.hasRestrictingTag(MoveId.SWORDS_DANCE)).toBe(false);
    expect(shuckle).toHaveUsedMove({ move: MoveId.SWORDS_DANCE, result: MoveResult.SUCCESS });
    expect(shuckle).toHaveStatStage(Stat.ATK, 4);
  });
});
