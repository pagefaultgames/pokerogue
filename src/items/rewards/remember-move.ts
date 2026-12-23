import { globalScene } from "#app/global-scene";
import { LearnMoveType } from "#enums/learn-move-type";
import { PartyUiMode } from "#enums/party-ui-mode";
import { RewardId } from "#enums/reward-id";
import { UiMode } from "#enums/ui-mode";
import type { PlayerPokemon } from "#field/pokemon";
import { type PokemonMoveRecallRewardParams, PokemonReward } from "#items/reward";
import type { SelectRewardPhase } from "#phases/select-reward-phase";
import { type PartyOption, PartyUiHandler } from "#ui/party-ui-handler";

export class RememberMoveReward extends PokemonReward<RewardId> {
  private postApply: () => void;

  constructor(localeKey: string, iconImage: string) {
    super(RewardId.MEMORY_MUSHROOM, { localeKey, iconName: iconImage });
  }

  protected override getIneligibilityMessage(pokemon: PlayerPokemon): string | null {
    return pokemon.getLearnableLevelMoves().length === 0 ? PartyUiHandler.NoEffectMessage : null;
  }

  /**
   * Applies {@linkcode RememberMoveConsumable}
   * @param playerPokemon The {@linkcode PlayerPokemon} that should remember the move
   */
  apply({ pokemon, moveIndex }: PokemonMoveRecallRewardParams): void {
    globalScene.phaseManager.unshiftNew(
      "LearnMovePhase",
      globalScene.getPlayerParty().indexOf(pokemon as PlayerPokemon),
      pokemon.getLearnableLevelMoves()[moveIndex][1],
      LearnMoveType.MEMORY,
      this.postApply,
    );
  }

  openParty(postApply: () => void, onCancel: () => void, callingPhase: SelectRewardPhase): void {
    this.postApply = postApply;

    globalScene.ui.setModeWithoutClear(
      UiMode.PARTY,
      PartyUiMode.REMEMBER_MOVE_REWARD,
      -1,
      (slotIndex: number, option: PartyOption) => {
        if (slotIndex < 6) {
          // TODO: improve this check here
          const params: PokemonMoveRecallRewardParams = {
            pokemon: globalScene.getPlayerParty()[slotIndex],
            moveIndex: option,
          };
          this.apply(params);
          globalScene.ui.setMode(UiMode.MESSAGE, true).then(() => {
            globalScene.phaseManager.unshiftPhase(callingPhase.copy());
            callingPhase.end();
          });
        } else {
          onCancel();
        }
      },
      this.selectFilter,
    );
  }
}
