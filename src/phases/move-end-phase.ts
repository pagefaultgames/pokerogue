import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { globalScene } from "#app/global-scene";
import { ArenaTagSide } from "#enums/arena-tag-side";
import type { BattlerIndex } from "#enums/battler-index";
import { BattlerTagLapseType } from "#enums/battler-tag-lapse-type";
import { HeldItemEffect } from "#enums/held-item-effect";
import type { Pokemon } from "#field/pokemon";
import { PokemonPhase } from "#phases/pokemon-phase";
import { applyHeldItems } from "#utils/apply-held-items";
import { inSpeedOrder } from "#utils/speed-order-generator";

export class MoveEndPhase extends PokemonPhase {
  public readonly phaseName = "MoveEndPhase";
  /**
   * Whether the current move was a follow-up attack or not.
   * Used to prevent ticking down Encore and similar effects when copying moves.
   */
  private readonly wasFollowUp: boolean;

  /** Targets from the preceding MovePhase */
  private readonly targets: Pokemon[];
  constructor(battlerIndex: BattlerIndex, targets: Pokemon[], wasFollowUp = false) {
    super(battlerIndex);

    this.targets = targets;
    this.wasFollowUp = wasFollowUp;
  }

  start() {
    super.start();

    // It's easiest to handle Leppa here due to all the different branches
    // That Move/MEP phases can take, but there may be inaccuracies.
    // e.g. Both mons have leppa berries and a Spite use causes both to
    // go to 0 pp, whose leppa goes first? Similarly, should exp gain or
    // leppa proc first on a KO?
    for (const pokemon of inSpeedOrder(ArenaTagSide.BOTH)) {
      const params = { pokemon };
      applyHeldItems(HeldItemEffect.BERRY_PP, params);
      // If a Pokemon somehow made it to the end of the turn without activating
      // a health based berry, activate it here. Will not double activate in
      // case a healing berry has already been used.
      applyHeldItems(HeldItemEffect.BERRY_HALF_HP, params);
      applyHeldItems(HeldItemEffect.BERRY_PINCH, params);
    }

    const pokemon = this.getPokemon();

    // Reset hit-related temporary data.
    // TODO: These properties should be stored inside a "move in flight" object,
    // which this Phase would promptly destroy
    if (pokemon) {
      pokemon.turnData.hitsLeft = -1;
    }

    if (!this.wasFollowUp && pokemon?.isActive(true)) {
      pokemon.lapseTags(BattlerTagLapseType.AFTER_MOVE);
    }

    // Remove effects which were set on a Pokemon which removes them on summon (i.e. via Mold Breaker)
    globalScene.arena.setIgnoreAbilities(false);
    for (const target of this.targets) {
      if (target) {
        applyAbAttrs("PostSummonRemoveEffectAbAttr", { pokemon: target });
      }
    }

    this.end();
  }
}
