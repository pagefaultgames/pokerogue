import { audioManager } from "#app/global-audio-manager";
import { globalScene } from "#app/global-scene";
import type { PokemonSpecies } from "#data/pokemon-species";
import { UiMode } from "#enums/ui-mode";
import { applyReward } from "#items/reward-utils";
import { RewardPhase } from "#phases/reward-phase";
import type { SilentReward } from "#types/rewards";
import i18next from "i18next";

export class RibbonRewardPhase extends RewardPhase {
  public readonly phaseName = "RibbonRewardPhase";

  private readonly species: PokemonSpecies;

  constructor(rewardId: SilentReward, species: PokemonSpecies) {
    super(rewardId);

    this.species = species;
  }

  public override async doReward(): Promise<void> {
    applyReward(this.reward, {});
    audioManager.playSound("se/level_up_fanfare");
    await globalScene.ui.setMode(UiMode.MESSAGE);
    await globalScene.ui.showTextPromise(
      i18next.t("battle:beatModeFirstTime", {
        speciesName: this.species.name,
        gameMode: globalScene.gameMode.getName(),
        newModifier: this.reward.name,
      }),
      { promptDelay: 1500 },
    );
  }
}
