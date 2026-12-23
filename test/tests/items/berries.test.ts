import { allHeldItems } from "#data/data-lists";
import { PokemonMove } from "#data/moves/pokemon-move";
import { Status } from "#data/status-effect";
import { AbilityId } from "#enums/ability-id";
import { BattlerTagType } from "#enums/battler-tag-type";
import { HeldItemEffect } from "#enums/held-item-effect";
import { HeldItemId } from "#enums/held-item-id";
import { MoveId } from "#enums/move-id";
import { SpeciesId } from "#enums/species-id";
import { type BattleStat, EFFECTIVE_STATS, Stat } from "#enums/stat";
import { StatusEffect } from "#enums/status-effect";
import { GameManager } from "#test/framework/game-manager";
import { applySingleHeldItem } from "#test/utils/item-test-utils";
import { toDmgValue } from "#utils/common";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Items - Held Berries", () => {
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
      .ability(AbilityId.BALL_FETCH)
      .enemyAbility(AbilityId.BALL_FETCH)
      .enemySpecies(SpeciesId.MAGIKARP)
      .enemyMoveset(MoveId.SPLASH);
  });

  /**
   * Sets the player's HP to the given ratio and runs a turn where the enemy does nothing.
   * @returns The player pokemon after the turn has resolved up to (but not including) TurnEndPhase
   */
  async function runBerryTurn(hpRatio: number) {
    await game.classicMode.startBattle(SpeciesId.MAGIKARP);

    const player = game.field.getPlayerPokemon();
    player.hp = Phaser.Math.Clamp(Math.floor(player.getMaxHp() * hpRatio), 1, player.getMaxHp());

    game.move.use(MoveId.SPLASH);
    await game.toEndOfTurn(false);

    return player;
  }

  describe("Sitrus Berry", () => {
    const sitrus = HeldItemId.SITRUS_BERRY;

    it("should heal 25% of max HP when below half HP and be consumed", async () => {
      game.override.startingHeldItems([{ entry: sitrus }]);
      const player = await runBerryTurn(0.3);

      const expectedHeal = toDmgValue(player.getMaxHp() / 4);
      expect(player.hp).toBe(Math.floor(player.getMaxHp() * 0.3) + expectedHeal);
      expect(player).not.toHaveHeldItem(sitrus);
    });

    it("should not activate when above half HP", async () => {
      game.override.startingHeldItems([{ entry: sitrus }]);
      const player = await runBerryTurn(0.9);

      expect(player.hp).toBe(Math.floor(player.getMaxHp() * 0.9));
      expect(player).toHaveHeldItem(sitrus);
    });
  });

  describe("Oran Berry", () => {
    const oran = HeldItemId.ORAN_BERRY;

    it("should heal 10 HP when 10% of max HP is less than 10 and be consumed", async () => {
      game.override.startingHeldItems([{ entry: oran }]);
      const player = await runBerryTurn(0.3);

      expect(player.getMaxHp()).toBeLessThan(100);
      expect(player.hp).toBe(Math.floor(player.getMaxHp() * 0.3) + 10);
      expect(player).not.toHaveHeldItem(oran);
    });

    it("should heal 10% of max HP when 10% of max HP is greater than 10 and be consumed", async () => {
      game.override.startingLevel(100).startingHeldItems([{ entry: oran }]);
      const player = await runBerryTurn(0.3);

      expect(player.getMaxHp()).toBeGreaterThan(100);
      const expectedHeal = toDmgValue(player.getMaxHp() * 0.1);
      expect(player.hp).toBe(Math.floor(player.getMaxHp() * 0.3) + expectedHeal);
      expect(player).not.toHaveHeldItem(oran);
    });

    it("should not activate when above half HP", async () => {
      game.override.startingHeldItems([{ entry: oran }]);
      const player = await runBerryTurn(0.9);

      expect(player.hp).toBe(Math.floor(player.getMaxHp() * 0.9));
      expect(player).toHaveHeldItem(oran);
    });
  });

  describe("Lum Berry", () => {
    const lum = HeldItemId.LUM_BERRY;

    it.each([
      StatusEffect.PARALYSIS,
      StatusEffect.SLEEP,
      StatusEffect.FREEZE,
      StatusEffect.POISON,
      StatusEffect.TOXIC,
      StatusEffect.BURN,
    ])("should cure %s status on summon in PostSummonPhase and be consumed", async status => {
      game.override.startingHeldItems([{ entry: lum }]).statusEffect(status);

      await game.classicMode.startBattle(SpeciesId.MAGIKARP);
      const player = game.field.getPlayerPokemon();

      expect(player.status).toBeNull();
      expect(player).not.toHaveHeldItem(lum);
    });

    it.each([
      { status: StatusEffect.PARALYSIS, move: MoveId.THUNDER_WAVE },
      { status: StatusEffect.SLEEP, move: MoveId.SPORE },
      { status: StatusEffect.POISON, move: MoveId.POISON_GAS },
      { status: StatusEffect.TOXIC, move: MoveId.TOXIC },
      { status: StatusEffect.BURN, move: MoveId.WILL_O_WISP },
    ])("should cure $status status applied mid-turn and be consumed", async ({ move }) => {
      game.override
        .startingHeldItems([{ entry: lum }])
        .enemyMoveset(move)
        .enemyAbility(AbilityId.NO_GUARD);

      await game.classicMode.startBattle(SpeciesId.MAGIKARP);
      const player = game.field.getPlayerPokemon();

      game.move.use(MoveId.SPLASH);
      await game.toEndOfTurn(false);

      expect(player.status).toBeNull();
      expect(player).not.toHaveHeldItem(lum);
    });

    it("should cure confusion applied mid-turn and be consumed", async () => {
      game.override.startingHeldItems([{ entry: lum }]).enemyMoveset(MoveId.CONFUSE_RAY);

      await game.classicMode.startBattle(SpeciesId.MAGIKARP);
      const player = game.field.getPlayerPokemon();

      game.move.use(MoveId.SPLASH);
      await game.toEndOfTurn(false);

      expect(player.getTag(BattlerTagType.CONFUSED)).toBeUndefined();
      expect(player).not.toHaveHeldItem(lum);
    });
  });

  describe("Enigma Berry", () => {
    const enigma = HeldItemId.ENIGMA_BERRY;

    it("should heal 25% of max HP after being hit by a super-effective move", async () => {
      game.override.startingHeldItems([{ entry: enigma }]).enemyMoveset(MoveId.THUNDERBOLT);

      await game.classicMode.startBattle(SpeciesId.FEEBAS);

      const player = game.field.getPlayerPokemon();
      const hpBefore = player.hp;

      game.move.use(MoveId.SPLASH);
      await game.toEndOfTurn(false);

      expect(player.turnData.attacksReceived).toHaveLength(1);
      const damageTaken = player.turnData.attacksReceived[0].damage;
      expect(damageTaken).toBeGreaterThan(0);
      expect(player.hp).toBe(hpBefore - damageTaken + toDmgValue(player.getMaxHp() / 4));
      expect(player).not.toHaveHeldItem(enigma);
    });
  });

  describe("Stat-boosting berries", () => {
    it.each([
      { item: HeldItemId.LIECHI_BERRY, stat: Stat.ATK },
      { item: HeldItemId.GANLON_BERRY, stat: Stat.DEF },
      { item: HeldItemId.PETAYA_BERRY, stat: Stat.SPATK },
      { item: HeldItemId.APICOT_BERRY, stat: Stat.SPDEF },
      { item: HeldItemId.SALAC_BERRY, stat: Stat.SPD },
    ])("$item should raise $stat by 1 stage when below 1/4 HP", async ({ item, stat }) => {
      game.override.startingHeldItems([{ entry: item }]);
      const player = await runBerryTurn(0.2);

      expect(player.getStatStage(stat as BattleStat)).toBe(1);
      expect(player).not.toHaveHeldItem(item);
    });

    it.each([HeldItemId.LIECHI_BERRY, HeldItemId.GANLON_BERRY])(
      "%s should not activate when above 1/4 HP",
      async item => {
        game.override.startingHeldItems([{ entry: item }]);
        const player = await runBerryTurn(0.9);

        expect(player).toHaveHeldItem(item);
      },
    );
  });

  describe("Lansat Berry", () => {
    it("should grant a heightened crit rate when below 1/4 HP", async () => {
      game.override.startingHeldItems([{ entry: HeldItemId.LANSAT_BERRY }]);
      const player = await runBerryTurn(0.2);

      expect(player).toHaveBattlerTag(BattlerTagType.CRIT_BOOST);
      expect(player).not.toHaveHeldItem(HeldItemId.LANSAT_BERRY);
    });

    it("should not activate when above 1/4 HP", async () => {
      game.override.startingHeldItems([{ entry: HeldItemId.LANSAT_BERRY }]);
      const player = await runBerryTurn(0.9);

      expect(player).toHaveHeldItem(HeldItemId.LANSAT_BERRY);
    });
  });

  describe("Starf Berry", () => {
    it("should raise a random stat by 2 stages when below 1/4 HP", async () => {
      game.override.startingHeldItems([{ entry: HeldItemId.STARF_BERRY }]);
      const player = await runBerryTurn(0.2);

      const totalStages = EFFECTIVE_STATS.reduce(
        (sum, stat) => sum + Phaser.Math.Clamp(player.getStatStage(stat), 0, 6),
        0,
      );
      expect(totalStages).toBe(2);
      expect(player).not.toHaveHeldItem(HeldItemId.STARF_BERRY);
    });
  });

  describe("Leppa Berry", () => {
    // This is done jankily because PP usage isn't stable with moveset overrides
    async function prepareLeppaHolder(ppUsedRatio: number) {
      game.override.startingHeldItems([{ entry: HeldItemId.LEPPA_BERRY }]);
      await game.classicMode.startBattle(SpeciesId.MAGIKARP);

      const player = game.field.getPlayerPokemon();
      const moveset = player.getMoveset();
      const splash = new PokemonMove(MoveId.SPLASH);
      moveset.splice(0, moveset.length, splash);
      splash.ppUsed = Math.ceil(splash.getMovePp() * ppUsedRatio);
      return { player, splash };
    }

    it("should restore 10 PP to a depleted move and be consumed", async () => {
      const { player, splash } = await prepareLeppaHolder(1);

      applySingleHeldItem(HeldItemId.LEPPA_BERRY, HeldItemEffect.BERRY_PP, { pokemon: player });

      expect(player).toHaveUsedPP(MoveId.SPLASH, splash.getMovePp() - 10);
      expect(player).not.toHaveHeldItem(HeldItemId.LEPPA_BERRY);
    });

    it("should not activate while no move is fully depleted", async () => {
      const { player } = await prepareLeppaHolder(0.5);

      const leppa = allHeldItems[HeldItemId.LEPPA_BERRY];
      expect(leppa.shouldApply(HeldItemEffect.BERRY_PP, { pokemon: player })).toBe(false);
      expect(player).not.toHaveUsedPP(MoveId.SPLASH, 0);
    });

    it("should activate automatically in MoveEndPhase when a move runs out of PP", async () => {
      const { player, splash } = await prepareLeppaHolder(0);
      splash.ppUsed = splash.getMovePp() - 1;

      game.move.select(MoveId.SPLASH);
      await game.toEndOfTurn(false);

      expect(player).toHaveUsedPP(MoveId.SPLASH, splash.getMovePp() - 10);
      expect(player).not.toHaveHeldItem(HeldItemId.LEPPA_BERRY);
    });
  });

  describe("Multiple berry activations and PostSummonPhase", () => {
    it("should activate one of every eligible pinch berry when below 1/4 HP", async () => {
      game.override.startingHeldItems([{ entry: HeldItemId.LIECHI_BERRY }, { entry: HeldItemId.GANLON_BERRY }]);
      const player = await runBerryTurn(0.2);

      expect(player.getStatStage(Stat.ATK)).toBe(1);
      expect(player.getStatStage(Stat.DEF)).toBe(1);
      expect(player).not.toHaveHeldItem(HeldItemId.LIECHI_BERRY);
      expect(player).not.toHaveHeldItem(HeldItemId.GANLON_BERRY);
    });

    it("should allow two Sitrus Berries to activate in the same turn when the 50% threshold is crossed twice", async () => {
      game.override.enemySpecies(SpeciesId.MAGIKARP).enemyLevel(50).enemyMoveset(MoveId.SEISMIC_TOSS);

      await game.classicMode.startBattle(SpeciesId.MAGIKARP, SpeciesId.SHUCKLE);
      const shuckle = game.scene.getPlayerParty()[1];
      // Shuckle at lv5 has ~20 HP; Seismic Toss from lv50 deals 50 HP unless Shuckle is lv50 (~125 HP)
      shuckle.level = 50;
      shuckle.calculateStats();
      shuckle.hp = Math.floor(shuckle.getMaxHp() * 0.4);
      shuckle.heldItemManager.add(HeldItemId.SITRUS_BERRY, 2);

      // Switch in at 40% HP: PostSummonPhase eats 1st Sitrus Berry (heals to ~65% HP),
      // then enemy Seismic Toss (50 dmg) drops Shuckle back below 50% HP in the same turn,
      // and MoveEndPhase eats the 2nd Sitrus Berry.
      game.doSwitchPokemon(1);
      await game.toEndOfTurn(false);

      expect(shuckle).not.toHaveHeldItem(HeldItemId.SITRUS_BERRY);
    });

    it("should prioritize Sitrus Berry over Oran Berry when both are held", async () => {
      // Add Oran Berry first to verify priority is not insertion-order dependent
      await game.classicMode.startBattle(SpeciesId.MAGIKARP, SpeciesId.SHUCKLE);
      const shuckle = game.scene.getPlayerParty()[1];
      shuckle.level = 100;
      shuckle.calculateStats();
      shuckle.hp = Math.floor(shuckle.getMaxHp() * 0.2);
      shuckle.heldItemManager.add(HeldItemId.ORAN_BERRY, 1);
      shuckle.heldItemManager.add(HeldItemId.SITRUS_BERRY, 1);

      game.doSwitchPokemon(1);
      await game.toEndOfTurn(false);

      expect(shuckle.hp).toBe(Math.floor(shuckle.getMaxHp() * 0.2) + toDmgValue(shuckle.getMaxHp() / 4));
      expect(shuckle).not.toHaveHeldItem(HeldItemId.SITRUS_BERRY);
      expect(shuckle).toHaveHeldItem(HeldItemId.ORAN_BERRY);
    });

    it("should allow two Lum Berries to activate in the same turn when statused twice independently", async () => {
      game.override.startingHeldItems([{ entry: HeldItemId.LUM_BERRY, count: 2 }]).enemyMoveset(MoveId.CONFUSE_RAY);
      await game.classicMode.startBattle(SpeciesId.MAGIKARP);
      const player = game.field.getPlayerPokemon();

      // 1st confusion before turn resolves (consumes 1st Lum Berry, queues ResetStatusPhase)
      player.addTag(BattlerTagType.CONFUSED, 3);
      expect(player.heldItemManager.getStackCount(HeldItemId.LUM_BERRY)).toBe(1);

      // Enemy uses Confuse Ray in the same turn -> consumes 2nd Lum Berry
      game.move.use(MoveId.SPLASH);
      await game.toEndOfTurn(false);

      expect(player.getTag(BattlerTagType.CONFUSED)).toBeUndefined();
      expect(player).not.toHaveHeldItem(HeldItemId.LUM_BERRY);
    });

    it("should allow two Leppa Berries to activate in the same turn when PP is depleted twice independently", async () => {
      game.override.startingHeldItems([{ entry: HeldItemId.LEPPA_BERRY, count: 2 }]);
      await game.classicMode.startBattle(SpeciesId.MAGIKARP);
      const player = game.field.getPlayerPokemon();
      const splash = new PokemonMove(MoveId.SPLASH);
      player.getMoveset().splice(0, player.getMoveset().length, splash);

      splash.ppUsed = splash.getMovePp();
      applySingleHeldItem(HeldItemId.LEPPA_BERRY, HeldItemEffect.BERRY_PP, { pokemon: player });
      expect(player.heldItemManager.getStackCount(HeldItemId.LEPPA_BERRY)).toBe(1);

      splash.ppUsed = splash.getMovePp();
      applySingleHeldItem(HeldItemId.LEPPA_BERRY, HeldItemEffect.BERRY_PP, { pokemon: player });
      expect(player).not.toHaveHeldItem(HeldItemId.LEPPA_BERRY);
    });

    it("should eat eligible berries in PostSummonPhase when switched onto the field", async () => {
      await game.classicMode.startBattle(SpeciesId.MAGIKARP, SpeciesId.MAGIKARP);
      const party = game.scene.getPlayerParty();
      const benched = party[1];
      benched.status = new Status(StatusEffect.BURN);
      benched.hp = Math.floor(benched.getMaxHp() * 0.2);
      benched.heldItemManager.add(HeldItemId.SITRUS_BERRY, 1);
      benched.heldItemManager.add(HeldItemId.LIECHI_BERRY, 1);
      benched.heldItemManager.add(HeldItemId.LUM_BERRY, 1);

      game.doSwitchPokemon(1);
      await game.toEndOfTurn(false);

      expect(benched.status).toBeNull();
      expect(benched.getStatStage(Stat.ATK)).toBe(1);
      expect(benched.hp).toBe(Math.floor(benched.getMaxHp() * 0.2) + toDmgValue(benched.getMaxHp() / 4));
      expect(benched).not.toHaveHeldItem(HeldItemId.SITRUS_BERRY);
      expect(benched).not.toHaveHeldItem(HeldItemId.LIECHI_BERRY);
      expect(benched).not.toHaveHeldItem(HeldItemId.LUM_BERRY);
    });
  });

  it("should use berries held by enemy pokemon as well", async () => {
    game.override.enemyHeldItems([{ entry: HeldItemId.SITRUS_BERRY }]);

    await game.classicMode.startBattle(SpeciesId.MAGIKARP);

    const enemy = game.field.getEnemyPokemon();
    enemy.hp = Math.floor(enemy.getMaxHp() * 0.3);

    game.move.use(MoveId.SPLASH);
    await game.toEndOfTurn(false);

    expect(enemy).not.toHaveHeldItem(HeldItemId.SITRUS_BERRY);
  });
});
