import { globalScene } from "#app/global-scene";
import { getNatureName, getNatureStatMultiplier } from "#data/nature";
import { Nature } from "#enums/nature";
import { RewardId } from "#enums/reward-id";
import { Stat } from "#enums/stat";
import type { PlayerPokemon } from "#field/pokemon";
import { PokemonReward, type PokemonRewardParams, type Reward, RewardGenerator } from "#items/reward";
import { PartyUiHandler } from "#ui/party-ui-handler";
import { getEnumKeys, getEnumValues } from "#utils/enums";
import i18next from "i18next";

export class PokemonNatureChangeReward extends PokemonReward<RewardId> {
  public readonly nature: Nature;

  constructor(nature: Nature) {
    super(RewardId.MINT);
    this.nature = nature;
  }

  get name(): string {
    return i18next.t("reward:pokemonNatureChange.name", {
      natureName: getNatureName(this.nature),
    });
  }

  get description(): string {
    return i18next.t("reward:pokemonNatureChange.description", {
      natureName: getNatureName(this.nature, true, true, true),
    });
  }

  get iconName(): string {
    const boostedStat = getEnumKeys(Stat).find(s => getNatureStatMultiplier(this.nature, Stat[s]) > 1);
    return `mint_${boostedStat?.toLowerCase() || "neutral"}`;
  }

  protected override getIneligibilityMessage(pokemon: PlayerPokemon): string | null {
    return pokemon.getNature() === this.nature ? PartyUiHandler.NoEffectMessage : null;
  }

  public override equals(other: Reward): boolean {
    return other instanceof PokemonNatureChangeReward && this.nature === other.nature;
  }

  /**
   * Applies {@linkcode PokemonNatureChangeConsumable}
   * @param playerPokemon {@linkcode PlayerPokemon} to apply the {@linkcode Nature} change to
   */
  apply({ pokemon }: PokemonRewardParams): void {
    pokemon.setCustomNature(this.nature);
    globalScene.gameData.unlockSpeciesNature(pokemon.species, this.nature);
  }
}

export class MintRewardGenerator extends RewardGenerator<Nature, PokemonNatureChangeReward> {
  public override getAllAvailableItems(): Nature[] {
    return getEnumValues(Nature);
  }

  protected override generateReward(nature: Nature): PokemonNatureChangeReward {
    return createMintReward(nature);
  }
}

/**
 * Create a nature mint reward for a specific nature.
 * @param nature - The nature to change to
 */
export function createMintReward(nature: Nature): PokemonNatureChangeReward {
  return new PokemonNatureChangeReward(nature);
}
