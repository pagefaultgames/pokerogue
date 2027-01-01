import { RewardId } from "#enums/reward-id";
import type { PlayerPokemon } from "#field/pokemon";
import { type PokemonMoveRecallRewardParams, PokemonReward, type PokemonRewardTarget } from "#items/reward";
import { PartyUiHandler } from "#ui/party-ui-handler";

export class RememberMoveReward extends PokemonReward<RewardId> {
  constructor(localeKey: string, iconImage: string) {
    super(RewardId.MEMORY_MUSHROOM, { localeKey, iconName: iconImage });
  }

  protected override getIneligibilityMessage(pokemon: PlayerPokemon): string | null {
    return pokemon.getLearnableLevelMoves().length === 0 ? PartyUiHandler.NoEffectMessage : null;
  }

  /**
   * Applies {@linkcode RememberMoveConsumable}
   */
  apply(_params: PokemonMoveRecallRewardParams): void {}

  public override getTarget(): PokemonRewardTarget {
    return { kind: "rememberMove" };
  }
}
