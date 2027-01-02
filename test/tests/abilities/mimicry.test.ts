import { getPokemonNameWithAffix } from "#app/messages";
import { TerrainType } from "#data/terrain";
import { AbilityId } from "#enums/ability-id";
import { MoveId } from "#enums/move-id";
import { PokemonType } from "#enums/pokemon-type";
import { SpeciesId } from "#enums/species-id";
import type { Pokemon } from "#field/pokemon";
import { GameManager } from "#test/framework/game-manager";
import { getPokemonTypeLocaleKey } from "#utils/i18n";
import i18next from "i18next";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Abilities - Mimicry", () => {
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
      .moveset([MoveId.SPLASH])
      .ability(AbilityId.MIMICRY)
      .battleStyle("single")
      .criticalHits(false)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyMoveset(MoveId.SPLASH);
  });

  function getTypeChangeMessage(pokemon: Pokemon, type: PokemonType): string {
    return i18next.t("abilityTriggers:pokemonTypeChange", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
      moveType: i18next.t(getPokemonTypeLocaleKey(type)),
    });
  }

  function getReversionMessage(pokemon: Pokemon): string {
    return i18next.t("abilityTriggers:pokemonTypeChangeRevert", {
      pokemonNameWithAffix: getPokemonNameWithAffix(pokemon),
    });
  }

  it("Mimicry activates after the Pokémon with Mimicry is switched in while terrain is present, or whenever there is a change in terrain", async () => {
    game.override.enemyAbility(AbilityId.MISTY_SURGE);
    await game.classicMode.startBattle(SpeciesId.FEEBAS, SpeciesId.ABRA);

    const [playerPokemon1, playerPokemon2] = game.scene.getPlayerParty();
    game.move.select(MoveId.SPLASH);
    await game.toNextTurn();
    expect(playerPokemon1).toHaveTypes(PokemonType.FAIRY);

    game.doSwitchPokemon(1);
    await game.toNextTurn();

    expect(playerPokemon2).toHaveTypes(PokemonType.FAIRY);
  });

  it.each([
    { name: "Galarian Stunfisk", species: SpeciesId.GALAR_STUNFISK, abilityOverride: AbilityId.NONE },
    { name: "Decidueye", species: SpeciesId.DECIDUEYE, abilityOverride: AbilityId.MIMICRY },
  ])(
    "should announce $name's change to Grass exactly once when Grassy Surge activates on entry",
    async ({ species, abilityOverride }) => {
      game.override.ability(abilityOverride).enemyAbility(AbilityId.GRASSY_SURGE);
      await game.classicMode.startBattle(species);

      const player = game.field.getPlayerPokemon();
      expect(game).toHaveTerrain(TerrainType.GRASSY);
      expect(player).toHaveTypes(PokemonType.GRASS);
      const message = getTypeChangeMessage(player, PokemonType.GRASS);
      expect(game.textInterceptor.logs.filter(log => log === message)).toHaveLength(1);
    },
  );

  it("should announce a return to the original type when Psychic Terrain expires, but not on entry", async () => {
    game.override.enemyAbility(AbilityId.MIMICRY);
    await game.classicMode.startBattle(SpeciesId.REGIELEKI);

    const playerPokemon = game.field.getPlayerPokemon();
    const reversionMessage = getReversionMessage(playerPokemon);
    expect(game).not.toHaveShownMessage(reversionMessage);

    game.move.use(MoveId.SKILL_SWAP);
    await game.move.forceEnemyMove(MoveId.PSYCHIC_TERRAIN);
    await game.toNextTurn();

    expect(playerPokemon).toHaveTypes(PokemonType.PSYCHIC);
    expect(game).toHaveShownMessage(getTypeChangeMessage(playerPokemon, PokemonType.PSYCHIC));

    game.textInterceptor.clearLogs();
    game.scene.arena.terrain!.turnsLeft = 1;

    game.move.use(MoveId.SPLASH);
    await game.move.forceEnemyMove(MoveId.SPLASH);
    await game.toNextTurn();

    expect(playerPokemon).toHaveTypes(PokemonType.ELECTRIC);
    expect(game).toHaveShownMessage(reversionMessage);
  });

  it("should stay silent when the user's type already matches the terrain on entry and expiry", async () => {
    game.override.enemyAbility(AbilityId.PSYCHIC_SURGE);
    await game.classicMode.startBattle(SpeciesId.ABRA);

    const abra = game.field.getPlayerPokemon();
    expect(game).toHaveTerrain(TerrainType.PSYCHIC);
    expect(game).not.toHaveShownMessage(getTypeChangeMessage(abra, PokemonType.PSYCHIC));

    game.textInterceptor.clearLogs();
    game.scene.arena.terrain!.turnsLeft = 1;
    game.move.select(MoveId.SPLASH);
    await game.toNextTurn();

    expect(game).toHaveTerrain(TerrainType.NONE);
    expect(game).not.toHaveShownMessage(getReversionMessage(abra));
  });

  it.each([
    { name: "Decidueye", species: SpeciesId.DECIDUEYE, expectedAddedType: null },
    { name: "Tangela", species: SpeciesId.TANGELA, expectedAddedType: PokemonType.GHOST },
  ])(
    "should not announce a reversion when $name stays Grass/Ghost after Trick-or-Treat",
    async ({ species, expectedAddedType }) => {
      game.override.enemyAbility(AbilityId.GRASSY_SURGE).enemyMoveset([MoveId.TRICK_OR_TREAT, MoveId.SPLASH]);
      await game.classicMode.startBattle(species);

      const player = game.field.getPlayerPokemon();
      expect(game).toHaveTerrain(TerrainType.GRASSY);
      expect(player).toHaveTypes(PokemonType.GRASS);

      game.move.select(MoveId.SPLASH);
      await game.move.selectEnemyMove(MoveId.TRICK_OR_TREAT);
      await game.toNextTurn();
      expect(player.summonData.addedType).toBe(PokemonType.GHOST);
      expect(player).toHaveTypes([PokemonType.GRASS, PokemonType.GHOST]);

      game.textInterceptor.clearLogs();
      game.scene.arena.terrain!.turnsLeft = 1;
      game.move.select(MoveId.SPLASH);
      await game.move.selectEnemyMove(MoveId.SPLASH);
      await game.toNextTurn();

      expect(game).toHaveTerrain(TerrainType.NONE);
      expect(player).toHaveTypes([PokemonType.GRASS, PokemonType.GHOST]);
      expect(player.summonData.addedType).toBe(expectedAddedType);
      expect(game).not.toHaveShownMessage(getReversionMessage(player));
    },
  );

  it("If the Pokemon is under the effect of a type-adding move and an equivalent terrain activates, the move's effect disappears", async () => {
    game.override.enemyMoveset([MoveId.FORESTS_CURSE, MoveId.GRASSY_TERRAIN]);
    await game.classicMode.startBattle(SpeciesId.FEEBAS);

    const playerPokemon = game.field.getPlayerPokemon();
    game.move.select(MoveId.SPLASH);
    await game.move.selectEnemyMove(MoveId.FORESTS_CURSE);
    await game.toNextTurn();

    expect(playerPokemon.summonData.addedType).toBe(PokemonType.GRASS);

    game.move.select(MoveId.SPLASH);
    await game.move.selectEnemyMove(MoveId.GRASSY_TERRAIN);
    await game.phaseInterceptor.to("TurnEndPhase");

    expect(playerPokemon.summonData.addedType).toBeNull();
    expect(playerPokemon).toHaveTypes(PokemonType.GRASS);
  });
});
