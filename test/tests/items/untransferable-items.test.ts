import { AbilityId } from "#enums/ability-id";
import { BattleType } from "#enums/battle-type";
import { HeldItemCategoryId, HeldItemId } from "#enums/held-item-id";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { PokemonData } from "#system/pokemon-data";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Items - Untransferable held items", () => {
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
      .ability(AbilityId.BALL_FETCH)
      .moveset([MoveId.KNOCK_OFF, MoveId.SPLASH])
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyMoveset(MoveId.SPLASH)
      .enemyHeldItems([{ entry: HeldItemId.LEFTOVERS }, { entry: HeldItemId.FOCUS_BAND }]);
  });

  it("should treat items as transferable unless marked otherwise", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const { heldItemManager: manager } = game.field.getEnemyPokemon();
    manager.add(HeldItemId.SITRUS_BERRY);
    expect(manager.isTransferable(HeldItemId.LEFTOVERS)).toBe(true);
    expect(manager.getTransferableItems().toArray()).toEqual(expect.arrayContaining([HeldItemId.LEFTOVERS]));
    expect(manager.hasTransferableItem(HeldItemId.LEFTOVERS)).toBe(true);
    expect(manager.hasTransferableItem(HeldItemCategoryId.BERRY)).toBe(true);
  });

  it("should exclude marked items from every transferable query", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const { heldItemManager: manager } = game.field.getEnemyPokemon();
    manager.add(HeldItemId.SITRUS_BERRY);
    manager.setItemsUntransferable();

    expect(manager.isTransferable(HeldItemId.LEFTOVERS)).toBe(false);
    expect(manager.getTransferableItems().toArray()).toEqual([]);
    expect(manager.hasTransferableItem(HeldItemId.LEFTOVERS)).toBe(false);
    expect(manager.hasTransferableItem(HeldItemCategoryId.BERRY)).toBe(false);
    expect(manager.filterRequestedItems([HeldItemId.LEFTOVERS])).toEqual([]);
    // The items are otherwise unaffected
    expect(manager.hasItem(HeldItemId.LEFTOVERS)).toBe(true);
    expect(manager.getItems().toArray()).toEqual(
      expect.arrayContaining([HeldItemId.LEFTOVERS, HeldItemId.FOCUS_BAND, HeldItemId.SITRUS_BERRY]),
    );
  });

  it("should mark items added afterwards, but not items on other Pokemon", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemyManager = game.field.getEnemyPokemon().heldItemManager;
    const playerManager = game.field.getPlayerPokemon().heldItemManager;
    enemyManager.setItemsUntransferable();
    enemyManager.add(HeldItemId.SHELL_BELL);
    enemyManager.add({ id: HeldItemId.SOUL_DEW, stack: 1 });
    playerManager.add(HeldItemId.LEFTOVERS);

    expect(enemyManager.itemsUntransferable).toBe(true);
    expect(enemyManager.isTransferable(HeldItemId.SHELL_BELL)).toBe(false);
    expect(enemyManager.isTransferable(HeldItemId.SOUL_DEW)).toBe(false);
    expect(playerManager.itemsUntransferable).toBe(false);
    expect(playerManager.isTransferable(HeldItemId.LEFTOVERS)).toBe(true);
  });

  it("should allow items to become transferable again once unset", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const manager = game.field.getEnemyPokemon().heldItemManager;
    manager.setItemsUntransferable();
    manager.setItemsUntransferable(false);
    manager.add(HeldItemId.SHELL_BELL);

    expect(manager.itemsUntransferable).toBe(false);
    expect(manager.getTransferableItems().toArray()).toEqual(
      expect.arrayContaining([HeldItemId.LEFTOVERS, HeldItemId.FOCUS_BAND, HeldItemId.SHELL_BELL]),
    );
  });

  it("should persist through save data, including for items added after loading", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemy = game.field.getEnemyPokemon();
    enemy.heldItemManager.setItemsUntransferable();

    const data = new PokemonData(enemy);
    expect(data.heldItemsUntransferable).toBe(true);

    const restored = new PokemonData(JSON.parse(JSON.stringify(data))).toPokemon(BattleType.WILD);
    expect(restored.heldItemManager.itemsUntransferable).toBe(true);
    expect(restored.heldItemManager.getTransferableItems().toArray()).toEqual([]);

    restored.heldItemManager.add(HeldItemId.SHELL_BELL);
    expect(restored.heldItemManager.isTransferable(HeldItemId.SHELL_BELL)).toBe(false);
  });

  it("should persist through item specs without affecting the source's items", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const { heldItemManager: manager } = game.field.getEnemyPokemon();
    const copiedSpecs = manager.getAllItemSpecs();
    manager.setItemsUntransferable();

    expect(copiedSpecs.every(specs => !specs.untransferable)).toBe(true);

    const markedSpecs = manager.getAllItemSpecs();
    expect(markedSpecs.every(specs => specs.untransferable)).toBe(true);

    const player = game.field.getPlayerPokemon();
    for (const specs of markedSpecs) {
      player.heldItemManager.add(specs);
    }
    expect(player.heldItemManager.getTransferableItems().toArray()).toEqual([]);
  });

  it("should prevent Knock Off from removing marked items", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemy = game.field.getEnemyPokemon();
    enemy.heldItemManager.setItemsUntransferable();

    game.move.use(MoveId.KNOCK_OFF);
    await game.toEndOfTurn();

    expect(enemy).toHaveHeldItem(HeldItemId.LEFTOVERS);
    expect(enemy).toHaveHeldItem(HeldItemId.FOCUS_BAND);
  });

  it("should still allow Knock Off to remove unmarked items", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const enemy = game.field.getEnemyPokemon();

    game.move.use(MoveId.KNOCK_OFF);
    await game.toEndOfTurn();

    expect(enemy.heldItemManager.getItems().toArray()).toHaveLength(1);
  });
});
