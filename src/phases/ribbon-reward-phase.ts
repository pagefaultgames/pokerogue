import { audioManager } from "#app/global-audio-manager";
import { globalScene } from "#app/global-scene";
import type { PokemonSpecies } from "#data/pokemon-species";
import { UiMode } from "#enums/ui-mode";
import type { Reward } from "#items/reward";
import { RewardPhase } from "#phases/reward-phase";
import type { SilentReward } from "#types/rewards";
import i18next from "i18next";

export class RibbonRewardPhase extends RewardPhase {
  public readonly phaseName = "RibbonRewardPhase";

  private readonly species: PokemonSpecies;

  constructor(reward: SilentReward | Reward, species: PokemonSpecies) {
    super(reward);

    this.species = species;
  }

  public override async doReward(): Promise<void> {
    audioManager.playSound("se/level_up_fanfare");
    await globalScene.ui.setMode(UiMode.MESSAGE);
    globalScene.ui.showText(
      i18next.t("battle:beatModeFirstTime", {
        speciesName: this.species.name,
        gameMode: globalScene.gameMode.getName(),
        newModifier: this.reward.name,
      }),
      {
        callback: () => {
          super.doReward();
        },
        promptDelay: 1500 
      },
    );
  }
}
