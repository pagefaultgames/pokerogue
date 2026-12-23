import { globalScene } from "#app/global-scene";
import { speciesDataRegistry } from "#app/global-species-data-registry";
import type { Phase } from "#app/phase";
import { FusionSpeciesFormEvolution } from "#balance/pokemon-evolutions";
import { EvolutionItemId, RARE_EVOLUTION_ITEM_START } from "#enums/evolution-item";
import { PartyUiMode } from "#enums/party-ui-mode";
import { RewardId } from "#enums/reward-id";
import { SpeciesId } from "#enums/species-id";
import { UiMode } from "#enums/ui-mode";
import type { PlayerPokemon } from "#field/pokemon";
import { PokemonReward, type PokemonRewardParams, type Reward, RewardGenerator } from "#items/reward";
import { type PartyOption, PartyUiHandler } from "#ui/party-ui-handler";
import { toCamelCase } from "#utils/strings";
import i18next from "i18next";

export class EvolutionItemReward extends PokemonReward<RewardId> {
  public readonly evolutionItemId: EvolutionItemId;

  constructor(id: RewardId, evolutionItemId: EvolutionItemId) {
    super(id);
    this.evolutionItemId = evolutionItemId;
  }

  get name(): string {
    return i18next.t(`item:${toCamelCase(EvolutionItemId[this.evolutionItemId])}.name`);
  }

  get description(): string {
    return i18next.t("reward:evolutionItem.description");
  }

  get iconName(): string {
    return EvolutionItemId[this.evolutionItemId].toLowerCase();
  }

  protected override getIneligibilityMessage(pokemon: PlayerPokemon): string | null {
    return pokemon.isEvolutionItemCompatible(this.evolutionItemId) ? null : PartyUiHandler.NoEffectMessage;
  }

  public override equals(other: Reward): boolean {
    return other instanceof EvolutionItemReward && this.evolutionItemId === other.evolutionItemId;
  }

  /**
   * Applies {@linkcode EvolutionItemConsumable}
   * @param playerPokemon The {@linkcode PlayerPokemon} that should evolve via item
   */
  apply({ pokemon }: PokemonRewardParams): void {
    let matchingEvolution = speciesDataRegistry.hasEvolutions(pokemon.species.speciesId)
      ? speciesDataRegistry
          .getEvolutions(pokemon.species.speciesId)
          .find(e => e.item === this.evolutionItemId && e.validate(pokemon, false, e.item!))
      : null;

    if (!matchingEvolution && pokemon.isFusion()) {
      matchingEvolution = speciesDataRegistry
        .getEvolutions(pokemon.fusionSpecies!.speciesId)
        .find(e => e.item === this.evolutionItemId && e.validate(pokemon, true, e.item!));
      if (matchingEvolution) {
        matchingEvolution = new FusionSpeciesFormEvolution(pokemon.species.speciesId, matchingEvolution);
      }
    }

    if (matchingEvolution) {
      globalScene.phaseManager.unshiftNew("EvolutionPhase", pokemon, matchingEvolution, pokemon.level - 1);
    }
  }

  openParty(postApply: () => void, onCancel: () => void, _callingPhase: Phase): void {
    globalScene.ui.setModeWithoutClear(
      UiMode.PARTY,
      PartyUiMode.EVOLUTION_ITEM_REWARD,
      -1,
      (slotIndex: number, _option: PartyOption) => {
        if (slotIndex < 6) {
          // TODO: improve this check here
          const params: PokemonRewardParams = { pokemon: globalScene.getPlayerParty()[slotIndex] };
          this.apply(params);
          globalScene.ui.setMode(UiMode.MESSAGE, true).then(() => {
            postApply();
          });
        } else {
          onCancel();
        }
      },
      this.selectFilter,
      undefined,
      { itemId: this.evolutionItemId },
    );
  }
}

export class EvolutionItemRewardGenerator extends RewardGenerator<EvolutionItemId> {
  private readonly rare: boolean;
  constructor(rare: boolean) {
    super();
    this.rare = rare;
  }

  public override getAllAvailableItems(): EvolutionItemId[] {
    const party = globalScene.getPlayerParty();

    const evolutionItemPool = [
      party
        .filter(
          p =>
            speciesDataRegistry.hasEvolutions(p.species.speciesId)
            && (!p.pauseEvolutions
              || p.species.speciesId === SpeciesId.SLOWPOKE
              || p.species.speciesId === SpeciesId.EEVEE
              || p.species.speciesId === SpeciesId.KIRLIA
              || p.species.speciesId === SpeciesId.SNORUNT),
        )
        .flatMap(p => {
          const evolutions = speciesDataRegistry.getEvolutions(p.species.speciesId);
          return evolutions.filter(e => e.isValidItemEvolution(p));
        }),
      party
        .filter(
          p =>
            p.isFusion()
            && p.fusionSpecies
            && speciesDataRegistry.hasEvolutions(p.fusionSpecies.speciesId)
            && (!p.pauseEvolutions
              || p.fusionSpecies.speciesId === SpeciesId.SLOWPOKE
              || p.fusionSpecies.speciesId === SpeciesId.EEVEE
              || p.fusionSpecies.speciesId === SpeciesId.KIRLIA
              || p.fusionSpecies.speciesId === SpeciesId.SNORUNT),
        )
        .flatMap(p => {
          const evolutions = speciesDataRegistry.getEvolutions(p.fusionSpecies!.speciesId);
          return evolutions.filter(e => e.isValidItemEvolution(p, true));
        }),
    ]
      .flat()
      .flatMap(e => e.item)
      .filter((i): i is EvolutionItemId => !!i && i >= RARE_EVOLUTION_ITEM_START === this.rare);

    return [...new Set(evolutionItemPool)];
  }

  override generateReward(evolutionItemId: EvolutionItemId): EvolutionItemReward {
    return createEvolutionItemReward(evolutionItemId);
  }
}

/**
 * Create an evolution item reward for a specific evolution item.
 * @param evolutionItemId - The evolution item to grant
 */
export function createEvolutionItemReward(evolutionItemId: EvolutionItemId): EvolutionItemReward {
  const id = evolutionItemId >= RARE_EVOLUTION_ITEM_START ? RewardId.RARE_EVOLUTION_ITEM : RewardId.EVOLUTION_ITEM;
  return new EvolutionItemReward(id, evolutionItemId);
}
