import { allMoves } from "#data/data-lists";
import { AbilityId } from "#enums/ability-id";
import { ArenaTagSide } from "#enums/arena-tag-side";
import { ArenaTagType } from "#enums/arena-tag-type";
import { BattlerIndex } from "#enums/battler-index";
import { BattlerTagType } from "#enums/battler-tag-type";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { Stat } from "#enums/stat";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Abilities - Stalwart", () => {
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
      .ability(AbilityId.STALWART)
      .battleStyle("single")
      .criticalHits(false)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyMoveset(MoveId.SPLASH)
      .startingLevel(100)
      .enemyLevel(100);
  });

  it("should bypass the target's Substitute", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const feebas = game.field.getPlayerPokemon();
    const magikarp = game.field.getEnemyPokemon();
    magikarp.addTag(BattlerTagType.SUBSTITUTE, 1, MoveId.NONE, magikarp.id);

    game.move.use(MoveId.BREAKING_SWIPE);
    await game.toEndOfTurn();

    expect(feebas).toHaveAbilityApplied(AbilityId.STALWART);
    expect(magikarp).not.toHaveFullHp();
    expect(magikarp).toHaveStatStage(Stat.ATK, -1);
  });

  it("should not bypass Reflect", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const feebas = game.field.getPlayerPokemon();
    const magikarp = game.field.getEnemyPokemon();
    const damageWithoutReflect = magikarp.getAttackDamage({ source: feebas, move: allMoves[MoveId.TACKLE] }).damage;

    game.scene.arena.addTag(ArenaTagType.REFLECT, 1, MoveId.NONE, magikarp.id, ArenaTagSide.ENEMY, true);

    const damageWithReflect = magikarp.getAttackDamage({ source: feebas, move: allMoves[MoveId.TACKLE] }).damage;

    expect(damageWithReflect).toBeLessThan(damageWithoutReflect);
  });

  it("should bypass move redirection", async () => {
    game.override.battleStyle("double").enemyMoveset([MoveId.FOLLOW_ME, MoveId.SPLASH]);

    await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.FEEBAS);

    const enemyPokemon = game.scene.getEnemyField();

    game.move.use(MoveId.QUICK_ATTACK, 0, BattlerIndex.ENEMY);
    game.move.use(MoveId.QUICK_ATTACK, 1, BattlerIndex.ENEMY_2);

    await game.move.selectEnemyMove(MoveId.FOLLOW_ME);
    await game.move.selectEnemyMove(MoveId.SPLASH);

    await game.phaseInterceptor.to("TurnEndPhase", false);

    expect(enemyPokemon[0]).not.toHaveFullHp();
    expect(enemyPokemon[1]).not.toHaveFullHp();
  });
});
