/*
 * SPDX-FileCopyrightText: 2024-2025 Pagefault Games
 *
 * SPDX-License-Identifier: AGPL-3.0-only
 */

import { getPokemonNameWithAffix } from "#app/messages";
import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { BattlerTagType } from "#enums/battler-tag-type";
import { MoveId } from "#enums/move-id";
import { PokemonType } from "#enums/pokemon-type";
import { SpeciesId } from "#enums/species-id";
import { Stat } from "#enums/stat";
import type { EnemyCommandPhase } from "#phases/enemy-command-phase";
import { GameManager } from "#test/framework/game-manager";
import i18next from "i18next";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

describe("Move - Curse", () => {
  let phaserGame: Phaser.Game;
  let game: GameManager;

  beforeAll(() => {
    phaserGame = new Phaser.Game({
      type: Phaser.HEADLESS,
    });
  });

  beforeEach(() => {
    game = new GameManager(phaserGame);
    game.override
      .ability(AbilityId.BALL_FETCH)
      .battleStyle("single")
      .criticalHits(false)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemyMoveset(MoveId.SPLASH)
      .startingLevel(100)
      .enemyLevel(100);
  });

  it("should give +1 ATK/DEF, -1 SPD when used by non-Ghost types", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();

    game.move.use(MoveId.CURSE);
    await game.toEndOfTurn();

    expect(player).toHaveStatStage(Stat.ATK, 1);
    expect(player).toHaveStatStage(Stat.DEF, 1);
    expect(player).toHaveStatStage(Stat.SPD, -1);
    expect(player).toHaveFullHp();
    expect(enemy).toHaveFullHp();
    expect(enemy).not.toHaveBattlerTag(BattlerTagType.CURSED);
    expect(game).not.toHaveShownMessage(
      i18next.t("battlerTags:cursedOnAdd", {
        pokemonNameWithAffix: getPokemonNameWithAffix(player),
        pokemonName: getPokemonNameWithAffix(enemy),
      }),
    );
  });

  it("should sacrifice 50% maximum HP if Ghost-type to add a CurseTag to the target", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    player.summonData.types = [PokemonType.GHOST];

    game.move.use(MoveId.CURSE);
    await game.toEndOfTurn(false);

    expect(enemy).toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player).not.toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player.getHpRatio(true)).toBeCloseTo(0.5);
    expect(game).toHaveShownMessage(
      i18next.t("battlerTags:cursedOnAdd", {
        pokemonNameWithAffix: getPokemonNameWithAffix(player),
        pokemonName: getPokemonNameWithAffix(enemy),
      }),
    );
  });

  // NB: Tests for the curse tag actually _doing damage_ are inside
  // `test/battler-tags/damage-over-time.ts`

  it("should curse the target if Tera Ghost", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    game.field.forceTera(player, PokemonType.GHOST);

    game.move.use(MoveId.CURSE);
    await game.toEndOfTurn(false);

    expect(enemy).toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player).not.toHaveBattlerTag(BattlerTagType.CURSED);
  });

  it("should ignore Tera Stellar and Curse the opponent", async () => {
    await game.classicMode.startBattle(SpeciesId.SHUPPET);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    game.field.forceTera(player, PokemonType.STELLAR);

    game.move.use(MoveId.CURSE);
    await game.toEndOfTurn(false);

    expect(enemy).toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player).not.toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player.getHpRatio(true)).toBeCloseTo(0.5);
  });

  it("should curse the target if used on the same turn as Terastallizing into a Ghost type", async () => {
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    player.teraType = PokemonType.GHOST;

    game.move.use(MoveId.CURSE, BattlerIndex.PLAYER, undefined, true);
    await game.toEndOfTurn(false);

    expect(player.isTerastallized).toBe(true);
    expect(player).toHaveUsedMove({ move: MoveId.CURSE, targets: [BattlerIndex.ENEMY] });
    expect(enemy).toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player).not.toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player.getHpRatio(true)).toBeCloseTo(0.5);
  });

  it("should curse the chosen target in double battles if used while Terastallizing into a Ghost type", async () => {
    game.override.battleStyle("double");
    await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.MAGIKARP);

    const [player] = game.scene.getPlayerField();
    const [enemy1, enemy2] = game.scene.getEnemyField();
    player.teraType = PokemonType.GHOST;

    game.move.use(MoveId.CURSE, BattlerIndex.PLAYER, BattlerIndex.ENEMY_2, true);
    game.move.use(MoveId.SPLASH, BattlerIndex.PLAYER_2);
    await game.toEndOfTurn(false);

    expect(player).toHaveUsedMove({ move: MoveId.CURSE, targets: [BattlerIndex.ENEMY_2] });
    expect(enemy2).toHaveBattlerTag(BattlerTagType.CURSED);
    expect(enemy1).not.toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player).not.toHaveBattlerTag(BattlerTagType.CURSED);
  });

  it("should curse the target if a Ghost type uses it on the same turn as Terastallizing into Stellar", async () => {
    await game.classicMode.startBattle(SpeciesId.SHUPPET);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    player.teraType = PokemonType.STELLAR;

    game.move.use(MoveId.CURSE, BattlerIndex.PLAYER, undefined, true);
    await game.toEndOfTurn(false);

    expect(player.isTerastallized).toBe(true);
    expect(player).toHaveUsedMove({ move: MoveId.CURSE, targets: [BattlerIndex.ENEMY] });
    expect(enemy).toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player).not.toHaveBattlerTag(BattlerTagType.CURSED);
    expect(player.getHpRatio(true)).toBeCloseTo(0.5);
  });

  it("should target the user if used on the same turn as Terastallizing out of the Ghost type", async () => {
    await game.classicMode.startBattle(SpeciesId.SHUPPET);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    player.teraType = PokemonType.NORMAL;

    game.move.use(MoveId.CURSE, BattlerIndex.PLAYER, undefined, true);
    await game.toEndOfTurn();

    expect(player.isTerastallized).toBe(true);
    expect(player).toHaveUsedMove({ move: MoveId.CURSE, targets: [BattlerIndex.PLAYER] });
    expect(player).toHaveStatStage(Stat.ATK, 1);
    expect(player).toHaveStatStage(Stat.DEF, 1);
    expect(player).toHaveStatStage(Stat.SPD, -1);
    expect(player).toHaveFullHp();
    expect(enemy).not.toHaveBattlerTag(BattlerTagType.CURSED);
  });

  it("should curse the target if used by an enemy on the same turn as Terastallizing into a Ghost type", async () => {
    game.override.enemyMoveset(MoveId.CURSE);
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const player = game.field.getPlayerPokemon();
    const enemy = game.field.getEnemyPokemon();
    enemy.teraType = PokemonType.GHOST;

    game.move.use(MoveId.SPLASH);
    // Force the enemy to Terastallize, but let it pick Curse's target on its own
    await game.phaseInterceptor.to("EnemyCommandPhase", false);
    const enemyCommandPhase = game.scene.phaseManager.getCurrentPhase() as EnemyCommandPhase;
    vi.spyOn(enemyCommandPhase as any, "shouldTera").mockReturnValueOnce(true);
    await game.toEndOfTurn(false);

    expect(enemy.isTerastallized).toBe(true);
    expect(enemy).toHaveUsedMove({ move: MoveId.CURSE, targets: [BattlerIndex.PLAYER] });
    expect(player).toHaveBattlerTag(BattlerTagType.CURSED);
    expect(enemy).not.toHaveBattlerTag(BattlerTagType.CURSED);
    expect(enemy.getHpRatio(true)).toBeCloseTo(0.5);
  });
});
