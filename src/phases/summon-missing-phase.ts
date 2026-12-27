import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { SummonPhase } from "#phases/summon-phase";
import i18next from "i18next";

// TODO Do we still need to have this? It's very defensive and I don't think it's possible to reach anymore
export class SummonMissingPhase extends SummonPhase {
  public readonly phaseName = "SummonMissingPhase";
  protected async preSummon(): Promise<void> {
    await this.applyPreSummonEffects(this.getPokemon());
    globalScene.ui.showText(
      i18next.t("battle:sendOutPokemon", {
        pokemonName: getPokemonNameWithAffix(this.getPokemon()),
      }),
    );
    globalScene.time.delayedCall(250, () => this.summon());
  }
}
