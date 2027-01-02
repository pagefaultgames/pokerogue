import { audioManager } from "#app/global-audio-manager";
import { globalScene } from "#app/global-scene";
import { getPokemonNameWithAffix } from "#app/messages";
import type { BattlerIndex } from "#enums/battler-index";
import { BattlerTagType } from "#enums/battler-tag-type";
import { BATTLE_STATS, EFFECTIVE_STATS } from "#enums/stat";
import { TempMovesetReplacedEvent } from "#events/battle-scene";
import { PokemonMove } from "#moves/pokemon-move";
import { PokemonPhase } from "#phases/pokemon-phase";
import i18next from "i18next";

/**
 * Transforms a Pokemon into another Pokemon on the field.
 * Used for Transform (move) and Imposter (ability)
 */
export class PokemonTransformPhase extends PokemonPhase {
  public readonly phaseName = "PokemonTransformPhase";
  protected targetIndex: BattlerIndex;
  private playSound: boolean;

  constructor(userIndex: BattlerIndex, targetIndex: BattlerIndex, playSound = false) {
    super(userIndex);

    this.targetIndex = targetIndex;
    this.playSound = playSound;
  }

  public override start(): void {
    const user = this.getPokemon();
    const target = globalScene.getField()[this.targetIndex];

    if (!target) {
      this.end();
      return;
    }

    user.summonData.speciesForm = target.getSpeciesForm();
    user.summonData.ability = target.getAbility().id;
    user.summonData.gender = target.getGender();

    // Power Trick's effect is removed after using Transform
    user.removeTag(BattlerTagType.POWER_TRICK);

    // Copy all stats (except HP)
    for (const s of EFFECTIVE_STATS) {
      user.setStat(s, target.getStat(s, false), false);
    }

    // Copy all stat stages
    for (const s of BATTLE_STATS) {
      user.setStatStage(s, target.getStatStage(s));
    }

    const targetMoveset = target.getMoveset();
    const newMoveset = targetMoveset.map(
      // If PP value is less than 5, do nothing. If greater, we need to reduce the value to 5.
      oldMove => new PokemonMove(oldMove.moveId, 0, 0, Math.min(oldMove.getMove().pp, 5)),
    );
    user.summonData.moveset = newMoveset;

    this.emitMovesetChange(targetMoveset, newMoveset);

    // TODO: This should fallback to the target's original typing if none are left (from Burn Up, etc.)
    user.summonData.types = target.getTypes({ includeTeraType: false });

    const promises = [user.updateInfo()];

    if (this.playSound) {
      audioManager.playSound("battle_anims/PRSFX- Transform");
    }

    globalScene.phaseManager.queueMessage(
      i18next.t("abilityTriggers:postSummonTransform", {
        pokemonNameWithAffix: getPokemonNameWithAffix(user),
        targetName: target.name,
      }),
    );

    promises.push(
      user.loadAssets(false).then(() => {
        user.playAnim();
        user.updateInfo();
        // If the new ability activates immediately, it needs to happen after all the transform animations
        user.setTempAbility(target.getAbility().id);
      }),
    );

    Promise.allSettled(promises).then(() => this.end());
  }

  /**
   * Emit events upon transforming and changing movesets.
   * @param targetMoveset - The target's original moveset
   * @param newMoveset - The new temporary moveset copied onto the user
   */
  private emitMovesetChange(targetMoveset: readonly PokemonMove[], newMoveset: readonly PokemonMove[]): void {
    const user = this.getPokemon();
    const target = globalScene.getField()[this.targetIndex];

    // Only publish the transformer's copied moveset when at least one side is the player;
    // when an enemy transforms into an enemy ally, clear prior temp slots without leaking the ally's unseen moves.
    const copiedMoves =
      user.isPlayer() || target.isPlayer()
        ? newMoveset.map(m => ({ moveId: m.moveId, ppUsed: m.ppUsed, maxPp: m.getMovePp() }))
        : [];
    globalScene.eventTarget.dispatchEvent(new TempMovesetReplacedEvent(user.id, copiedMoves));

    if (user.isPlayer() && target.isEnemy()) {
      for (const move of targetMoveset) {
        target.emitMoveReveal(move);
      }
    }
  }
}
