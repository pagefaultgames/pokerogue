import { audioManager } from "#app/global-audio-manager";
import { globalScene } from "#app/global-scene";
import type { Reward } from "#items/reward";
import { applyReward, generateRewardOptionFromId } from "#items/reward-utils";
import { BattlePhase } from "#phases/battle-phase";
import type { SilentReward } from "#types/rewards";
import i18next from "i18next";

export class RewardPhase extends BattlePhase {
  // RibbonRewardPhase extends RewardPhase and to make typescript happy
  // we need to use a union type here
  public readonly phaseName: "RewardPhase" | "RibbonRewardPhase" | "GameOverRewardPhase" = "RewardPhase";
  protected reward: Reward;

  constructor(rewardId: SilentReward) {
    super();

    this.reward = generateRewardOptionFromId(rewardId)!.reward;
  }

  public override async start() {
    super.start();

    await this.doReward().then(() => this.end());
  }

  public async doReward(): Promise<void> {
    applyReward(this.reward, {});
    audioManager.playSound("item_fanfare");
    await globalScene.ui.showTextPromise(i18next.t("battle:rewardGain", { modifierName: this.reward.name }));
  }
}
