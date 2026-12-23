import { audioManager } from "#app/global-audio-manager";
import { globalScene } from "#app/global-scene";
import { UiMode } from "#enums/ui-mode";
import { PokemonReward, Reward } from "#items/reward";
import { generateRewardOptionFromId } from "#items/reward-utils";
import { BattlePhase } from "#phases/battle-phase";
import type { SilentReward } from "#types/rewards";
import type { ConfirmModeConfig } from "#types/ui-types";
import i18next from "i18next";

export class RewardPhase extends BattlePhase {
  // RibbonRewardPhase extends RewardPhase and to make typescript happy
  // we need to use a union type here
  public readonly phaseName: "RewardPhase" | "RibbonRewardPhase" | "GameOverRewardPhase" = "RewardPhase";
  protected reward: Reward;

  constructor(reward: SilentReward | Reward) {
    super();

    this.reward = reward instanceof Reward ? reward : generateRewardOptionFromId(reward)!.reward;
  }

  public override async start() {
    super.start();

    await this.doReward();
  }

  public async doReward(): Promise<void> {
    audioManager.playSound("item_fanfare");
    globalScene.ui.showText(
      i18next.t("battle:rewardGain", {
        modifierName: this.reward.name,
      }),
      {
        callback: () => {
          if (this.reward instanceof PokemonReward) {
            // Set mode back to Message after applying a reward
            const postApply = () => {
              globalScene.ui.setMode(UiMode.MESSAGE);
              this.end();
            };
            // Give player option to skip reward if they press cancel
            const onCancel = () => {
              const confirmMenuConfig: ConfirmModeConfig = {
                yesHandler: () => {
                  globalScene.ui.setMode(UiMode.MESSAGE);
                  this.end();
                  return true;
                },
                noHandler: () => {
                  globalScene.phaseManager.unshiftPhase(this.copy());
                  globalScene.ui.setMode(UiMode.MESSAGE);
                  this.end();
                  return true;
                },
              };
              globalScene.ui.setMode(UiMode.CONFIRM, confirmMenuConfig);
              globalScene.ui.showText("Do you want to skip this reward?");
            };
            this.reward.openParty(postApply, onCancel, this);
          } else {
            this.reward.apply({});
            globalScene.updateItemBar(true);
            this.end();
          }
        },
      },
    );
  }

  copy(): RewardPhase {
    return globalScene.phaseManager.create("RewardPhase", this.reward);
  }
}
