import { AbilityId } from "#enums/ability-id";
import { BattlerTagType } from "#enums/battler-tag-type";
import { HeldItemId } from "#enums/held-item-id";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { Stat } from "#enums/stat";
import { TrainerItemId } from "#enums/trainer-item-id";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

describe("Moves - Berry eating moves (Pluck, Bug Bite, Teatime, Stuff Cheeks)", () => {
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
      .criticalHits(false)
      .ability(AbilityId.BALL_FETCH)
      .startingLevel(1)
      .enemyLevel(100)
      .enemySpecies(SpeciesId.SNORLAX)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyMoveset(MoveId.SPLASH);
  });

  describe.each([
    { name: "Pluck", move: MoveId.PLUCK },
    { name: "Bug Bite", move: MoveId.BUG_BITE },
  ])("$name", ({ move }) => {
    beforeEach(() => {
      game.override.moveset(move).enemyHeldItems([{ entry: HeldItemId.LIECHI_BERRY }]);
    });

    it("should make the user eat the target's berry, triggering its effect on the user", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();
      const enemy = game.field.getEnemyPokemon();

      game.move.use(move);
      await game.move.forceEnemyMove(MoveId.SPLASH);
      await game.toEndOfTurn();

      expect(player).toHaveStatStage(Stat.ATK, 1);
      expect(enemy).toHaveStatStage(Stat.ATK, 0);
      expect(enemy.heldItemManager.hasItem(HeldItemId.LIECHI_BERRY)).toBe(false);
      expect(player.heldItemManager.hasItem(HeldItemId.LIECHI_BERRY)).toBe(false);
    });

    it("should record the berry as eaten by the user, but not for Harvest", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();

      game.move.use(move);
      await game.move.forceEnemyMove(MoveId.SPLASH);
      await game.toEndOfTurn();

      expect(player.battleData.hasEatenBerry).toBe(true);
      expect(player.turnData.berriesEaten).toEqual([HeldItemId.LIECHI_BERRY]);
      expect(player.battleData.berriesEaten).toEqual([]);
    });

    it("should activate the target's item loss abilities", async () => {
      game.override.enemyAbility(AbilityId.UNBURDEN);
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const enemy = game.field.getEnemyPokemon();

      game.move.use(move);
      await game.move.forceEnemyMove(MoveId.SPLASH);
      await game.toEndOfTurn();

      expect(enemy).toHaveBattlerTag(BattlerTagType.UNBURDEN);
    });

    it("should trigger the user's Cheek Pouch", async () => {
      game.override.ability(AbilityId.CHEEK_POUCH).startingLevel(100).enemyLevel(1);
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();
      player.hp = Math.floor(player.getMaxHp() / 2);
      const startingHp = player.hp;

      game.move.use(move);
      await game.move.forceEnemyMove(MoveId.SPLASH);
      await game.toEndOfTurn();

      expect(player.hp).toBeGreaterThan(startingHp);
    });
  });

  describe("Stuff Cheeks", () => {
    beforeEach(() => {
      game.override.moveset(MoveId.STUFF_CHEEKS).startingHeldItems([{ entry: HeldItemId.LIECHI_BERRY }]);
    });

    it("should make the user eat its own berry, then raise its Defense by 2 stages", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();

      game.move.use(MoveId.STUFF_CHEEKS);
      await game.toEndOfTurn();

      expect(player).toHaveStatStage(Stat.ATK, 1);
      expect(player).toHaveStatStage(Stat.DEF, 2);
      expect(player.heldItemManager.hasItem(HeldItemId.LIECHI_BERRY)).toBe(false);
    });

    it("should record the berry as eaten and track it for Harvest", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();

      game.move.use(MoveId.STUFF_CHEEKS);
      await game.toEndOfTurn();

      expect(player.battleData.hasEatenBerry).toBe(true);
      expect(player.turnData.berriesEaten).toEqual([HeldItemId.LIECHI_BERRY]);
      expect(player.battleData.berriesEaten).toEqual([HeldItemId.LIECHI_BERRY]);
    });

    it("should eat the berry even if its usual trigger condition is not met", async () => {
      game.override.startingHeldItems([{ entry: HeldItemId.SITRUS_BERRY }]);
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();
      player.hp = player.getMaxHp() - 1;

      game.move.use(MoveId.STUFF_CHEEKS);
      await game.toEndOfTurn();

      expect(player.heldItemManager.hasItem(HeldItemId.SITRUS_BERRY)).toBe(false);
      expect(player.battleData.berriesEaten).toEqual([HeldItemId.SITRUS_BERRY]);
    });

    it("should keep the berry but still apply its effect if Berry Pouch preserves it", async () => {
      game.override.startingTrainerItems([{ entry: TrainerItemId.BERRY_POUCH, count: 3 }]);
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();
      vi.spyOn(player, "randBattleSeedInt").mockReturnValue(0);

      game.move.use(MoveId.STUFF_CHEEKS);
      await game.toEndOfTurn();

      expect(player).toHaveStatStage(Stat.ATK, 1);
      expect(player.heldItemManager.hasItem(HeldItemId.LIECHI_BERRY)).toBe(true);
      expect(player.turnData.berriesEaten).toEqual([HeldItemId.LIECHI_BERRY]);
      // Preserved berries are not tracked for Harvest
      expect(player.battleData.berriesEaten).toEqual([]);
    });
  });

  describe("Teatime", () => {
    beforeEach(() => {
      game.override
        .moveset(MoveId.TEATIME)
        .startingHeldItems([{ entry: HeldItemId.LIECHI_BERRY }])
        .enemyHeldItems([{ entry: HeldItemId.LIECHI_BERRY }]);
    });

    it("should make every Pokemon on the field eat its own berry", async () => {
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();
      const enemy = game.field.getEnemyPokemon();

      game.move.use(MoveId.TEATIME);
      await game.move.forceEnemyMove(MoveId.SPLASH);
      await game.toEndOfTurn();

      for (const pokemon of [player, enemy]) {
        expect(pokemon).toHaveStatStage(Stat.ATK, 1);
        expect(pokemon.heldItemManager.hasItem(HeldItemId.LIECHI_BERRY)).toBe(false);
        expect(pokemon.battleData.berriesEaten).toEqual([HeldItemId.LIECHI_BERRY]);
      }
    });

    it("should activate item loss abilities of the eaters", async () => {
      game.override.ability(AbilityId.UNBURDEN);
      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();

      game.move.use(MoveId.TEATIME);
      await game.move.forceEnemyMove(MoveId.SPLASH);
      await game.toEndOfTurn();

      expect(player).toHaveBattlerTag(BattlerTagType.UNBURDEN);
    });
  });
});
