/*
 * SPDX-FileCopyrightText: 2026 Pagefault Games
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import type { BattleScene } from "#app/battle-scene";
import type { PokemonSummonData } from "#data/pokemon-data";
import type { Arena } from "#field/arena";
import type { Pokemon } from "#field/pokemon";
import type { MoveRevealScope, MoveslotInfo } from "#ui/revealed-moves-tracker";

/** Enum comprising all {@linkcode BattleScene} events that can be emitted. */
export enum BattleSceneEventType {
  /**
   * Emitted whenever a Pokemon's move slot is revealed or updated (usage, PP change, Mimic, Sketch, etc.).
   * @see {@linkcode MovesetRevealedEvent}
   */
  MOVESET_REVEALED = "onMovesetRevealed",

  /**
   * Emitted whenever a Pokemon's entire temporary moveset is replaced (e.g., Transform).
   * @see {@linkcode TempMovesetReplacedEvent}
   */
  TEMP_MOVESET_REPLACED = "onTempMovesetReplaced",

  /**
   * Emitted when a Pokemon's PP is fully restored across its moveset without revealing unseen moves.
   * @see {@linkcode FullPpRestoreEvent}
   */
  FULL_PP_RESTORE = "onFullPpRestore",

  /**
   * Emitted whenever the {@linkcode PokemonSummonData} of any {@linkcode Pokemon} is reset to its initial state
   * (such as immediately before a switch-out).
   * @see {@linkcode SummonDataResetEvent}
   */
  SUMMON_DATA_RESET = "onSummonDataReset",

  /**
   * Emitted at the start of each new encounter
   * @see {@linkcode EncounterPhaseEvent}
   */
  ENCOUNTER_PHASE = "onEncounterPhase",
  /**
   * Emitted after a turn ends in battle
   * @see {@linkcode TurnEndEvent}
   */
  TURN_END = "onTurnEnd",

  /**
   * Emitted when a new {@linkcode Arena} is created during initialization
   * @see {@linkcode NewArenaEvent}
   */
  NEW_ARENA = "onNewArena",
}

/**
 * Abstract container class for all {@linkcode BattleSceneEventType} events.
 */
abstract class BattleSceneEvent<T extends BattleSceneEventType> extends Event {
  declare public readonly type: T;
  constructor(type: T) {
    super(type);
  }
}

export type { BattleSceneEvent };

/**
 * Container class for {@linkcode BattleSceneEventType.MOVESET_REVEALED} events. \
 * Emitted whenever a single move slot on a Pokemon is revealed or has its PP/move updated.
 */
export class MovesetRevealedEvent extends BattleSceneEvent<BattleSceneEventType.MOVESET_REVEALED> {
  /** The {@linkcode Pokemon.id | ID} of the {@linkcode Pokemon} whose moveset has changed. */
  public readonly pokemonId: number;
  /** The 0-indexed slot in the Pokemon's moveset. */
  public readonly slotIndex: number;
  /** Info about the revealed or updated move. */
  public readonly move: MoveslotInfo;
  /** Whether this update applies to permanent, temporary, or both moveset layers. */
  public readonly scope: MoveRevealScope;

  constructor(pokemonId: number, slotIndex: number, move: MoveslotInfo, scope: MoveRevealScope) {
    super(BattleSceneEventType.MOVESET_REVEALED);

    this.pokemonId = pokemonId;
    this.slotIndex = slotIndex;
    this.move = move;
    this.scope = scope;
  }
}

/**
 * Container class for {@linkcode BattleSceneEventType.TEMP_MOVESET_REPLACED} events. \
 * Emitted when a Pokemon's entire temporary moveset is replaced (e.g., via Transform).
 */
export class TempMovesetReplacedEvent extends BattleSceneEvent<BattleSceneEventType.TEMP_MOVESET_REPLACED> {
  /** The {@linkcode Pokemon.id | ID} of the {@linkcode Pokemon} whose temporary moveset was replaced. */
  public readonly pokemonId: number;
  /** The new temporary moveset in slot order.  */
  public readonly moves: readonly MoveslotInfo[];

  constructor(pokemonId: number, moves: readonly MoveslotInfo[]) {
    super(BattleSceneEventType.TEMP_MOVESET_REPLACED);

    this.pokemonId = pokemonId;
    this.moves = moves;
  }
}

/**
 * Container class for {@linkcode BattleSceneEventType.FULL_PP_RESTORE} events. \
 * Emitted when a Pokemon's PP is fully restored across its moveset (without revealing unknown moves).
 */
export class FullPpRestoreEvent extends BattleSceneEvent<BattleSceneEventType.FULL_PP_RESTORE> {
  /** The {@linkcode Pokemon.id | ID} of the {@linkcode Pokemon} whose PP was restored. */
  public readonly pokemonId: number;

  constructor(pokemonId: number) {
    super(BattleSceneEventType.FULL_PP_RESTORE);

    this.pokemonId = pokemonId;
  }
}

/**
 * Container class for {@linkcode BattleSceneEventType.SUMMON_DATA_RESET} events. \
 * Emitted whenever the {@linkcode PokemonSummonData} of any {@linkcode Pokemon} is reset to its initial state
 * (such as immediately before a switch-out).
 */
export class SummonDataResetEvent extends BattleSceneEvent<BattleSceneEventType.SUMMON_DATA_RESET> {
  /** The {@linkcode Pokemon.ID | ID} of the {@linkcode Pokemon} whose data has been reset. */
  public readonly pokemonId: number;

  constructor(pokemonId: number) {
    super(BattleSceneEventType.SUMMON_DATA_RESET);

    this.pokemonId = pokemonId;
  }
}

/**
 * Container class for {@linkcode BattleSceneEventType.ENCOUNTER_PHASE} events.
 */
export class EncounterPhaseEvent extends BattleSceneEvent<BattleSceneEventType.ENCOUNTER_PHASE> {
  constructor() {
    super(BattleSceneEventType.ENCOUNTER_PHASE);
  }
}

/**
 * Container class for {@linkcode BattleSceneEventType.TURN_END} events
 */
export class TurnEndEvent extends BattleSceneEvent<BattleSceneEventType.TURN_END> {
  constructor() {
    super(BattleSceneEventType.TURN_END);
  }
}
/**
 * Container class for {@linkcode BattleSceneEventType.NEW_ARENA} events
 */
export class NewArenaEvent extends BattleSceneEvent<BattleSceneEventType.NEW_ARENA> {
  constructor() {
    super(BattleSceneEventType.NEW_ARENA);
  }
}

export type BattleSceneEventMap = {
  [BattleSceneEventType.MOVESET_REVEALED]: MovesetRevealedEvent;
  [BattleSceneEventType.TEMP_MOVESET_REPLACED]: TempMovesetReplacedEvent;
  [BattleSceneEventType.FULL_PP_RESTORE]: FullPpRestoreEvent;
  [BattleSceneEventType.SUMMON_DATA_RESET]: SummonDataResetEvent;
  [BattleSceneEventType.ENCOUNTER_PHASE]: EncounterPhaseEvent;
  [BattleSceneEventType.TURN_END]: TurnEndEvent;
  [BattleSceneEventType.NEW_ARENA]: NewArenaEvent;
};
