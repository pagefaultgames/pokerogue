import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import { allHeldItems } from "#data/data-lists";
import type { SpeciesFormChange } from "#data/pokemon-forms";
import { isWeatherSuppressed } from "#data/weather";
import { AbilityId } from "#enums/ability-id";
import { Challenges } from "#enums/challenges";
import type { FormChangeItemId } from "#enums/form-change-item-id";
import { MoveId } from "#enums/move-id";
import { SpeciesFormKey } from "#enums/species-form-key";
import { StatusEffect } from "#enums/status-effect";
import type { TimeOfDay } from "#enums/time-of-day";
import { WeatherType } from "#enums/weather-type";
import type { Pokemon } from "#field/pokemon";
import type { Constructor } from "#types/common";
import { coerceArray } from "#utils/array";
import { toCamelCase } from "#utils/strings";
import i18next from "i18next";

export abstract class SpeciesFormChangeTrigger {
  get description(): string {
    return "";
  }

  canChange(_pokemon: Pokemon): boolean {
    return true;
  }

  hasTriggerType(triggerType: Constructor<SpeciesFormChangeTrigger>): boolean {
    return this instanceof triggerType;
  }
}

// The description should be empty so it does not show up in the Pokédex.
export class SpeciesFormChangeManualTrigger extends SpeciesFormChangeTrigger {}

export class SpeciesFormChangeAbilityTrigger extends SpeciesFormChangeTrigger {
  get description(): string {
    return i18next.t("pokemonEvolutions:forms.ability");
  }
}

export class SpeciesFormChangeCompoundTrigger {
  public triggers: SpeciesFormChangeTrigger[];

  constructor(...triggers: SpeciesFormChangeTrigger[]) {
    this.triggers = triggers;
  }

  get description(): string {
    return this.triggers
      .filter(trigger => trigger?.description?.length > 0)
      .map(trigger => trigger.description)
      .join(", ");
  }

  canChange(pokemon: Pokemon): boolean {
    for (const trigger of this.triggers) {
      if (!trigger.canChange(pokemon)) {
        return false;
      }
    }

    return true;
  }

  hasTriggerType(triggerType: Constructor<SpeciesFormChangeTrigger>): boolean {
    return !!this.triggers.find(t => t.hasTriggerType(triggerType));
  }
}

export class SpeciesFormChangeItemTrigger extends SpeciesFormChangeTrigger {
  public item: FormChangeItemId;
  public active: boolean;

  constructor(item: FormChangeItemId, active = true) {
    super();
    this.item = item;
    this.active = active;
  }

  get description(): string {
    return this.active
      ? i18next.t("pokemonEvolutions:forms.item", {
          item: allHeldItems[this.item].name,
        })
      : i18next.t("pokemonEvolutions:forms.deactivateItem", {
          item: allHeldItems[this.item].name,
        });
  }

  canChange(pokemon: Pokemon): boolean {
    const matchItem = pokemon.heldItemManager.getItemSpecs(this.item);
    if (!matchItem) {
      return false;
    }
    console.log("CAN CHANGE FORMS:", matchItem.active === this.active);
    return matchItem.active === this.active;
  }
}

export class SpeciesFormChangeTimeOfDayTrigger extends SpeciesFormChangeTrigger {
  public timesOfDay: TimeOfDay[];

  constructor(...timesOfDay: TimeOfDay[]) {
    super();
    this.timesOfDay = timesOfDay;
  }

  get description(): string {
    return i18next.t("pokemonEvolutions:forms.timeOfDay");
  }

  canChange(_pokemon: Pokemon): boolean {
    return this.timesOfDay.indexOf(globalScene.arena.getTimeOfDay()) > -1;
  }
}
export class SpeciesFormChangeActiveTrigger extends SpeciesFormChangeTrigger {
  public active: boolean;

  constructor(active = false) {
    super();
    this.active = active;
  }

  get description(): string {
    return this.active ? i18next.t("pokemonEvolutions:forms.enter") : i18next.t("pokemonEvolutions:forms.leave");
  }

  canChange(pokemon: Pokemon): boolean {
    return pokemon.isActive(true) === this.active;
  }
}

/** Form change trigger fired before a Pokemon is sent out onto the field. */
export class SpeciesFormChangePreSummonTrigger extends SpeciesFormChangeTrigger {
  get description(): string {
    return i18next.t("pokemonEvolutions:forms.enter");
  }

  canChange(pokemon: Pokemon): boolean {
    return pokemon.isAllowedInBattle();
  }
}

/** Form change trigger fired when a Pokemon's battle state resets on an arena transition. */
export class SpeciesFormChangeArenaResetTrigger extends SpeciesFormChangeTrigger {
  get description(): string {
    return i18next.t("pokemonEvolutions:forms.leave");
  }

  canChange(_pokemon: Pokemon): boolean {
    return true;
  }
}

export class SpeciesFormChangeStatusEffectTrigger extends SpeciesFormChangeTrigger {
  public readonly statusEffects: readonly StatusEffect[];
  public invert: boolean;

  constructor(statusEffects: StatusEffect | StatusEffect[], invert = false) {
    super();
    this.statusEffects = coerceArray(statusEffects);
    this.invert = invert;
  }

  get description(): string {
    return i18next.t("pokemonEvolutions:forms.statusEffect");
  }

  canChange(pokemon: Pokemon): boolean {
    return this.statusEffects.indexOf(pokemon.status?.effect || StatusEffect.NONE) > -1 !== this.invert;
  }
}

export class SpeciesFormChangeMoveLearnedTrigger extends SpeciesFormChangeTrigger {
  public move: MoveId;
  public known: boolean;

  constructor(move: MoveId, known = true) {
    super();
    this.move = move;
    this.known = known;
  }

  get description(): string {
    const moveKey = toCamelCase(MoveId[this.move]);
    return this.known
      ? i18next.t("pokemonEvolutions:forms.moveLearned", {
          move: i18next.t(`move:${moveKey}.name`),
        })
      : i18next.t("pokemonEvolutions:forms.moveForgotten", {
          move: i18next.t(`move:${moveKey}.name`),
        });
  }

  canChange(pokemon: Pokemon): boolean {
    return pokemon.moveset.filter(m => m.moveId === this.move).length > 0 === this.known;
  }
}

export abstract class SpeciesFormChangeMoveTrigger extends SpeciesFormChangeTrigger {
  public movePredicate: (m: MoveId) => boolean;
  public used: boolean;

  constructor(move: MoveId | ((m: MoveId) => boolean), used = true) {
    super();
    this.movePredicate = typeof move === "function" ? move : (m: MoveId) => m === move;
    this.used = used;
  }
}

export class SpeciesFormChangePreMoveTrigger extends SpeciesFormChangeMoveTrigger {
  get description(): string {
    return i18next.t("pokemonEvolutions:forms.preMove");
  }

  canChange(pokemon: Pokemon): boolean {
    const command = globalScene.currentBattle.turnCommands[pokemon.getBattlerIndex()];
    return !!command?.move && this.movePredicate(command.move.move) === this.used;
  }
}

export class SpeciesFormChangePostMoveTrigger extends SpeciesFormChangeMoveTrigger {
  get description(): string {
    return i18next.t("pokemonEvolutions:forms.postMove");
  }

  canChange(pokemon: Pokemon): boolean {
    const lastMove = pokemon.getLastXMoves(1).at(0);
    if (!lastMove) {
      return false;
    }
    return this.movePredicate(lastMove.move) === this.used;
  }
}

export class MeloettaFormChangePostMoveTrigger extends SpeciesFormChangePostMoveTrigger {
  get description(): string {
    return i18next.t("pokemonEvolutions:forms.move", {
      move: i18next.t("move:relicSong.name"),
    });
  }

  override canChange(pokemon: Pokemon): boolean {
    if (globalScene.gameMode.hasChallenge(Challenges.SINGLE_TYPE)) {
      return false;
    }
    // Meloetta will not transform if it has the ability Sheer Force when using Relic Song
    if (pokemon.hasAbility(AbilityId.SHEER_FORCE)) {
      return false;
    }
    return super.canChange(pokemon);
  }
}

export class SpeciesDefaultFormMatchTrigger extends SpeciesFormChangeTrigger {
  private formKey: string;

  constructor(formKey: string) {
    super();
    this.formKey = formKey;
  }

  get description(): string {
    return "";
  }

  canChange(pokemon: Pokemon): boolean {
    return (
      this.formKey
      === pokemon.species.forms[
        globalScene.getSpeciesFormIndex(pokemon.species, pokemon.gender, pokemon.getNature(), true)
      ].formKey
    );
  }
}

/**
 * Class used for triggering form changes based on the user's Tera type.
 * Used by Ogerpon and Terapagos.
 */
export class SpeciesFormChangeTeraTrigger extends SpeciesFormChangeTrigger {
  get description(): string {
    return i18next.t("pokemonEvolutions:forms.tera");
  }
}

/**
 * Class used for triggering form changes based on the user's lapsed Tera type.
 * Used by Ogerpon and Terapagos.
 */
export class SpeciesFormChangeLapseTeraTrigger extends SpeciesFormChangeTrigger {
  get description(): string {
    return i18next.t("pokemonEvolutions:forms.teraLapse");
  }
}

/**
 * Class used for triggering form changes based on weather.
 * Used by Castform and Cherrim.
 */
export class SpeciesFormChangeWeatherTrigger extends SpeciesFormChangeTrigger {
  /** The ability that  triggers the form change */
  public ability: AbilityId;
  /** The list of weathers that trigger the form change */
  public readonly weathers: readonly WeatherType[];

  constructor(ability: AbilityId, weathers: readonly WeatherType[]) {
    super();
    this.ability = ability;
    this.weathers = weathers;
  }

  get description(): string {
    return i18next.t("pokemonEvolutions:forms.weather");
  }

  /**
   * Checks if the Pokemon has the required ability and is in the correct weather while
   * the weather or ability is also not suppressed.
   * @param pokemon - The pokemon that is trying to do the form change
   * @returns `true` if the Pokemon can change forms, `false` otherwise
   */
  canChange(pokemon: Pokemon): boolean {
    const currentWeather = globalScene.arena.weather?.weatherType ?? WeatherType.NONE;
    const isAbilitySuppressed = pokemon.summonData.abilitySuppressed;

    return (
      !isAbilitySuppressed
      && !isWeatherSuppressed()
      && pokemon.hasAbility(this.ability)
      && this.weathers.includes(currentWeather)
    );
  }
}

/**
 * Class used for reverting to the original form when the weather runs out
 * or when the user loses the ability/is suppressed.
 * Used by Castform and Cherrim.
 */
export class SpeciesFormChangeRevertWeatherFormTrigger extends SpeciesFormChangeTrigger {
  /** The ability that triggers the form change*/
  public ability: AbilityId;
  /** The list of weathers that will also trigger a form change to original form */
  public readonly weathers: readonly WeatherType[];

  constructor(ability: AbilityId, weathers: readonly WeatherType[]) {
    super();
    this.ability = ability;
    this.weathers = weathers;
  }

  get description(): string {
    return i18next.t("pokemonEvolutions:forms.weatherRevert");
  }

  /**
   * Checks if the Pokemon has the required ability and the weather is one that will revert
   * the Pokemon to its original form or the weather or ability is suppressed
   * @param pokemon the pokemon that is trying to do the form change
   * @returns `true` if the Pokemon will revert to its original form, `false` otherwise
   */
  canChange(pokemon: Pokemon): boolean {
    if (pokemon.hasAbility(this.ability, false, true)) {
      const currentWeather = globalScene.arena.weather?.weatherType ?? WeatherType.NONE;
      const isAbilitySuppressed = pokemon.summonData.abilitySuppressed;
      const summonDataAbility = pokemon.summonData.ability;
      const isAbilityChanged = summonDataAbility !== this.ability && summonDataAbility !== AbilityId.NONE;

      if (this.weathers.includes(currentWeather) || isWeatherSuppressed() || isAbilitySuppressed || isAbilityChanged) {
        return true;
      }
    }
    return false;
  }
}

export function getSpeciesFormChangeMessage(pokemon: Pokemon, formChange: SpeciesFormChange, preName: string): string {
  const formKey = formChange.formKey;
  const isMega = formKey.indexOf(SpeciesFormKey.MEGA) > -1;
  const isGmax = formKey.indexOf(SpeciesFormKey.GIGANTAMAX) > -1;
  const isEmax = formKey.indexOf(SpeciesFormKey.ETERNAMAX) > -1;
  const isRevert = !isMega && formChange.formKey === pokemon.species.forms[0].formKey;
  if (isMega) {
    return i18next.t("battlePokemonForm:megaChange", {
      preName,
      pokemonName: pokemon.name,
    });
  }
  if (isGmax) {
    return i18next.t("battlePokemonForm:gigantamaxChange", {
      preName,
      pokemonName: pokemon.name,
    });
  }
  if (isEmax) {
    return i18next.t("battlePokemonForm:eternamaxChange", {
      preName,
      pokemonName: pokemon.name,
    });
  }
  if (isRevert) {
    return i18next.t("battlePokemonForm:revertChange", {
      pokemonName: getPokemonNameWithAffix(pokemon),
    });
  }
  if (pokemon.getAbility().id === AbilityId.DISGUISE) {
    return i18next.t("battlePokemonForm:disguiseChange");
  }
  return i18next.t("battlePokemonForm:formChange", { preName });
}
