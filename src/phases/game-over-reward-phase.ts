import { audioManager } from "#app/global-audio-manager";
import { globalScene } from "#app/global-scene";
import { UiMode } from "#enums/ui-mode";
import { applyReward } from "#items/reward-utils";
import { RewardPhase } from "#phases/reward-phase";
import i18next from "i18next";

export class GameOverRewardPhase extends RewardPhase {
  public readonly phaseName = "GameOverRewardPhase";
  public override async doReward(): Promise<void> {
    const { promise, resolve } = Promise.withResolvers<void>();

    applyReward(this.reward, {});

    audioManager.playSound("se/level_up_fanfare");
    await globalScene.ui.setMode(UiMode.MESSAGE);
    await globalScene.ui.fadeIn(250);
    globalScene.ui.showText(i18next.t("battle:rewardGain", { modifierName: this.reward.name }), {
      callback: () => {
        globalScene.time.delayedCall(1500, () => globalScene.arenaBg.setVisible(true));
        resolve();
      },
      prompt: true,
      promptDelay: 1500,
    });
    
    return await promise;
  }
}
