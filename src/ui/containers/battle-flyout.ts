import { globalScene } from "#app/global-scene";
import { settings } from "#app/global-settings-manager";
import { getPokemonNameWithAffix } from "#app/messages";
import { allMoves } from "#data/data-lists";
import { TextStyle } from "#enums/text-style";
import type {
  FullPpRestoreEvent,
  MovesetRevealedEvent,
  SummonDataResetEvent,
  TempMovesetReplacedEvent,
} from "#events/battle-scene";
import { BattleSceneEventType } from "#events/battle-scene";
import type { Pokemon } from "#field/pokemon";
import type { BattleInfo } from "#ui/battle-info";
import { MOVE_SLOT_INDICES, RevealedMovesTracker } from "#ui/revealed-moves-tracker";
import { addTextObject } from "#ui/text";
import { fixedInt } from "#utils/common";
import Phaser from "phaser";

/** The restricted width of the flyout which should be drawn to */
const FLYOUT_WIDTH = 118;
/** The restricted height of the flyout which should be drawn to */
const FLYOUT_HEIGHT = 23;
/** Placeholder text shown for unrevealed move slots */
const UNKNOWN_MOVE_TEXT = "???";

/**
 * A flyout menu attached to each Pokemon's {@linkcode BattleInfo} object,
 * showing all revealed moves and their current PP counts.
 */
export class BattleFlyout extends Phaser.GameObjects.Container {
  /** The Pokemon this object is linked to. */
  private pokemon: Pokemon;

  /** The amount of translation animation on the x-axis */
  private readonly translationX: number;
  /** The x-axis point where the flyout should sit when activated */
  private readonly anchorX: number;
  /** The y-axis point where the flyout should sit when activated */
  private readonly anchorY: number;

  /** The background {@linkcode Phaser.GameObjects.Sprite} for the flyout */
  private readonly flyoutBackground: Phaser.GameObjects.Sprite;

  /** The container which defines the drawable dimensions of the flyout */
  private readonly flyoutContainer: Phaser.GameObjects.Container;

  /** The array of {@linkcode Phaser.GameObjects.Text} objects which are drawn on the flyout */
  private readonly flyoutText: Phaser.GameObjects.Text[] = [];

  /** Tracks revealed permanent and temporary move slots for the linked Pokemon. */
  private readonly tracker = new RevealedMovesTracker();

  constructor(isPlayer: boolean) {
    super(globalScene, 0, 0);

    this.translationX = isPlayer ? -FLYOUT_WIDTH : FLYOUT_WIDTH;
    this.anchorX = isPlayer ? -130 : -40;
    this.anchorY = -2.5 + (isPlayer ? -18.5 : -13);

    this.setPosition(this.anchorX - this.translationX, this.anchorY) //
      .setAlpha(0);

    this.flyoutBackground = globalScene.add
      .sprite(0, 0, "pbinfo_enemy_boss_stats") //
      .setOrigin(0, 0);

    this.flyoutContainer = globalScene.add.container(44 + (isPlayer ? -FLYOUT_WIDTH : 0), 2);
    this.add([this.flyoutBackground, this.flyoutContainer]);

    // Create a 2x2 grid of text objects for move infos
    for (let i = 0; i < 4; i++) {
      this.flyoutText[i] = addTextObject(
        FLYOUT_WIDTH / 4 + (FLYOUT_WIDTH / 2) * (i % 2),
        FLYOUT_HEIGHT / 4 + (FLYOUT_HEIGHT / 2) * (i < 2 ? 0 : 1),
        UNKNOWN_MOVE_TEXT,
        TextStyle.BATTLE_INFO,
      )
        .setFontSize(45)
        .setLineSpacing(-10)
        .setAlign("center")
        .setOrigin(0.5, 0.5);
    }

    this.flyoutContainer
      .add(this.flyoutText)
      // 2x2 crosshair grid dividers
      .add(
        new Phaser.GameObjects.Rectangle(
          globalScene,
          FLYOUT_WIDTH / 2,
          0,
          1,
          FLYOUT_HEIGHT + (settings.isLegacyTheme ? 1 : 0),
          0x212121,
        ).setOrigin(0.5, 0),
      )
      .add(
        new Phaser.GameObjects.Rectangle(globalScene, 0, FLYOUT_HEIGHT / 2, FLYOUT_WIDTH + 6, 1, 0x212121) //
          .setOrigin(0, 0.5),
      );
  }

  /**
   * Link the given `Pokemon` to this flyout and subscribe to battle moveset events.
   * @param pokemon - The {@linkcode Pokemon} to link to this flyout
   */
  public initInfo(pokemon: Pokemon): void {
    this.pokemon = pokemon;

    this.name = `Flyout ${getPokemonNameWithAffix(this.pokemon)}`;

    globalScene.eventTarget.addEventListener(BattleSceneEventType.MOVESET_REVEALED, this.#onMovesetChanged);
    globalScene.eventTarget.addEventListener(BattleSceneEventType.TEMP_MOVESET_REPLACED, this.#onTempMovesetReplaced);
    globalScene.eventTarget.addEventListener(BattleSceneEventType.FULL_PP_RESTORE, this.#onFullPpRestore);
    globalScene.eventTarget.addEventListener(BattleSceneEventType.SUMMON_DATA_RESET, this.#onSummonDataReset);
  }

  /**
   * Animate the flyout to either show or hide the modal.
   * @param visible - Whether the flyout should be shown
   */
  public toggleFlyout(visible: boolean): void {
    // TODO: Figure out how to get this to use Phaser's `visible` property without messing with the animation
    globalScene.tweens.add({
      targets: this,
      x: visible ? this.anchorX : this.anchorX - this.translationX,
      duration: fixedInt(125),
      ease: "Sine.easeInOut",
      alpha: visible ? 1 : 0,
    });
  }

  public override destroy(fromScene?: boolean): void {
    globalScene.eventTarget.removeEventListener(BattleSceneEventType.MOVESET_REVEALED, this.#onMovesetChanged);
    globalScene.eventTarget.removeEventListener(
      BattleSceneEventType.TEMP_MOVESET_REPLACED,
      this.#onTempMovesetReplaced,
    );
    globalScene.eventTarget.removeEventListener(BattleSceneEventType.FULL_PP_RESTORE, this.#onFullPpRestore);
    globalScene.eventTarget.removeEventListener(BattleSceneEventType.SUMMON_DATA_RESET, this.#onSummonDataReset);

    super.destroy(fromScene);
  }

  /**
   * Update a single revealed move slot.
   * @param event - The {@linkcode MovesetRevealedEvent} having been emitted
   */
  readonly #onMovesetChanged = (event: MovesetRevealedEvent): void => {
    if (event.pokemonId !== this.pokemon.id) {
      return;
    }

    this.tracker.revealMove(event.slotIndex, event.move, event.scope);
    this.updateText(event.slotIndex);
  };

  /**
   * Replace all temporary move slots (e.g., on Transform) and redraw the flyout.
   * @param event - The {@linkcode TempMovesetReplacedEvent} having been emitted
   */
  readonly #onTempMovesetReplaced = (event: TempMovesetReplacedEvent): void => {
    if (event.pokemonId !== this.pokemon.id) {
      return;
    }

    this.tracker.resetTemp();
    for (const [i, move] of event.moves.entries()) {
      if (move) {
        this.tracker.revealMove(i, move, "temporary");
      }
    }
    this.updateAllText();
  };

  /**
   * Restore PP on all already-revealed slots without exposing unknown moves.
   * @param event - The {@linkcode FullPpRestoreEvent} having been emitted
   */
  readonly #onFullPpRestore = (event: FullPpRestoreEvent): void => {
    if (event.pokemonId !== this.pokemon.id) {
      return;
    }

    this.tracker.restorePp();
    this.updateAllText();
  };

  /**
   * Reset the linked Pokemon's temporary moveset data when it is switched out and redraw the flyout.
   * @param event - The {@linkcode SummonDataResetEvent} having been emitted
   */
  readonly #onSummonDataReset = (event: SummonDataResetEvent): void => {
    if (event.pokemonId !== this.pokemon.id) {
      return;
    }

    this.tracker.resetTemp();
    this.updateAllText();
  };

  /**
   * Set and format the text of a given {@linkcode Phaser.GameObjects.Text} in the `flyoutText` array.
   * @param index - The 0-indexed position of the flyout text object to update
   */
  private updateText(index: number): void {
    const flyoutText = this.flyoutText[index];
    if (!flyoutText) {
      return;
    }

    const move = this.tracker.getInfo(index);
    if (move == null) {
      flyoutText.text = UNKNOWN_MOVE_TEXT;
      return;
    }

    const currentPp = move.maxPp - move.ppUsed;
    flyoutText.text = `${allMoves[move.moveId].name}  ${currentPp}/${move.maxPp}`;
  }

  /**
   * Redraw all move slots in the flyout.
   */
  private updateAllText(): void {
    for (const i of MOVE_SLOT_INDICES) {
      this.updateText(i);
    }
  }
}
