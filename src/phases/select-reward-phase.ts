import { audioManager } from "#app/global-audio-manager";
import { globalScene } from "#app/global-scene";
import { activeOverrides } from "#app/overrides";
import { allHeldItems } from "#data/data-lists";
import { PartyUiMode } from "#enums/party-ui-mode";
import { type PoolRarityTier, RarityTier } from "#enums/rarity-tier";
import { TrainerItemEffect } from "#enums/trainer-item-effect";
import { UiMode } from "#enums/ui-mode";
import { tryTransferHeldItem } from "#items/item-utility";
import { isPoolRarityTier } from "#items/rarity-tier-utils";
import { PokemonReward, type RewardOption } from "#items/reward";
import { generatePlayerRewardOptions } from "#items/reward-pool-utils";
import { applyReward, getPlayerShopRewardOptionsForWave } from "#items/reward-utils";
import { BattlePhase } from "#phases/battle-phase";
import type { CustomRewardSettings } from "#types/rewards";
import type { ConfirmModeConfig } from "#types/ui-types";
import { PartyUiHandler } from "#ui/party-ui-handler";
import { openPartyForReward } from "#ui/party-ui-utils";
import { type RewardSelectUiHandler, SHOP_OPTIONS_ROW_LIMIT } from "#ui/reward-select-ui-handler";
import { NumberHolder } from "#utils/common";
import i18next from "i18next";

export type RewardSelectCallback = (rowCursor: number, cursor: number) => boolean;

/**
 * Per-option contribution to the reroll cost while rarity tiers are locked.
 * `LUXURY` options (only reachable via guaranteed options) are priced like `MASTER`.
 */
const LOCKED_REROLL_TIER_COSTS = {
  [RarityTier.COMMON]: 50,
  [RarityTier.GREAT]: 125,
  [RarityTier.ULTRA]: 300,
  [RarityTier.ROGUE]: 750,
  [RarityTier.MASTER]: 2000,
  [RarityTier.LUXURY]: 2000,
} as const satisfies Record<RarityTier, number>;

export class SelectRewardPhase extends BattlePhase {
  public readonly phaseName = "SelectRewardPhase";
  private readonly rerollCount: number;
  /** Per-slot tiers to reroll into when tiers are locked; `undefined` slots are rolled randomly. */
  private readonly rarityTiers?: readonly (PoolRarityTier | undefined)[] | undefined;
  private readonly customRewardSettings?: CustomRewardSettings | undefined;
  private readonly isCopy: boolean;
  private readonly hiddenItems: boolean;
  private rewardSelectCallback: RewardSelectCallback;

  private typeOptions: RewardOption[];

  constructor(
    rerollCount = 0,
    rarityTiers?: readonly (PoolRarityTier | undefined)[],
    customRewardSettings?: CustomRewardSettings,
    isCopy = false,
    hiddenItems = false,
  ) {
    super();

    this.rerollCount = rerollCount;
    this.rarityTiers = rarityTiers;
    this.customRewardSettings = customRewardSettings;
    this.isCopy = isCopy;
    this.hiddenItems = hiddenItems;
  }

  start() {
    super.start();

    // Reset all temporary stacks
    for (const p of globalScene.getPlayerParty()) {
      p.heldItemManager.clearTempStacks();
    }
    globalScene.trainerItems.clearTempStacks();
    globalScene.updateItemBar();

    if (!this.rerollCount && !this.isCopy) {
      this.updateSeed();
    } else if (this.rerollCount) {
      globalScene.reroll = false;
    }

    const rewardCount = this.getRewardCount();

    this.typeOptions = this.getRewardOptions(rewardCount);

    const rewardSelectCallback = (rowCursor: number, cursor: number) => {
      if (rowCursor < 0 || cursor < 0) {
        const skipRewardConfirmOptions: ConfirmModeConfig = {
          yesHandler: () => {
            globalScene.ui.revertMode();
            globalScene.ui.setMode(UiMode.MESSAGE);
            super.end();
          },
          noHandler: () => this.resetRewardSelect(rewardSelectCallback),
        };
        globalScene.ui.showText(
          i18next.t("battle:skipItemQuestion"), //
          { callback: () => globalScene.ui.setOverlayMode(UiMode.CONFIRM, skipRewardConfirmOptions) },
        );
        return false;
      }

      switch (rowCursor) {
        // Execute one of the options from the bottom row
        case 0:
          switch (cursor) {
            case 0:
              return this.rerollRewards();
            case 1:
              return this.openItemTransferScreen(rewardSelectCallback);
            // Check the party, pass a callback to restore the reward select screen.
            case 2:
              globalScene.ui.setModeWithoutClear(UiMode.PARTY, PartyUiMode.CHECK, -1, () => {
                this.resetRewardSelect(rewardSelectCallback);
              });
              return true;
            case 3:
              return this.toggleRerollLock();
            default:
              return false;
          }
        // Pick an option from the rewards
        case 1:
          return this.selectRewardOption(cursor, rewardSelectCallback);
        // Pick an option from the shop
        default: {
          return this.selectShopOption(rowCursor, cursor, rewardSelectCallback);
        }
      }
    };

    this.rewardSelectCallback = rewardSelectCallback;

    this.resetRewardSelect(rewardSelectCallback);
  }

  // Pick a reward from among the rewards and apply it
  private selectRewardOption(cursor: number, rewardSelectCallback: RewardSelectCallback): boolean {
    if (this.typeOptions.length === 0) {
      globalScene.ui.clearText();
      globalScene.ui.setMode(UiMode.MESSAGE);
      super.end();
      return true;
    }
    return this.applyRewardOption(this.typeOptions[cursor], -1, rewardSelectCallback);
  }

  // Pick a reward from the shop and apply it
  private selectShopOption(rowCursor: number, cursor: number, rewardSelectCallback: RewardSelectCallback): boolean {
    const shopOptions = getPlayerShopRewardOptionsForWave(
      globalScene.currentBattle.waveIndex,
      globalScene.getWaveMoneyAmount(1),
    );
    const shopOption =
      shopOptions[
        rowCursor > 2 || shopOptions.length <= SHOP_OPTIONS_ROW_LIMIT ? cursor : cursor + SHOP_OPTIONS_ROW_LIMIT
      ];
    // Apply Black Sludge to healing item cost
    const healingItemCost = new NumberHolder(shopOption.cost);
    globalScene.applyPlayerItems(TrainerItemEffect.HEAL_SHOP_COST, { numberHolder: healingItemCost });
    const cost = healingItemCost.value;

    if (globalScene.money < cost && !activeOverrides.WAIVE_ROLL_FEE_OVERRIDE) {
      globalScene.ui.playError();
      return false;
    }

    return this.applyRewardOption(shopOption, cost, rewardSelectCallback);
  }

  // Apply a chosen reward: do an effect or open the party menu
  private applyRewardOption(
    rewardOption: RewardOption,
    cost: number,
    rewardSelectCallback: RewardSelectCallback,
  ): boolean {
    const { reward } = rewardOption;
    if (reward instanceof PokemonReward) {
      openPartyForReward(
        reward,
        () => this.postApplyPokemonReward(rewardOption, true, cost),
        () => this.resetRewardSelect(rewardSelectCallback),
        this,
      );
    } else {
      applyReward(reward, {}, true);
      this.postApplyPokemonReward(rewardOption, true, cost);
    }
    return cost === -1;
  }

  private rerollRewards() {
    const rerollCost = this.getRerollCost(globalScene.lockRarityTiers);
    if (rerollCost < 0 || globalScene.money < rerollCost) {
      globalScene.ui.playError();
      return false;
    }
    globalScene.reroll = true;
    globalScene.phaseManager.unshiftNew(
      "SelectRewardPhase",
      this.rerollCount + 1,
      // Keep slot positions aligned; non-pool tiers (i.e. LUXURY) are rerolled randomly
      this.typeOptions.map(o => (isPoolRarityTier(o.tier) ? o.tier : undefined)),
    );
    globalScene.ui.clearText();
    globalScene.ui.setMode(UiMode.MESSAGE).then(() => super.end());
    if (!activeOverrides.WAIVE_ROLL_FEE_OVERRIDE) {
      globalScene.money -= rerollCost;
      globalScene.updateMoneyText();
      globalScene.animateMoneyChanged(false);
    }
    audioManager.playSound("se/buy");
    return true;
  }

  // Transfer rewards among party pokemon
  private openItemTransferScreen(rewardSelectCallback: RewardSelectCallback) {
    const party = globalScene.getPlayerParty();
    globalScene.ui.setModeWithoutClear(
      UiMode.PARTY,
      PartyUiMode.ITEM_TRANSFER,
      -1,
      (fromSlotIndex: number, itemIndex: number, itemQuantity: number, toSlotIndex: number) => {
        if (
          toSlotIndex !== undefined
          && fromSlotIndex < 6
          && toSlotIndex < 6
          && fromSlotIndex !== toSlotIndex
          && itemIndex > -1
        ) {
          const items = party[fromSlotIndex].heldItemManager.getTransferableItems().toArray();
          const item = items[itemIndex];
          if (tryTransferHeldItem(item, party[fromSlotIndex], party[toSlotIndex], itemQuantity)) {
            audioManager.playSound(allHeldItems[item].soundName);
            globalScene.updateItemBar(true);
          }
        } else {
          this.resetRewardSelect(rewardSelectCallback);
        }
      },
      PartyUiHandler.FilterItemMaxStacks,
    );
    return true;
  }

  // Toggle reroll lock
  private toggleRerollLock() {
    const rerollCost = this.getRerollCost(globalScene.lockRarityTiers);
    if (rerollCost < 0) {
      // Reroll lock button is also disabled when reroll is disabled
      globalScene.ui.playError();
      return false;
    }
    globalScene.lockRarityTiers = !globalScene.lockRarityTiers;
    const uiHandler = globalScene.ui.getHandler() as RewardSelectUiHandler;
    uiHandler.setRerollCost(this.getRerollCost(globalScene.lockRarityTiers));
    uiHandler.updateLockRaritiesText();
    uiHandler.updateRerollCostText();
    return false;
  }

  /**
   * Apply the effects of the chosen reward
   * @param result - `true` if the reward was applied succesfully
   * @param cost - The cost of the reward if it was purchased, or -1 otherwise
   */
  private postApplyPokemonReward(rewardOption: RewardOption, result = false, cost = -1): void {
    globalScene.ui.setMode(UiMode.REWARD_SELECT, { hideShop: this.hiddenItems }).then(() => {
      if (cost > -1) {
        if (result) {
          if (!activeOverrides.WAIVE_ROLL_FEE_OVERRIDE) {
            globalScene.money -= cost;
            globalScene.updateMoneyText();
            globalScene.animateMoneyChanged(false);
          }
          audioManager.playSound("se/buy");

          (globalScene.ui.getHandler() as RewardSelectUiHandler).updateCostText();

          // Changing the UI mode here is necessary to force the reset
          globalScene.ui.setMode(UiMode.MESSAGE);
          this.resetRewardSelect(this.rewardSelectCallback);
        } else {
          globalScene.ui.playError();
        }
      } else if (this.hiddenItems && this.typeOptions.length > 1) {
        if (result) {
          const index = this.typeOptions.indexOf(rewardOption);

          // Changing the UI mode here is necessary to force the reset
          globalScene.ui.setMode(UiMode.MESSAGE);
          this.resetRewardSelect(this.rewardSelectCallback, index);
        } else {
          globalScene.ui.playError();
        }
      } else {
        globalScene.ui.clearText();
        globalScene.ui.setMode(UiMode.MESSAGE);
        super.end();
      }
    });
  }

  // Function that determines how many reward slots are available
  private getRewardCount(): number {
    const rewardCountHolder = new NumberHolder(3);
    globalScene.applyPlayerItems(TrainerItemEffect.EXTRA_REWARD, { numberHolder: rewardCountHolder });

    // If custom rewards are specified, overrides default item count
    if (this.customRewardSettings) {
      const newItemCount =
        (this.customRewardSettings.guaranteedRarityTiers?.length ?? 0)
        + (this.customRewardSettings.guaranteedRewardOptions?.length ?? 0)
        + (this.customRewardSettings.guaranteedRewardConfigs?.length ?? 0);
      if (this.customRewardSettings.fillRemaining) {
        const originalCount = rewardCountHolder.value;
        rewardCountHolder.value = originalCount > newItemCount ? originalCount : newItemCount;
      } else {
        rewardCountHolder.value = newItemCount;
      }
    }

    return rewardCountHolder.value;
  }

  // Function that resets the reward selection screen,
  // e.g. after pressing cancel in the party ui or while learning a move
  private resetRewardSelect(rewardSelectCallback: RewardSelectCallback, removeIndex = -1) {
    globalScene.ui.setMode(UiMode.REWARD_SELECT, {
      typeOptions: this.typeOptions,
      onActionInput: rewardSelectCallback,
      rerollCost: this.getRerollCost(globalScene.lockRarityTiers),
      hideShop: this.hiddenItems,
      removeIndex,
    });
    if (removeIndex > -1) {
      this.typeOptions.splice(removeIndex, 1);
    }
  }

  updateSeed(): void {
    globalScene.resetSeed();
  }

  getRerollCost(lockRarities: boolean): number {
    let baseValue = 0;
    if (activeOverrides.WAIVE_ROLL_FEE_OVERRIDE) {
      return baseValue;
    }
    if (lockRarities) {
      for (const opt of this.typeOptions) {
        baseValue += LOCKED_REROLL_TIER_COSTS[opt.tier];
      }
    } else {
      baseValue = 250;
    }

    let multiplier = 1;
    if (this.customRewardSettings?.rerollMultiplier != null) {
      if (this.customRewardSettings.rerollMultiplier < 0) {
        // Completely overrides reroll cost to -1 and early exits
        return -1;
      }

      // Otherwise, continue with custom multiplier
      multiplier = this.customRewardSettings.rerollMultiplier;
    }

    const baseMultiplier = Math.min(
      Math.ceil(globalScene.currentBattle.waveIndex / 10) * baseValue * 2 ** this.rerollCount * multiplier,
      Number.MAX_SAFE_INTEGER,
    );

    // Apply Black Sludge to reroll cost
    const modifiedRerollCost = new NumberHolder(baseMultiplier);
    globalScene.applyPlayerItems(TrainerItemEffect.HEAL_SHOP_COST, { numberHolder: modifiedRerollCost });
    return modifiedRerollCost.value;
  }

  getRewardOptions(rewardCount: number): RewardOption[] {
    return generatePlayerRewardOptions(rewardCount, {
      rerollCount: this.rerollCount,
      lockedTiers: globalScene.lockRarityTiers ? this.rarityTiers : undefined,
      customSettings: this.customRewardSettings,
    });
  }

  copy(): SelectRewardPhase {
    return globalScene.phaseManager.create(
      "SelectRewardPhase",
      this.rerollCount,
      this.rarityTiers,
      {
        guaranteedRewardOptions: this.typeOptions,
        rerollMultiplier: this.customRewardSettings?.rerollMultiplier ?? 1,
        allowLuckUpgrades: false,
      },
      true,
    );
  }
}
