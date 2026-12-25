import { Button } from "#enums/buttons";
import { HeldItemId } from "#enums/held-item-id";
import { MoveId } from "#enums/move-id";
import { PartyUiMode } from "#enums/party-ui-mode";
import { SpeciesId } from "#enums/species-id";
import { UiMode } from "#enums/ui-mode";
import type { Pokemon } from "#field/pokemon";
import { GameManager } from "#test/framework/game-manager";
import type { PartyUiHandler } from "#ui/party-ui-handler";
import type { RewardSelectUiHandler } from "#ui/reward-select-ui-handler";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

// TODO: Resolve issues with UI test state corruption
describe.todo("UI - Transfer Items", () => {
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
      .startingLevel(100)
      .startingHeldItems([
        { entry: HeldItemId.SITRUS_BERRY, count: 1 },
        { entry: HeldItemId.APICOT_BERRY, count: 2 },
        { entry: HeldItemId.LUM_BERRY, count: 2 },
      ])
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyMoveset(MoveId.SPLASH);

    await game.classicMode.startBattle(SpeciesId.RAYQUAZA, SpeciesId.RAYQUAZA, SpeciesId.RAYQUAZA);

    game.move.use(MoveId.DRAGON_CLAW);

    await game.phaseInterceptor.to("SelectRewardPhase");
  });

  it("manage button exists in the proper screen", async () => {
    let handlerLength: Phaser.GameObjects.GameObject[] | undefined;

    await new Promise<void>(resolve => {
      //select manage items menu
      game.onNextPrompt("SelectRewardPhase", UiMode.REWARD_SELECT, async () => {
        await new Promise(r => setTimeout(r, 100));
        const handler = game.scene.ui.getHandler<RewardSelectUiHandler>();

        handler.processInput(Button.DOWN);
        handler.setCursor(1);
        handler.processInput(Button.ACTION);
      });

      game.onNextPrompt("SelectRewardPhase", UiMode.PARTY, async () => {
        await new Promise(r => setTimeout(r, 100));
        const handler = game.scene.ui.getHandler() as PartyUiHandler;

        handler.processInput(Button.DOWN);
        handler.processInput(Button.ACTION);
        handlerLength = handler.optionsContainer.list;

        handler.processInput(Button.CANCEL);

        resolve();
      });
    });

    expect(handlerLength).toHaveLength(0); // should select manage button, which has no menu
  });

  it("manage button doesn't exist in the other screens", async () => {
    let handlerLength: Phaser.GameObjects.GameObject[] | undefined;

    await new Promise<void>(resolve => {
      game.onNextPrompt("SelectRewardPhase", UiMode.REWARD_SELECT, async () => {
        await new Promise(r => setTimeout(r, 100));
        const handler = game.scene.ui.getHandler<RewardSelectUiHandler>();

        handler.processInput(Button.DOWN);
        handler.setCursor(2);
        handler.processInput(Button.ACTION);
      });

      game.onNextPrompt("SelectRewardPhase", UiMode.PARTY, async () => {
        await new Promise(r => setTimeout(r, 100));
        const handler = game.scene.ui.getHandler() as PartyUiHandler;

        handler.processInput(Button.DOWN);
        handler.processInput(Button.ACTION);
        handlerLength = handler.optionsContainer.list;

        handler.processInput(Button.CANCEL);
        handler.processInput(Button.CANCEL);

        resolve();
      });
    });

    expect(handlerLength).toHaveLength(7); // should select 2nd pokemon (length is 6 options + image)
  });

  // Test that the manage button actually discards items, needs proofreading
  // TODO: test is buggy, fix later
  it.todo("should discard items when button is selected", async () => {
    let pokemon: Pokemon | undefined;

    await new Promise<void>(resolve => {
      game.onNextPrompt("SelectRewardPhase", UiMode.REWARD_SELECT, async () => {
        await new Promise(r => setTimeout(r, 100));
        const handler = game.scene.ui.getHandler<RewardSelectUiHandler>();

        handler.processInput(Button.DOWN);
        handler.setCursor(1);
        handler.processInput(Button.ACTION);
      });
      game.onNextPrompt("SelectRewardPhase", UiMode.PARTY, async () => {
        await new Promise(r => setTimeout(r, 100));
        const handler = game.scene.ui.getHandler() as PartyUiHandler;

        // Enter discard mode and select first party member
        handler.setCursor(7);
        handler.processInput(Button.ACTION);
        handler.setCursor(0);
        handler.processInput(Button.ACTION);
        pokemon = game.field.getPlayerPokemon();

        resolve();
      });
    });

    expect(pokemon).toBeDefined();
    if (pokemon) {
      expect(pokemon.heldItemManager.getItemCount()).toBe(3);
      expect(
        pokemon.heldItemManager
          .getItems()
          .map(h => pokemon!.heldItemManager.getStackCount(h))
          .toArray(),
      ).toEqual([1, 2, 2]);
    }

    await new Promise<void>(resolve => {
      game.onNextPrompt("SelectRewardPhase", UiMode.PARTY, async () => {
        await new Promise(r => setTimeout(r, 100));
        const handler = game.scene.ui.getHandler() as PartyUiHandler;
        handler.processInput(Button.ACTION);
        resolve();
      });
    });

    await new Promise<void>(resolve => {
      game.onNextPrompt("SelectRewardPhase", UiMode.PARTY, async () => {
        await new Promise(r => setTimeout(r, 100));
        const handler = game.scene.ui.getHandler() as PartyUiHandler;
        handler.processInput(Button.ACTION);

        pokemon = game.field.getPlayerPokemon();

        handler.processInput(Button.CANCEL);
        resolve();
      });
    });

    expect(pokemon).toBeDefined();
    if (pokemon) {
      // Sitrus berry was discarded, leaving 2 stacks of 2 berries behind
      expect(pokemon.heldItemManager.getItemCount()).toBe(2);
      expect(
        pokemon.heldItemManager
          .getItems()
          .map(h => pokemon!.heldItemManager.getStackCount(h))
          .toArray(),
      ).toEqual([2, 2]);
    }
  });

  // TODO: This test breaks when running all tests on github. Fix this once hotfix period is over.
  it.todo("should not allow changing to discard mode when transfering items", async () => {
    let handler: PartyUiHandler | undefined;

    const { resolve, promise } = Promise.withResolvers<void>();

    game.onNextPrompt("SelectRewardPhase", UiMode.REWARD_SELECT, async () => {
      await new Promise(r => setTimeout(r, 100));
      const rewardHandler = game.scene.ui.getHandler<RewardSelectUiHandler>();

      rewardHandler.processInput(Button.DOWN);
      rewardHandler.setCursor(1);
      rewardHandler.processInput(Button.ACTION);
    });

    game.onNextPrompt("SelectRewardPhase", UiMode.PARTY, async () => {
      await new Promise(r => setTimeout(r, 100));
      handler = game.scene.ui.getHandler() as PartyUiHandler;

      handler.setCursor(0);
      handler.processInput(Button.ACTION);

      await new Promise(r => setTimeout(r, 100));
      handler.processInput(Button.ACTION);

      resolve();
    });

    await promise;
    expect(handler).toBeDefined();
    if (handler) {
      const partyMode = handler["partyUiMode"];
      expect(partyMode).toBe(PartyUiMode.ITEM_TRANSFER);

      handler.setCursor(7);
      handler.processInput(Button.ACTION);
      // Should not change mode to discard
      expect(handler["partyUiMode"]).toBe(PartyUiMode.ITEM_TRANSFER);

      handler.processInput(Button.CANCEL);
      handler.setCursor(7);
      handler.processInput(Button.ACTION);
      // Should change mode to discard
      expect(handler["partyUiMode"]).toBe(PartyUiMode.DISCARD);
    }
  });
});
