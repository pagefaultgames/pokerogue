import { BattlerTagType } from "#enums/battler-tag-type";
import { RewardId } from "#enums/reward-id";
import type { PlayerPokemon } from "#field/pokemon";
import { PokemonReward, type PokemonRewardParams } from "#items/reward";
import { PartyUiHandler } from "#ui/party-ui-handler";
import i18next from "i18next";

export class PokemonStatusHealReward extends PokemonReward<RewardId> {
  constructor(localeKey: string, iconImage: string) {
    super(RewardId.FULL_HEAL, { localeKey, iconName: iconImage });
  }

  override get description(): string {
    return i18next.t("reward:pokemonStatusHeal.description");
  }

  protected override getIneligibilityMessage(pokemon: PlayerPokemon): string | null {
    if (!pokemon.hp || (!pokemon.status && !pokemon.getTag(BattlerTagType.CONFUSED))) {
      return PartyUiHandler.NoEffectMessage;
    }
    return null;
  }

  apply({ pokemon }: PokemonRewardParams): boolean {
    pokemon.resetStatus(true, true, false, false);
    return true;
  }
}
