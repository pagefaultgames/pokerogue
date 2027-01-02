import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { WeatherType } from "#enums/weather-type";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Temporary abilities - Primal weather on leaving the field", () => {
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
      .criticalHits(false)
      .startingLevel(100)
      .enemyLevel(1)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyAbility(AbilityId.DELTA_STREAM)
      .enemyMoveset(MoveId.SPLASH);
  });

  it("Skill Swap: should clear Strong Winds when the user switches out with the swapped Delta Stream", async () => {
    game.override.battleStyle("single").moveset([MoveId.SKILL_SWAP, MoveId.SPLASH]);
    await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.MILOTIC);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    expect(game).toHaveWeather(WeatherType.STRONG_WINDS);

    // Swap abilities: player gets Delta Stream, enemy gets Ball Fetch
    game.move.select(MoveId.SKILL_SWAP);
    await game.toNextTurn();

    expect(player.getAbility().id).toBe(AbilityId.DELTA_STREAM);
    expect(enemy.getAbility().id).toBe(AbilityId.BALL_FETCH);
    expect(game).toHaveWeather(WeatherType.STRONG_WINDS);

    // Switch the player out; nothing left on the field has Delta Stream
    game.doSwitchPokemon(1);
    await game.toEndOfTurn();

    expect(game).toHaveWeather(WeatherType.NONE);
  });

  it("Role Play: should clear Strong Winds when the user switches out after the original holder faints", async () => {
    game.override.battleStyle("double").moveset([MoveId.ROLE_PLAY, MoveId.SPLASH, MoveId.TACKLE]);
    await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.MAGIKARP, SpeciesId.MILOTIC);

    const [rolePlayer] = game.field.getPlayerParty();
    const [deltaStreamUser, enemyPartner] = game.field.getEnemyParty();

    // Only the first enemy should have Delta Stream
    game.field.mockAbility(enemyPartner, AbilityId.BALL_FETCH);
    expect(game).toHaveWeather(WeatherType.STRONG_WINDS);

    // Turn 1: copy Delta Stream with Role Play
    game.move.select(MoveId.ROLE_PLAY, BattlerIndex.PLAYER, BattlerIndex.ENEMY);
    game.move.select(MoveId.SPLASH, BattlerIndex.PLAYER_2);
    await game.toNextTurn();

    expect(rolePlayer.getAbility().id).toBe(AbilityId.DELTA_STREAM);

    // Turn 2: KO the original Delta Stream user; winds stay because the Role Play user has it
    game.move.select(MoveId.SPLASH, BattlerIndex.PLAYER);
    game.move.select(MoveId.TACKLE, BattlerIndex.PLAYER_2, BattlerIndex.ENEMY);
    await game.toNextTurn();

    expect(deltaStreamUser.isFainted()).toBe(true);
    expect(game).toHaveWeather(WeatherType.STRONG_WINDS);

    // Turn 3: switch the Role Play user out; nothing left on the field has Delta Stream
    game.doSwitchPokemon(2);
    game.move.select(MoveId.SPLASH, BattlerIndex.PLAYER_2);
    await game.toEndOfTurn();

    expect(game).toHaveWeather(WeatherType.NONE);
  });
});
