import { AbilityId } from "#enums/ability-id";
import { BattlerTagType } from "#enums/battler-tag-type";
import { HeldItemId } from "#enums/held-item-id";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { type BattleStat, EFFECTIVE_STATS, Stat } from "#enums/stat";
import { GameManager } from "#test/framework/game-manager";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Abilities - Gluttony", () => {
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
      .criticalHits(false)
      .ability(AbilityId.GLUTTONY)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyMoveset(MoveId.SPLASH);
  });

  async function runBerryTurn(hpRatio: number) {
    await game.classicMode.startBattle(SpeciesId.MAGIKARP);

    const player = game.field.getPlayerPokemon();
    player.hp = Phaser.Math.Clamp(Math.floor(player.getMaxHp() * hpRatio), 1, player.getMaxHp());

    game.move.use(MoveId.SPLASH);
    await game.toEndOfTurn(false);

    return player;
  }

  it.each([
    { item: HeldItemId.LIECHI_BERRY, stat: Stat.ATK },
    { item: HeldItemId.GANLON_BERRY, stat: Stat.DEF },
    { item: HeldItemId.PETAYA_BERRY, stat: Stat.SPATK },
    { item: HeldItemId.APICOT_BERRY, stat: Stat.SPDEF },
    { item: HeldItemId.SALAC_BERRY, stat: Stat.SPD },
  ])("should allow $item to activate below 50% HP", async ({ item, stat }) => {
    game.override.startingHeldItems([{ entry: item }]);
    const player = await runBerryTurn(0.4);

    expect(player.getStatStage(stat as BattleStat)).toBe(1);
    expect(player).not.toHaveHeldItem(item);
  });

  it("should allow Lansat Berry to activate below 50% HP", async () => {
    game.override.startingHeldItems([{ entry: HeldItemId.LANSAT_BERRY }]);
    const player = await runBerryTurn(0.4);

    expect(player).toHaveBattlerTag(BattlerTagType.CRIT_BOOST);
    expect(player).not.toHaveHeldItem(HeldItemId.LANSAT_BERRY);
  });

  it("should allow Starf Berry to activate below 50% HP", async () => {
    game.override.startingHeldItems([{ entry: HeldItemId.STARF_BERRY }]);
    const player = await runBerryTurn(0.4);

    const totalStages = EFFECTIVE_STATS.reduce(
      (sum, stat) => sum + Phaser.Math.Clamp(player.getStatStage(stat), 0, 6),
      0,
    );
    expect(totalStages).toBe(2);
    expect(player).not.toHaveHeldItem(HeldItemId.STARF_BERRY);
  });

  it.each([HeldItemId.LIECHI_BERRY, HeldItemId.LANSAT_BERRY, HeldItemId.STARF_BERRY])(
    "should not activate %s above 50% HP",
    async item => {
      game.override.startingHeldItems([{ entry: item }]);
      const player = await runBerryTurn(0.6);

      expect(player).toHaveHeldItem(item);
    },
  );
});
