import { StatusEffect, type ValidStatusEffect } from "#enums/status-effect";
import { randIntRange } from "#utils/common";
import type { ParseKeys } from "i18next";
import i18next from "i18next";

export class Status {
  public effect: StatusEffect;
  /** Toxic damage is `1/16 max HP * toxicTurnCount` */
  public toxicTurnCount = 0;
  /**
   * The number of turns this Pokemon will remain asleep for, decremented once every time it attempts to use a move.
   * The status will be cured once this reaches 0.
   */
  public sleepTurnsRemaining?: number | undefined;
  /**
   * The number of turns this Pokemon will remain frozen for, decremented once every time it attempts to use a move.
   * The status will be cured once this reaches 0.
   * @remarks
   * Freeze also has a 25% chance to thaw out at the end of each turn; this value merely upper-bounds for its duration.
   */
  public freezeTurnsRemaining?: number | undefined;

  // TODO: Make this take an object?
  constructor(
    effect: ValidStatusEffect,
    toxicTurnCount = 0,
    sleepTurnsRemaining?: number,
    freezeTurnsRemaining?: number,
  ) {
    this.effect = effect;
    this.toxicTurnCount = toxicTurnCount;
    this.sleepTurnsRemaining = sleepTurnsRemaining;
    this.freezeTurnsRemaining = freezeTurnsRemaining;
  }

  incrementTurn(): void {
    this.toxicTurnCount++;
    if (this.sleepTurnsRemaining) {
      this.sleepTurnsRemaining--;
    }
    if (this.freezeTurnsRemaining) {
      this.freezeTurnsRemaining--;
    }
  }

  isPostTurn(): boolean {
    return (
      this.effect === StatusEffect.POISON || this.effect === StatusEffect.TOXIC || this.effect === StatusEffect.BURN
    );
  }
}

function getStatusEffectMessageKey(statusEffect: StatusEffect | undefined): string {
  switch (statusEffect) {
    case StatusEffect.POISON:
      return "statusEffect:poison";
    case StatusEffect.TOXIC:
      return "statusEffect:toxic";
    case StatusEffect.PARALYSIS:
      return "statusEffect:paralysis";
    case StatusEffect.SLEEP:
      return "statusEffect:sleep";
    case StatusEffect.FREEZE:
      return "statusEffect:freeze";
    case StatusEffect.BURN:
      return "statusEffect:burn";
    default:
      return "statusEffect:none";
  }
}

export function getStatusEffectObtainText(
  statusEffect: StatusEffect | undefined,
  pokemonNameWithAffix: string,
  sourceText?: string,
): string {
  if (statusEffect === StatusEffect.NONE) {
    return "";
  }

  if (!sourceText) {
    const i18nKey = `${getStatusEffectMessageKey(statusEffect)}.obtain` as ParseKeys;
    return i18next.t(i18nKey, { pokemonNameWithAffix });
  }
  const i18nKey = `${getStatusEffectMessageKey(statusEffect)}.obtainSource` as ParseKeys;
  return i18next.t(i18nKey, {
    pokemonNameWithAffix,
    sourceText,
  });
}

export function getStatusEffectActivationText(statusEffect: StatusEffect, pokemonNameWithAffix: string): string {
  if (statusEffect === StatusEffect.NONE) {
    return "";
  }
  const i18nKey = `${getStatusEffectMessageKey(statusEffect)}.activation` as ParseKeys;
  return i18next.t(i18nKey, { pokemonNameWithAffix });
}

export function getStatusEffectOverlapText(statusEffect: StatusEffect, pokemonNameWithAffix: string): string {
  if (statusEffect === StatusEffect.NONE) {
    return "";
  }
  const i18nKey = `${getStatusEffectMessageKey(statusEffect)}.overlap` as ParseKeys;
  return i18next.t(i18nKey, { pokemonNameWithAffix });
}

export function getStatusEffectHealText(statusEffect: StatusEffect, pokemonNameWithAffix: string): string {
  if (statusEffect === StatusEffect.NONE) {
    return "";
  }
  const i18nKey = `${getStatusEffectMessageKey(statusEffect)}.heal` as ParseKeys;
  return i18next.t(i18nKey, { pokemonNameWithAffix });
}

/**
 * @returns The localized text for the given status effect's descriptor ("poisoning", "paralysis", etc).
 */
// TODO: Change parameter type to Exclude<StatusEffect, StatusEffect.NONE | StatusEffect.FAINT>
export function getStatusEffectDescriptor(statusEffect: StatusEffect): string {
  if (statusEffect === StatusEffect.NONE) {
    return "";
  }

  return i18next.t(`${getStatusEffectMessageKey(statusEffect)}.description`);
}

export function getStatusEffectCatchRateMultiplier(statusEffect: StatusEffect): number {
  switch (statusEffect) {
    case StatusEffect.POISON:
    case StatusEffect.TOXIC:
    case StatusEffect.PARALYSIS:
    case StatusEffect.BURN:
      return 1.5;
    case StatusEffect.SLEEP:
    case StatusEffect.FREEZE:
      return 2.5;
    case StatusEffect.NONE:
    case StatusEffect.FAINT:
      return 1;
  }
}

/**
 * Returns a random non-volatile StatusEffect
 */
export function generateRandomStatusEffect(): StatusEffect {
  return randIntRange(1, 6);
}

/**
 * Returns a random non-volatile StatusEffect between the two provided
 * @param statusEffectA The first StatusEffect
 * @param statusEffectA The second StatusEffect
 */
export function getRandomStatusEffect(statusEffectA: StatusEffect, statusEffectB: StatusEffect): StatusEffect {
  if (statusEffectA === StatusEffect.NONE || statusEffectA === StatusEffect.FAINT) {
    return statusEffectB;
  }
  if (statusEffectB === StatusEffect.NONE || statusEffectB === StatusEffect.FAINT) {
    return statusEffectA;
  }

  return randIntRange(0, 1) ? statusEffectA : statusEffectB;
}

/**
 * Returns a random non-volatile {@linkcode StatusEffect} between the two provided
 * @param statusA - The first {@linkcode Status}
 * @param statusB - The second `Status`
 * @returns A randomly chosen status from the inputs, or `null` if neither is valid
 */
export function getRandomStatus(statusA: Status | null, statusB: Status | null): Status | null {
  const invalidA = !statusA || statusA.effect === StatusEffect.FAINT || statusA.effect === StatusEffect.NONE;
  const invalidB = !statusB || statusB.effect === StatusEffect.FAINT || statusB.effect === StatusEffect.NONE;
  if (invalidA) {
    return invalidB ? null : statusB;
  }
  if (invalidB) {
    return statusA;
  }

  return randIntRange(0, 1) ? statusA : statusB;
}

/**
 * Gets all non volatile status effects
 * @returns A list containing all non volatile status effects
 */
export function getNonVolatileStatusEffects(): StatusEffect[] {
  return [
    StatusEffect.POISON,
    StatusEffect.TOXIC,
    StatusEffect.PARALYSIS,
    StatusEffect.SLEEP,
    StatusEffect.FREEZE,
    StatusEffect.BURN,
  ];
}

/**
 * Returns whether a status effect is non volatile.
 * Non-volatile status condition is a status that remains after being switched out.
 * @param status The status to check
 */
export function isNonVolatileStatusEffect(status: StatusEffect): boolean {
  return getNonVolatileStatusEffects().includes(status);
}
