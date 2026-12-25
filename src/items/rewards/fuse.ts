import { RewardId } from "#enums/reward-id";
import type { PlayerPokemon } from "#field/pokemon";
import { type PokemonFusionRewardParams, PokemonReward, type PokemonRewardTarget } from "#items/reward";
import { PartyUiHandler } from "#ui/party-ui-handler";
import i18next from "i18next";

export class FusePokemonReward extends PokemonReward<RewardId> {
  constructor(localeKey: string, iconImage: string) {
    super(RewardId.DNA_SPLICERS, { localeKey, iconName: iconImage });
  }

  override get description(): string {
    return i18next.t("reward:fusePokemon.description");
  }

  protected override getIneligibilityMessage(pokemon: PlayerPokemon): string | null {
    return pokemon.isFusion() ? PartyUiHandler.NoEffectMessage : null;
  }

  /**
   * Applies {@linkcode FusePokemonConsumable}
   * @param playerPokemon {@linkcode PlayerPokemon} that should be fused
   * @param playerPokemon2 {@linkcode PlayerPokemon} that should be fused with {@linkcode playerPokemon}
   */
  apply({ pokemon, pokemon2 }: PokemonFusionRewardParams): void {
    pokemon.fuse(pokemon2);
  }

  public override getTarget(): PokemonRewardTarget {
    return { kind: "splice" };
  }
}
