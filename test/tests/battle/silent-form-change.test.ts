import { AbilityId } from "#enums/ability-id";
import { BattleType } from "#enums/battle-type";
import { MoveId } from "#enums/move-id";
import { PokeballType } from "#enums/pokeball";
import { SpeciesId } from "#enums/species-id";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Silent form changes", () => {
  let phaserGame: Phaser.Game;
  let game: GameManager;

  beforeAll(() => {
    phaserGame = new Phaser.Game({ type: Phaser.HEADLESS });
  });

  beforeEach(() => {
    game = new GameManager(phaserGame);
    game.override
      .battleStyle("single")
      .battleType(BattleType.WILD)
      .startingWave(2)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyMoveset(MoveId.SPLASH)
      .ability(AbilityId.BALL_FETCH);
  });

  describe("Pre-summon trigger", () => {
    it("is Active when sent out at the start of battle (SummonPhase)", async () => {
      await game.classicMode.startBattle(SpeciesId.XERNEAS);

      expect(game.field.getPlayerPokemon().getFormKey()).toBe("active");
    });

    it("is Active when switched in (SwitchSummonPhase)", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.XERNEAS);
      const xerneas = game.scene.getPlayerParty()[1];

      game.doSwitchPokemon(1);
      await game.toNextTurn();

      expect(game.field.getPlayerPokemon()).toBe(xerneas);
      expect(xerneas.getFormKey()).toBe("active");
    });

    it("stays Neutral while in the party and never sent out", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.XERNEAS);
      const xerneas = game.scene.getPlayerParty()[1];

      game.move.use(MoveId.SPLASH);
      await game.toNextTurn();

      expect(xerneas.getFormKey()).toBe("neutral");
    });
  });

  describe("Reverting", () => {
    it("stays Active after being switched out", async () => {
      await game.classicMode.startBattle(SpeciesId.XERNEAS, SpeciesId.FEEBAS);
      const xerneas = game.scene.getPlayerParty()[0];
      expect(xerneas.getFormKey()).toBe("active");

      game.doSwitchPokemon(1);
      await game.toNextTurn();

      expect(xerneas.isOnField()).toBe(false);
      expect(xerneas.getFormKey()).toBe("active");
    });

    it("stays Active into the next wave when the arena isn't reset", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.XERNEAS);
      const xerneas = game.scene.getPlayerParty()[1];

      game.doSwitchPokemon(1);
      await game.toNextTurn();
      expect(xerneas.getFormKey()).toBe("active");

      // Switch back so Xerneas is benched going into a wild wave in the same biome
      game.doSwitchPokemon(1);
      await game.toNextTurn();

      game.move.use(MoveId.SPLASH);
      await game.doKillOpponents();
      await game.toNextWave();

      expect(game.scene.currentBattle.waveIndex).toBe(3);
      expect(xerneas.isOnField()).toBe(false);
      expect(xerneas.getFormKey()).toBe("active");
    });

    it("reverts to Neutral on arena reset when not sent out again", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.XERNEAS);
      const xerneas = game.scene.getPlayerParty()[1];

      game.doSwitchPokemon(1);
      await game.toNextTurn();
      game.doSwitchPokemon(1);
      await game.toNextTurn();
      expect(xerneas.getFormKey()).toBe("active");

      // A trainer battle resets the arena state
      game.override.battleType(BattleType.TRAINER);
      game.move.use(MoveId.SPLASH);
      await game.doKillOpponents();
      await game.toNextWave();

      expect(game.scene.currentBattle.battleType).toBe(BattleType.TRAINER);
      expect(game.field.getPlayerPokemon()).not.toBe(xerneas);
      expect(xerneas.getFormKey()).toBe("neutral");
    });

    it("is Active again when it leads after an arena reset", async () => {
      await game.classicMode.startBattle(SpeciesId.XERNEAS);
      const xerneas = game.field.getPlayerPokemon();
      expect(xerneas.getFormKey()).toBe("active");

      game.override.battleType(BattleType.TRAINER);
      game.move.use(MoveId.SPLASH);
      await game.doKillOpponents();
      await game.toNextWave();

      expect(game.scene.currentBattle.battleType).toBe(BattleType.TRAINER);
      expect(game.field.getPlayerPokemon()).toBe(xerneas);
      expect(xerneas.getFormKey()).toBe("active");
    });
  });

  describe("Capturing", () => {
    it("does not crash when catching an enemy Aegislash in Blade Forme", async () => {
      game.override.enemySpecies(SpeciesId.AEGISLASH).enemyAbility(AbilityId.STANCE_CHANGE).enemyMoveset(MoveId.TACKLE);

      await game.classicMode.startBattle(SpeciesId.SHUCKLE);
      const enemyAegislash = game.field.getEnemyPokemon();
      expect(enemyAegislash.getFormKey()).toBe("shield");

      game.move.use(MoveId.SPLASH);
      await game.toNextTurn();
      expect(enemyAegislash.getFormKey()).toBe("blade");

      game.scene.pokeballCounts[PokeballType.MASTER_BALL] = 1;
      game.doThrowPokeball(PokeballType.MASTER_BALL);
      await game.toNextWave();

      expect(game.scene.getPlayerParty()).toHaveLength(2);
    });
  });
});
