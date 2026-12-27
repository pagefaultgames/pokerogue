import { AbilityId } from "#enums/ability-id";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Items - Leftovers", () => {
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
      .battleStyle("single")
      .startingLevel(2000)
      .ability(AbilityId.UNNERVE)
      .moveset([MoveId.SPLASH])
      .enemySpecies(SpeciesId.SHUCKLE)
      .enemyAbility(AbilityId.UNNERVE)
      .enemyMoveset(MoveId.TACKLE)
      .startingHeldItems([{ name: "LEFTOVERS", count: 1 }]);
  });

  it("leftovers works", async () => {
    await game.classicMode.startBattle(SpeciesId.ARCANINE);

    // Make sure leftovers are there
    expect(game.scene.modifiers[0].type.id).toBe("LEFTOVERS");

    const leadPokemon = game.field.getPlayerPokemon();

    // We should have full hp
    expect(leadPokemon).toHaveFullHp();

    game.move.select(MoveId.SPLASH);

    // We should have less hp after the attack
    await game.phaseInterceptor.to("DamageAnimPhase", false);
    // biome-ignore lint/plugin/test-matchers: intentionally checking raw HP before capturing `leadHpAfterDamage`
    expect(leadPokemon.hp).toBeLessThan(leadPokemon.getMaxHp());

    const leadHpAfterDamage = leadPokemon.hp;

    // Check if leftovers heal us
    await game.phaseInterceptor.to("PokemonHealPhase");
    expect(leadPokemon.hp).toBeGreaterThan(leadHpAfterDamage);
  });
});
