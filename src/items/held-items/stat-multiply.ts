import { speciesDataRegistry } from "#app/global-species-data-registry";
import { HeldItemEffect } from "#enums/held-item-effect";
import type { SpeciesId } from "#enums/species-id";
import type { Stat } from "#enums/stat";
import type { Pokemon } from "#field/pokemon";
import { HeldItemAttr } from "#items/held-item-attr";
import type { StatBoostParams } from "#types/held-item-parameter";
import type { NonEmptyTuple } from "type-fest";

/**
 * Class used for held items that boost specific stats by a multiplicative amount.
 */
abstract class StatMultiplyHeldItemAttr extends HeldItemAttr<typeof HeldItemEffect.STAT_MULTIPLY> {
  public override readonly effect = HeldItemEffect.STAT_MULTIPLY;
  /** The stats to multiply */
  protected readonly stats: readonly Stat[];
  /**
   * The multiplier to apply to `stats`; must be strictly positive
   */
  protected readonly multiplier: number;

  constructor(stats: NonEmptyTuple<Stat>, multiplier: number) {
    super();

    this.stats = stats;
    this.multiplier = multiplier;
  }

  public override shouldApply({ stat }: StatBoostParams): boolean {
    return this.stats.includes(stat);
  }

  public override apply({ statHolder }: StatBoostParams): void {
    statHolder.value *= this.multiplier;
  }
}

/**
 * Attribute used for held items that only boost stats of pre-evolved pokemon.
 */
export class EvolutionStatBoostHeldItemAttr extends StatMultiplyHeldItemAttr {
  public override shouldApply(params: StatBoostParams): boolean {
    if (!super.shouldApply(params)) {
      return false;
    }
    const { pokemon } = params;
    const isUnevolved = speciesDataRegistry.hasEvolutions(pokemon.getSpeciesForm(true).speciesId);
    if (isUnevolved) {
      // Dynamax/G-Max pokemon can never benefit from eviolite, even if their root species is unevolved
      return !pokemon.isMax();
    }

    // check for fusion that has eviolite
    return pokemon.isFusion() && speciesDataRegistry.hasEvolutions(pokemon.getFusionSpeciesForm(true).speciesId);
  }

  public override apply({ pokemon, statHolder }: StatBoostParams): void {
    const isUnevolved = speciesDataRegistry.hasEvolutions(pokemon.getSpeciesForm(true).speciesId);
    const isFusion = pokemon.isFusion();
    const isFusionUnevolved =
      isFusion && speciesDataRegistry.hasEvolutions(pokemon.getFusionSpeciesForm(true).speciesId);

    let boost = this.multiplier - 1;
    if (isFusion && isFusionUnevolved !== isUnevolved) {
      // Halve the boost if 1/2 of a fused pokemon is unevolved.
      boost /= 2;
    }

    statHolder.value *= 1 + boost;
  }
}

export class SpeciesStatBoostHeldItemAttr extends StatMultiplyHeldItemAttr {
  /** The species that the held item's stat boost(s) apply to */
  private readonly species: NonEmptyTuple<SpeciesId>;

  constructor(stats: NonEmptyTuple<Stat>, multiplier: number, species: NonEmptyTuple<SpeciesId>) {
    super(stats, multiplier);
    this.species = species;
  }

  /**
   * Check whether this item's stat boost applies to the given Pokemon's species (or fusion species).
   * @param pokemon - The {@linkcode Pokemon} to check
   * @returns Whether `pokemon` (or its fusion species) is one of the boosted species
   */
  public matchesSpecies(pokemon: Pokemon): boolean {
    return (
      this.species.includes(pokemon.getSpeciesForm(true).speciesId)
      || (pokemon.isFusion() && this.species.includes(pokemon.getFusionSpeciesForm(true).speciesId))
    );
  }

  public override shouldApply(params: StatBoostParams): boolean {
    return super.shouldApply(params) && this.matchesSpecies(params.pokemon);
  }
}
