import { HeldItemId } from "#enums/held-item-id";
import { SpeciesId } from "#enums/species-id";
import { TrainerItemId } from "#enums/trainer-item-id";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Items - ItemManager.hasRoomFor", () => {
  let phaserGame: Phaser.Game;
  let game: GameManager;

  beforeAll(() => {
    phaserGame = new Phaser.Game({
      type: Phaser.HEADLESS,
    });
  });

  beforeEach(() => {
    game = new GameManager(phaserGame);
  });

  it("should check whether the given number of stacks fit under the maximum", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    // The Enemy Endure token has a maximum of 2 stacks
    const manager = game.scene.enemyTrainerItems;
    expect(manager.hasRoomFor(TrainerItemId.ENEMY_ENDURE_CHANCE)).toBe(true);
    expect(manager.hasRoomFor(TrainerItemId.ENEMY_ENDURE_CHANCE, 2)).toBe(true);
    expect(manager.hasRoomFor(TrainerItemId.ENEMY_ENDURE_CHANCE, 3)).toBe(false);

    manager.add(TrainerItemId.ENEMY_ENDURE_CHANCE);
    expect(manager.hasRoomFor(TrainerItemId.ENEMY_ENDURE_CHANCE)).toBe(true);
    expect(manager.hasRoomFor(TrainerItemId.ENEMY_ENDURE_CHANCE, 2)).toBe(false);

    manager.add(TrainerItemId.ENEMY_ENDURE_CHANCE);
    expect(manager.hasRoomFor(TrainerItemId.ENEMY_ENDURE_CHANCE)).toBe(false);
    expect(manager.isMaxStack(TrainerItemId.ENEMY_ENDURE_CHANCE)).toBe(true);
  });

  it("should agree with isMaxStack for a single stack, including for held items", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const manager = game.field.getPlayerPokemon().heldItemManager;
    // Reviver Seed has a maximum of 1 stack
    expect(manager.hasRoomFor(HeldItemId.REVIVER_SEED)).toBe(!manager.isMaxStack(HeldItemId.REVIVER_SEED));
    manager.add(HeldItemId.REVIVER_SEED);
    expect(manager.hasRoomFor(HeldItemId.REVIVER_SEED)).toBe(false);
    expect(manager.hasRoomFor(HeldItemId.REVIVER_SEED)).toBe(!manager.isMaxStack(HeldItemId.REVIVER_SEED));
  });

  it("should count temporary stacks unless told to exclude them", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const manager = game.field.getPlayerPokemon().heldItemManager;
    manager.add(HeldItemId.LEFTOVERS);
    manager.addTempStack(HeldItemId.LEFTOVERS, 1);

    // Leftovers has a maximum of 4 stacks; 1 permanent and 1 temporary stack are held
    expect(manager.hasRoomFor(HeldItemId.LEFTOVERS, 2)).toBe(true);
    expect(manager.hasRoomFor(HeldItemId.LEFTOVERS, 3)).toBe(false);
    expect(manager.hasRoomFor(HeldItemId.LEFTOVERS, 3, true)).toBe(true);
    expect(manager.hasRoomFor(HeldItemId.LEFTOVERS, 4, true)).toBe(false);
  });
});
