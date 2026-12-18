import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { Stat } from "#enums/stat";
import { WeatherType } from "#enums/weather-type";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Abilities - Trace", () => {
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
      .ability(AbilityId.TRACE)
      .battleStyle("single")
      .criticalHits(false)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyMoveset(MoveId.SPLASH);
  });

  it("should copy the opponent's ability", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    expect(game.field.getPlayerPokemon().getAbility().id).toBe(AbilityId.BALL_FETCH);
  });

  it("should activate a copied post-summon ability", async () => {
    game.override.enemyAbility(AbilityId.INTIMIDATE);
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    expect(game.field.getEnemyPokemon().getStatStage(Stat.ATK)).toBe(-1);
  });

  // https://github.com/pagefaultgames/pokerogue/issues/7941
  it("should clear a traced primal weather when the Trace user switches out after the original holder faints", async () => {
    game.override
      .battleStyle("double")
      .startingLevel(100)
      .enemyLevel(1)
      .enemyAbility(AbilityId.DELTA_STREAM)
      .moveset([MoveId.SPLASH, MoveId.TACKLE]);
    await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.MAGIKARP, SpeciesId.MILOTIC);

    const [tracer, partner] = game.field.getPlayerParty();
    const [deltaStreamUser, enemyPartner] = game.field.getEnemyParty();

    // Only the first enemy and the tracer should have Delta Stream
    game.field.mockAbility(partner, AbilityId.BALL_FETCH);
    game.field.mockAbility(enemyPartner, AbilityId.BALL_FETCH);

    expect(tracer.getAbility().id).toBe(AbilityId.DELTA_STREAM);
    expect(game).toHaveWeather(WeatherType.STRONG_WINDS);

    // KO the original Delta Stream user; the winds stay because the tracer still has Delta Stream
    game.move.select(MoveId.SPLASH, BattlerIndex.PLAYER);
    game.move.select(MoveId.TACKLE, BattlerIndex.PLAYER_2, BattlerIndex.ENEMY);
    await game.toNextTurn();

    expect(deltaStreamUser.isFainted()).toBe(true);
    expect(game).toHaveWeather(WeatherType.STRONG_WINDS);

    // Switch the tracer out; nothing left on the field has Delta Stream
    game.doSwitchPokemon(2);
    game.move.select(MoveId.SPLASH, BattlerIndex.PLAYER_2);
    await game.toEndOfTurn();

    expect(game).toHaveWeather(WeatherType.NONE);
  });

  describe("As Passive", () => {
    beforeEach(() => {
      game.override //
        .ability(AbilityId.BALL_FETCH)
        .passiveAbility(AbilityId.TRACE);
    });

    it("should copy the opponent's passive if Trace is a passive and the opponent's passive is enabled", async () => {
      game.override.enemyPassiveAbility(AbilityId.INSOMNIA);
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      expect(game.field.getPlayerPokemon().getPassiveAbility().id).toBe(AbilityId.INSOMNIA);
    });

    it("should copy the opponent's regular ability if Trace is a passive and the opponent's passive is disabled", async () => {
      game.override.enemyAbility(AbilityId.INSOMNIA);
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      expect(game.field.getPlayerPokemon().getPassiveAbility().id).toBe(AbilityId.INSOMNIA);
    });
  });
});
