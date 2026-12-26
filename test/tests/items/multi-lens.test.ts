import { TerrainType } from "#data/terrain";
import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { Stat } from "#enums/stat";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

describe("Items - Multi Lens", () => {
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
      .moveset([MoveId.TACKLE, MoveId.TRAILBLAZE, MoveId.TACHYON_CUTTER, MoveId.FUTURE_SIGHT])
      .ability(AbilityId.BALL_FETCH)
      .passiveAbility(AbilityId.NO_GUARD)
      .startingHeldItems([{ name: "MULTI_LENS" }])
      .battleStyle("single")
      .criticalHits(false)
      .enemySpecies(SpeciesId.SNORLAX)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyMoveset(MoveId.SPLASH)
      .startingLevel(99) // Check for proper rounding on Seismic Toss damage reduction
      .enemyLevel(99);
  });

  it.each([
    { stackCount: 1, firstHitDamage: 0.75 },
    { stackCount: 2, firstHitDamage: 0.5 },
  ])(
    "$stackCount count: should deal {$firstHitDamage}x damage on the first hit, then hit $stackCount times for 0.25x",
    async ({ stackCount, firstHitDamage }) => {
      game.override.startingHeldItems([{ name: "MULTI_LENS", count: stackCount }]);

      await game.classicMode.startBattle(SpeciesId.MAGIKARP);

      const enemyPokemon = game.field.getEnemyPokemon();
      const spy = vi.spyOn(enemyPokemon, "getAttackDamage");
      vi.spyOn(enemyPokemon, "getBaseDamage").mockReturnValue(100);

      game.move.select(MoveId.TACKLE);
      game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);

      await game.phaseInterceptor.to("MoveEndPhase", false);
      const damageResults = spy.mock.results.map(result => result.value?.damage);

      expect(damageResults).toHaveLength(1 + stackCount);
      expect(damageResults[0]).toBe(firstHitDamage * 100);
      damageResults.slice(1).forEach(dmg => expect(dmg).toBe(25));
    },
  );

  it("should stack additively with Parental Bond", async () => {
    game.override.ability(AbilityId.PARENTAL_BOND);

    await game.classicMode.startBattle(SpeciesId.MAGIKARP);

    const playerPokemon = game.field.getPlayerPokemon();

    game.move.select(MoveId.TACKLE);

    await game.phaseInterceptor.to("MoveEndPhase", false);
    expect(playerPokemon.turnData.hitCount).toBe(3);
  });

  it("should apply secondary effects on each hit", async () => {
    await game.classicMode.startBattle(SpeciesId.MAGIKARP);

    const playerPokemon = game.field.getPlayerPokemon();

    game.move.select(MoveId.TRAILBLAZE);

    await game.phaseInterceptor.to("BerryPhase", false);
    expect(playerPokemon).toHaveStatStage(Stat.SPD, 2);
  });

  it("should not enhance multi-hit moves", async () => {
    await game.classicMode.startBattle(SpeciesId.MAGIKARP);

    const playerPokemon = game.field.getPlayerPokemon();

    game.move.select(MoveId.TACHYON_CUTTER);

    await game.phaseInterceptor.to("BerryPhase", false);
    expect(playerPokemon.turnData.hitCount).toBe(2);
  });

  it("should enhance multi-target moves", async () => {
    game.override.battleStyle("double").moveset([MoveId.SWIFT, MoveId.SPLASH]);

    await game.classicMode.startBattle(SpeciesId.MAGIKARP, SpeciesId.FEEBAS);

    const magikarp = game.field.getPlayerPokemon();

    game.move.select(MoveId.SWIFT, 0);
    game.move.select(MoveId.SPLASH, 1);

    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.PLAYER_2, BattlerIndex.ENEMY, BattlerIndex.ENEMY_2]);

    await game.phaseInterceptor.to("MoveEndPhase", false);

    expect(magikarp.turnData.hitCount).toBe(2);
  });

  it("should only repeat a spread move against targets hit by the first strike", async () => {
    game.override
      .battleStyle("double")
      .passiveAbility(AbilityId.BALL_FETCH) // No Guard would bypass the forced miss.
      .moveset([MoveId.WILDBOLT_STORM, MoveId.SPLASH]);

    await game.classicMode.startBattle(SpeciesId.MAGIKARP, SpeciesId.FEEBAS);
    const [missedTarget, hitTarget] = game.scene.getEnemyField();

    game.move.select(MoveId.WILDBOLT_STORM);
    game.move.select(MoveId.SPLASH, BattlerIndex.PLAYER_2);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.PLAYER_2, BattlerIndex.ENEMY, BattlerIndex.ENEMY_2]);

    await game.move.forceHit();
    await game.move.forceMiss(true);
    await game.phaseInterceptor.to("MoveEffectPhase");
    expect(missedTarget).toHaveFullHp();
    expect(hitTarget.turnData.attacksReceived).toHaveLength(1);

    await game.phaseInterceptor.to("MoveEndPhase", false);
    expect(hitTarget.turnData.attacksReceived).toHaveLength(2);
    expect(missedTarget).toHaveFullHp();
  });

  async function setupExpandingForceAndInstruct(): Promise<void> {
    game.override
      .battleStyle("double")
      .startingTerrain(TerrainType.PSYCHIC)
      .passiveAbility(AbilityId.BALL_FETCH)
      .moveset([MoveId.EXPANDING_FORCE, MoveId.INSTRUCT]);

    await game.classicMode.startBattle(SpeciesId.MAGIKARP, SpeciesId.FEEBAS);

    game.move.select(MoveId.EXPANDING_FORCE);
    game.move.select(MoveId.INSTRUCT, BattlerIndex.PLAYER_2, BattlerIndex.PLAYER);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.PLAYER_2, BattlerIndex.ENEMY, BattlerIndex.ENEMY_2]);
  }

  it("should hit both opponents when Instruct repeats Expanding Force after a miss", async () => {
    await setupExpandingForceAndInstruct();
    const [missedTarget, hitTarget] = game.scene.getEnemyField();

    await game.move.forceMiss(true);
    await game.phaseInterceptor.to("MoveEndPhase", false);
    expect(missedTarget.turnData.attacksReceived).toHaveLength(0);
    expect(hitTarget.turnData.attacksReceived).toHaveLength(2);

    // Instruct uses the targets recorded for the original Expanding Force.
    await game.phaseInterceptor.to("TurnEndPhase", false);
    expect(missedTarget.turnData.attacksReceived).toHaveLength(2);
    expect(hitTarget.turnData.attacksReceived).toHaveLength(4);
  });

  it("should preserve the original targets when the instructed Expanding Force misses", async () => {
    await setupExpandingForceAndInstruct();
    const attacker = game.field.getPlayerPokemon();
    const [missedTarget, hitTarget] = game.scene.getEnemyField();

    await game.phaseInterceptor.to("MoveEndPhase");
    expect(missedTarget.turnData.attacksReceived).toHaveLength(2);
    expect(hitTarget.turnData.attacksReceived).toHaveLength(2);

    // Let Instruct queue the repeat before forcing it to miss the first opponent.
    await game.phaseInterceptor.to("MoveEffectPhase");
    await game.move.forceMiss(true);
    await game.phaseInterceptor.to("TurnEndPhase", false);
    expect(missedTarget.turnData.attacksReceived).toHaveLength(2);
    expect(hitTarget.turnData.attacksReceived).toHaveLength(4);
    expect(attacker).toHaveUsedMove(
      { move: MoveId.EXPANDING_FORCE, targets: [BattlerIndex.ENEMY, BattlerIndex.ENEMY_2] },
      1,
    );
  });

  it("should enhance fixed-damage moves while also applying damage reduction", async () => {
    game.override.startingHeldItems([{ name: "MULTI_LENS", count: 1 }]).moveset(MoveId.SEISMIC_TOSS);

    await game.classicMode.startBattle(SpeciesId.MAGIKARP);

    const playerPokemon = game.field.getPlayerPokemon();
    const enemyPokemon = game.field.getEnemyPokemon();
    const spy = vi.spyOn(enemyPokemon, "getAttackDamage");

    game.move.select(MoveId.SEISMIC_TOSS);
    game.setTurnOrder([BattlerIndex.PLAYER, BattlerIndex.ENEMY]);

    await game.phaseInterceptor.to("MoveEndPhase", false);
    const damageResults = spy.mock.results.map(result => result.value?.damage);

    expect(damageResults).toHaveLength(2);
    expect(damageResults[0]).toBe(Math.floor(playerPokemon.level * 0.75));
    expect(damageResults[1]).toBe(Math.floor(playerPokemon.level * 0.25));
  });

  it.each([1, 2])("should result in original damage for HP-cutting attacks with %d lenses", async lensCount => {
    game.override
      .startingHeldItems([{ name: "MULTI_LENS", count: lensCount }])
      .enemyLevel(1000)
      .enemySpecies(SpeciesId.BLISSEY); // allows for unrealistically high levels of accuracy
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const blissey = game.field.getEnemyPokemon();

    game.move.use(MoveId.SUPER_FANG);
    await game.toEndOfTurn();

    expect(blissey.getHpRatio()).toBeCloseTo(0.5, 5);
  });

  it("should result in original damage for HP-cutting attacks with 2 lenses + Parental Bond", async () => {
    game.override
      .startingHeldItems([{ name: "MULTI_LENS", count: 2 }])
      .ability(AbilityId.PARENTAL_BOND)
      .enemyLevel(1000)
      .enemySpecies(SpeciesId.BLISSEY); // allows for unrealistically high levels of accuracy

    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const blissey = game.field.getEnemyPokemon();

    game.move.use(MoveId.SUPER_FANG);
    await game.toEndOfTurn();

    expect(blissey.getHpRatio()).toBeCloseTo(0.25, 5);
  });

  it("should not allow Future Sight to hit infinitely many times if the user switches out", async () => {
    game.override.enemyLevel(1000);
    await game.classicMode.startBattle(SpeciesId.BULBASAUR, SpeciesId.CHARMANDER, SpeciesId.SQUIRTLE);

    const enemyPokemon = game.field.getEnemyPokemon();
    vi.spyOn(enemyPokemon, "damageAndUpdate");

    game.move.select(MoveId.FUTURE_SIGHT);
    await game.toNextTurn();

    game.doSwitchPokemon(1);
    await game.toNextTurn();

    game.doSwitchPokemon(2);
    await game.toNextTurn();

    // TODO: Update hit count to 1 once Future Sight is fixed to not activate held items if user is off the field
    expect(enemyPokemon.damageAndUpdate).toHaveBeenCalledTimes(2);
  });
});
