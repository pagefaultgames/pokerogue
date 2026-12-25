import { globalScene } from "#app/global-scene";
import type { Phase } from "#app/phase";
import type { MoveId } from "#enums/move-id";
import { PartyUiMode } from "#enums/party-ui-mode";
import { UiMode } from "#enums/ui-mode";
import type { PlayerPokemon } from "#field/pokemon";
import type { FusePokemonReward } from "#items/fuse";
import type { RememberMoveReward } from "#items/remember-move";
import type { PokemonMoveReward, PokemonReward } from "#items/reward";
import { LearnMovePhase } from "#phases/learn-move-phase";
import {
  PartyOption,
  type PartyRewardOptions,
  type PokemonMoveSelectFilter,
  type PokemonSelectFilter,
} from "#ui/party-ui-handler";

/** A phase that can be copied and re-queued when returning from a subphase (e.g. move learning). */
interface ResumablePhase extends Phase {
  copy(): Phase;
}

/** Configuration for opening the party UI to select a Pokemon (and optionally a move/option). */
export interface OpenPartyUiConfig {
  mode: PartyUiMode;
  fieldIndex?: number;
  onSelect: (pokemon: PlayerPokemon, option: number) => void;
  /** Called after the party UI closes and returns to {@linkcode UiMode.MESSAGE}. */
  onAfterSelect?: () => void;
  onCancel?: () => void;
  selectFilter?: PokemonSelectFilter;
  moveSelectFilter?: PokemonMoveSelectFilter;
  options?: PartyRewardOptions;
  /** Extra validation for the selected slot and option. */
  isValidSelection?: (slotIndex: number, option: number) => boolean;
  /** Phase to copy so sub-phases can resume it on cancel. */
  resumePhase?: ResumablePhase;
}

/** Configuration for opening the party UI to select a move on a Pokemon. */
export interface OpenPartyMoveUiConfig {
  onSelect: (pokemon: PlayerPokemon, moveIndex: number) => void;
  onAfterSelect?: () => void;
  onCancel?: () => void;
  selectFilter?: PokemonSelectFilter;
  moveSelectFilter?: PokemonMoveSelectFilter;
  options?: PartyRewardOptions;
}

/** Configuration for opening the party UI to select two party Pokemon to splice. */
export interface OpenPartySpliceUiConfig {
  onSelect: (pokemon: PlayerPokemon, pokemon2: PlayerPokemon) => void;
  onAfterSelect?: () => void;
  onCancel?: () => void;
  selectFilter?: PokemonSelectFilter;
}

/**
 * Open the party UI for a selection with the provided filters and callbacks, then return to `UiMode.MESSAGE`.
 */
export function openPartyUi({
  mode,
  fieldIndex = -1,
  onSelect,
  onAfterSelect,
  onCancel,
  selectFilter,
  moveSelectFilter,
  options,
  isValidSelection = () => true,
}: OpenPartyUiConfig): void {
  globalScene.ui.setModeWithoutClear(
    UiMode.PARTY,
    mode,
    fieldIndex,
    (slotIndex: number, option: number) => {
      if (slotIndex < 6 && isValidSelection(slotIndex, option)) {
        onSelect(globalScene.getPlayerParty()[slotIndex], option);
        globalScene.ui.setMode(UiMode.MESSAGE, true).then(() => {
          onAfterSelect?.();
        });
      } else {
        onCancel?.();
      }
    },
    selectFilter,
    moveSelectFilter,
    options,
  );
}

/** Open the party UI in move-selection mode and translate the selected option into a move index. */
export function openPartyMoveUi({ onSelect, options = { showMovePp: true }, ...rest }: OpenPartyMoveUiConfig): void {
  openPartyUi({
    ...rest,
    mode: PartyUiMode.MOVE_REWARD,
    onSelect: (pokemon, option) => onSelect(pokemon, option - PartyOption.MOVE_1),
    options,
  });
}

/** Open the party UI in splice mode, validating and resolving the second selected party member. */
export function openPartySpliceUi({ onSelect, ...rest }: OpenPartySpliceUiConfig): void {
  openPartyUi({
    ...rest,
    mode: PartyUiMode.SPLICE,
    onSelect: (pokemon, spliceSlotIndex) => onSelect(pokemon, globalScene.getPlayerParty()[spliceSlotIndex]),
    isValidSelection: (fromSlotIndex, spliceSlotIndex) =>
      spliceSlotIndex !== undefined && spliceSlotIndex < 6 && fromSlotIndex !== spliceSlotIndex,
  });
}

/** Queue a `LearnMovePhase` prompt for a party Pokemon. */
export function promptLearnMove(
  pokemon: PlayerPokemon,
  moveId: MoveId,
  resumePhase: ResumablePhase,
  onLearnMove?: () => void,
): void {
  globalScene.phaseManager.unshiftNew(
    "LearnMovePhase",
    globalScene.getPlayerParty().indexOf(pokemon),
    moveId,
    onLearnMove,
  );
  globalScene.ui.setMode(UiMode.MESSAGE, true).then(() => {
    globalScene.phaseManager.unshiftPhase(resumePhase.copy());
    resumePhase.end();
  });
}

/**
 * Open and run the party UI for a {@linkcode PokemonReward} based on its target spec.
 */
export function openPartyForReward(
  reward: PokemonReward,
  postApply: () => void,
  onCancel: () => void,
  callingPhase: ResumablePhase,
): void {
  const target = reward.getTarget();
  switch (target.kind) {
    case "pokemon":
      openPartyUi({
        mode: PartyUiMode.REWARD,
        onSelect: pokemon => reward.apply({ pokemon }),
        onAfterSelect: postApply,
        onCancel,
        selectFilter: reward.selectFilter,
      });
      break;
    case "pokemonMove": {
      const moveReward = reward as PokemonMoveReward;
      openPartyMoveUi({
        onSelect: (pokemon, moveIndex) => moveReward.apply({ pokemon, moveIndex }),
        onAfterSelect: postApply,
        onCancel,
        selectFilter: moveReward.selectFilter,
        moveSelectFilter: moveReward.moveSelectFilter,
      });
      break;
    }
    case "tm":
      openPartyUi({
        mode: PartyUiMode.TM_REWARD,
        onSelect: pokemon =>
          promptLearnMove(pokemon, target.moveId, callingPhase, () => {
            reward.apply({ pokemon });
            postApply();
            let currentPhase = globalScene.phaseManager.getCurrentPhase();
            if (currentPhase instanceof LearnMovePhase) {
              currentPhase.end();
            }
            currentPhase = globalScene.phaseManager.getCurrentPhase();
            if (currentPhase instanceof callingPhase.constructor) {
              currentPhase.end();
            }
          }),
        onCancel,
        selectFilter: reward.selectFilter,
        options: { moveId: target.moveId },
        resumePhase: callingPhase,
      });
      break;
    case "rememberMove":
      openPartyUi({
        mode: PartyUiMode.REMEMBER_MOVE_REWARD,
        onSelect: (pokemon, option) => {
          const moveId = pokemon.getLearnableLevelMoves()[option][1];
          promptLearnMove(pokemon, moveId, callingPhase, () => {
            (reward as RememberMoveReward).apply({ pokemon, moveIndex: option });
            postApply();
            let currentPhase = globalScene.phaseManager.getCurrentPhase();
            if (currentPhase instanceof LearnMovePhase) {
              currentPhase.end();
            }
            currentPhase = globalScene.phaseManager.getCurrentPhase();
            if (currentPhase instanceof callingPhase.constructor) {
              currentPhase.end();
            }
          });
        },
        onCancel,
        selectFilter: reward.selectFilter,
        resumePhase: callingPhase,
      });
      break;
    case "evolutionItem":
      openPartyUi({
        mode: PartyUiMode.EVOLUTION_ITEM_REWARD,
        onSelect: pokemon => reward.apply({ pokemon }),
        onAfterSelect: postApply,
        onCancel,
        selectFilter: reward.selectFilter,
        options: { itemId: target.evolutionItemId },
      });
      break;
    case "formChangeItem":
      openPartyUi({
        mode: PartyUiMode.FORM_CHANGE_ITEM_REWARD,
        onSelect: pokemon => reward.apply({ pokemon }),
        onAfterSelect: postApply,
        onCancel,
        selectFilter: reward.selectFilter,
        options: { itemId: target.formChangeItemId },
      });
      break;
    case "splice":
      openPartySpliceUi({
        onSelect: (pokemon, pokemon2) => (reward as FusePokemonReward).apply({ pokemon, pokemon2 }),
        onAfterSelect: postApply,
        onCancel,
        selectFilter: reward.selectFilter,
      });
      break;
  }
}
