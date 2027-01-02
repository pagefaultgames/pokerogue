import { RarityTier } from "#enums/rarity-tier";
import { SpeciesId } from "#enums/species-id";
import { TrainerItemId } from "#enums/trainer-item-id";
import { assignEnemyBuffTokenForWave, enemyBuffTokenPool } from "#items/trainer-item-pool";
import { GameManager } from "#test/framework/game-manager";
import type { TrainerItemTieredPool } from "#types/trainer-item-data-types";
import Phaser from "phaser";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Items - Enemy buff token assignment", () => {
  let phaserGame: Phaser.Game;
  let game: GameManager;
  let originalPool: TrainerItemTieredPool;

  /** Replace the pool for the given tier with the given entries. */
  function setPool(tier: RarityTier, entries: { entry: TrainerItemId; weight: number }[]): void {
    (enemyBuffTokenPool as Record<number, unknown>)[tier] = entries;
  }

  beforeAll(() => {
    phaserGame = new Phaser.Game({
      type: Phaser.HEADLESS,
    });
  });

  beforeEach(() => {
    game = new GameManager(phaserGame);
    originalPool = { ...enemyBuffTokenPool };
  });

  afterEach(() => {
    for (const key of Object.keys(enemyBuffTokenPool)) {
      delete (enemyBuffTokenPool as Record<string, unknown>)[key];
    }
    Object.assign(enemyBuffTokenPool, originalPool);
  });

  it("should add a full tier's worth of stacks of a token", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);
    setPool(RarityTier.ULTRA, [{ entry: TrainerItemId.ENEMY_HEAL, weight: 1 }]);

    assignEnemyBuffTokenForWave(RarityTier.ULTRA);

    expect(game.scene.enemyTrainerItems.getStackCount(TrainerItemId.ENEMY_HEAL)).toBe(5);
  });

  it("should do nothing if the tier has no pool", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);
    delete (enemyBuffTokenPool as Record<number, unknown>)[RarityTier.MASTER];

    assignEnemyBuffTokenForWave(RarityTier.MASTER);

    expect(game.scene.enemyTrainerItems.getAllItemSpecs()).toEqual([]);
  });

  it("should prefer tokens that have room for the whole stack, then settle for tokens with any room", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);
    // The endure token can only hold 2 stacks, so it can never fit the 5 stacks added by an Ultra-tier assignment
    setPool(RarityTier.ULTRA, [
      { entry: TrainerItemId.ENEMY_ENDURE_CHANCE, weight: 1000 },
      { entry: TrainerItemId.ENEMY_HEAL, weight: 1 },
    ]);
    const enemyItems = game.scene.enemyTrainerItems;

    assignEnemyBuffTokenForWave(RarityTier.ULTRA);
    assignEnemyBuffTokenForWave(RarityTier.ULTRA);
    expect(enemyItems.getStackCount(TrainerItemId.ENEMY_HEAL)).toBe(10);
    expect(enemyItems.getStackCount(TrainerItemId.ENEMY_ENDURE_CHANCE)).toBe(0);

    // The heal token is full, so the endure token is the only one left with any room
    assignEnemyBuffTokenForWave(RarityTier.ULTRA);
    expect(enemyItems.getStackCount(TrainerItemId.ENEMY_HEAL)).toBe(10);
    expect(enemyItems.getStackCount(TrainerItemId.ENEMY_ENDURE_CHANCE)).toBe(2);
  });

  it("should do nothing once every token in the pool is full", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);
    setPool(RarityTier.ULTRA, [{ entry: TrainerItemId.ENEMY_ENDURE_CHANCE, weight: 1 }]);
    const enemyItems = game.scene.enemyTrainerItems;
    enemyItems.add(TrainerItemId.ENEMY_ENDURE_CHANCE, 2);

    assignEnemyBuffTokenForWave(RarityTier.ULTRA);

    expect(enemyItems.getStackCount(TrainerItemId.ENEMY_ENDURE_CHANCE)).toBe(2);
  });
});
