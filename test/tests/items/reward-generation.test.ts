import type { BattleScene } from "#app/battle-scene";
import { EvolutionItemId } from "#enums/evolution-item";
import { FormChangeItemId } from "#enums/form-change-item-id";
import { HeldItemId } from "#enums/held-item-id";
import { MoveId } from "#enums/move-id";
import { Nature } from "#enums/nature";
import { PokemonType } from "#enums/pokemon-type";
import { RarityTier } from "#enums/rarity-tier";
import { RewardId } from "#enums/reward-id";
import { SpeciesId } from "#enums/species-id";
import { TrainerItemId } from "#enums/trainer-item-id";
import { RewardGenerator, RewardOption } from "#items/reward";
import { RewardPool } from "#items/reward-pool";
import { createRewardFromConfig, generateRewardOptionFromId } from "#items/reward-utils";
import { waveScaledWeightFunc } from "#items/reward-weight-funcs";
import { createEvolutionItemReward, EvolutionItemRewardGenerator } from "#items/rewards/evolution-item";
import { createFormChangeItemReward } from "#items/rewards/form-change";
import { HeldItemReward } from "#items/rewards/held-item-reward";
import { createMintReward, MintRewardGenerator } from "#items/rewards/nature-change";
import { createTeraShardReward, TeraTypeRewardGenerator } from "#items/rewards/tera-type";
import { createTmReward, TmReward } from "#items/rewards/tm";
import { TrainerItemReward } from "#items/rewards/trainer-item-reward";
import { GameManager } from "#test/framework/game-manager";
import { initSceneWithoutEncounterPhase } from "#test/utils/game-manager-utils";
import Phaser from "phaser";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

describe("Items - Reward Generation", () => {
  let phaserGame: Phaser.Game;
  let game: GameManager;
  let scene: BattleScene;

  beforeAll(() => {
    phaserGame = new Phaser.Game({
      type: Phaser.HEADLESS,
    });
  });

  beforeEach(() => {
    game = new GameManager(phaserGame);
    scene = game.scene;
    initSceneWithoutEncounterPhase(scene, [SpeciesId.ABRA, SpeciesId.VOLCARONA]);
  });

  describe("RewardPool.generateOptions", () => {
    it("should generate the requested count of distinct non-generator rewards", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [
          { id: RewardId.POTION, weight: 1 },
          { id: RewardId.ETHER, weight: 1 },
          { id: RewardId.RARE_CANDY, weight: 1 },
          { id: RewardId.BERRY, weight: 0 },
        ],
      });

      const options = pool.generateOptions(3, {
        lockedTiers: [RarityTier.COMMON, RarityTier.COMMON, RarityTier.COMMON],
      });

      expect(options).toHaveLength(3);
      const ids = options.map(o => o.reward.id);
      expect(new Set(ids).size).toBe(3);
      expect(ids).not.toContain(RewardId.BERRY);
    });

    it("should stop early when the pool is exhausted", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [{ id: RewardId.POTION, weight: 1 }],
      });

      const options = pool.generateOptions(3, {
        lockedTiers: [RarityTier.COMMON, RarityTier.COMMON, RarityTier.COMMON],
      });

      expect(options).toHaveLength(1);
      expect(options[0].reward.id).toBe(RewardId.POTION);
    });

    it("should pass rerollCount to dynamic weight functions", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [
          { id: RewardId.POTION, weight: rerolls => (rerolls === 0 ? 1 : 0) },
          { id: RewardId.ETHER, weight: rerolls => (rerolls > 0 ? 1 : 0) },
        ],
      });

      const initialOptions = pool.generateOptions(1, { lockedTiers: [RarityTier.COMMON], rerollCount: 0 });
      const rerollOptions = pool.generateOptions(1, { lockedTiers: [RarityTier.COMMON], rerollCount: 1 });

      expect(initialOptions[0].reward.id).toBe(RewardId.POTION);
      expect(rerollOptions[0].reward.id).toBe(RewardId.ETHER);
    });

    it("should fall back across tiers when the locked tier has no available entries", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [{ id: RewardId.POTION, weight: 1 }],
        [RarityTier.GREAT]: [],
      });

      const options = pool.generateOptions(1, { lockedTiers: [RarityTier.GREAT] });

      expect(options).toHaveLength(1);
      expect(options[0].tier).toBe(RarityTier.COMMON);
      expect(options[0].upgradeCount).toBe(0);
    });

    it("should step up to higher tiers when lower tiers are exhausted", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [],
        [RarityTier.GREAT]: [],
        [RarityTier.ULTRA]: [{ id: RewardId.HYPER_POTION, weight: 1 }],
      });

      const options = pool.generateOptions(1, { lockedTiers: [RarityTier.GREAT] });

      expect(options).toHaveLength(1);
      expect(options[0].tier).toBe(RarityTier.ULTRA);
      expect(options[0].reward.id).toBe(RewardId.HYPER_POTION);
    });

    it("should return an empty array when the pool is completely empty or all entries are unavailable", () => {
      const emptyPool = new RewardPool();
      expect(emptyPool.generateOptions(3)).toEqual([]);

      const unavailablePool = new RewardPool({
        [RarityTier.COMMON]: [{ id: RewardId.POTION, weight: 0 }],
        [RarityTier.GREAT]: [{ id: RewardId.TERA_SHARD, weight: 1 }],
      });
      expect(unavailablePool.generateOptions(3)).toEqual([]);
      expect(unavailablePool.generateOptions(0)).toEqual([]);
    });

    it("should skip TrainerItemId entries already at max stack", () => {
      scene.trainerItems.add(TrainerItemId.EXP_SHARE, 5);
      const pool = new RewardPool({
        [RarityTier.COMMON]: [
          { id: TrainerItemId.EXP_SHARE, weight: 1 },
          { id: RewardId.POTION, weight: 1 },
        ],
      });

      const options = pool.generateOptions(2, { lockedTiers: [RarityTier.COMMON, RarityTier.COMMON] });

      expect(options).toHaveLength(1);
      expect(options[0].reward.id).toBe(RewardId.POTION);
    });

    it("should keep generator entries available when a guaranteed reward leaves remaining capacity", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [{ id: RewardId.MINT, weight: 1 }],
      });

      const options = pool.generateOptions(2, {
        customSettings: {
          guaranteedRewardConfigs: [createMintReward(Nature.ADAMANT)],
          fillRemaining: true,
        },
      });

      expect(options).toHaveLength(2);
      expect(options[0].reward.id).toBe(RewardId.MINT);
      expect(options[1].reward.id).toBe(RewardId.MINT);
      expect(options[0].reward.equals(options[1].reward)).toBe(false);
    });

    it("should remove generator entries when guaranteed rewards exhaust their capacity", () => {
      class SingleEntryGenerator extends RewardGenerator<MoveId> {
        public override getAllAvailableItems(): MoveId[] {
          return [MoveId.TACKLE];
        }

        public override generateReward(moveId: MoveId): TmReward {
          return new TmReward(RewardId.TM_COMMON, moveId);
        }
      }

      const pool = new RewardPool({
        [RarityTier.COMMON]: [{ id: RewardId.POTION, weight: 1 }],
      });
      const generator = new SingleEntryGenerator();
      const first = generator.generateReward(MoveId.TACKLE);

      expect(generator.hasCapacity([first])).toBe(false);

      const options = pool.generateOptions(2, {
        customSettings: {
          guaranteedRewardOptions: [new RewardOption(first, 0, RarityTier.COMMON)],
          fillRemaining: true,
        },
      });

      expect(options).toHaveLength(2);
      expect(options[1].reward.id).toBe(RewardId.POTION);
    });

    it("should respect allowLuckUpgrades: false in customSettings", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [{ id: RewardId.POTION, weight: 1 }],
        [RarityTier.MASTER]: [{ id: RewardId.MASTER_BALL, weight: 1 }],
      });

      const options = pool.generateOptions(1, {
        customSettings: {
          guaranteedRarityTiers: [RarityTier.COMMON],
          allowLuckUpgrades: false,
        },
      });

      expect(options).toHaveLength(1);
      expect(options[0].tier).toBe(RarityTier.COMMON);
      expect(options[0].upgradeCount).toBe(0);
    });

    it("should not fill up to count when fillRemaining is false or already met", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [
          { id: RewardId.POTION, weight: 1 },
          { id: RewardId.ETHER, weight: 1 },
        ],
        [RarityTier.GREAT]: [{ id: RewardId.SUPER_POTION, weight: 1 }],
      });

      const notFilled = pool.generateOptions(4, {
        customSettings: {
          guaranteedRarityTiers: [RarityTier.GREAT],
          fillRemaining: false,
          allowLuckUpgrades: false,
        },
      });
      expect(notFilled).toHaveLength(1);
      expect(notFilled[0].reward.id).toBe(RewardId.SUPER_POTION);

      const alreadyMet = pool.generateOptions(1, {
        customSettings: {
          guaranteedRarityTiers: [RarityTier.COMMON, RarityTier.GREAT],
          fillRemaining: true,
          allowLuckUpgrades: false,
        },
      });
      expect(alreadyMet).toHaveLength(2);
      expect([RewardId.POTION, RewardId.ETHER]).toContain(alreadyMet[0].reward.id);
      expect(alreadyMet[1].reward.id).toBe(RewardId.SUPER_POTION);
    });

    it("should resolve guaranteedRewardConfigs IDs with default tiers, skip exhausted ones, and deduplicate pool", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [
          { id: RewardId.POTION, weight: 1 },
          { id: RewardId.ETHER, weight: 1 },
        ],
      });

      const options = pool.generateOptions(2, {
        customSettings: {
          guaranteedRewardConfigs: [RewardId.POTION, RewardId.TERA_SHARD],
          fillRemaining: true,
        },
      });

      expect(options).toHaveLength(2);
      expect(options[0].reward.id).toBe(RewardId.POTION);
      expect(options[0].tier).toBe(RarityTier.COMMON);
      expect(options[1].reward.id).toBe(RewardId.ETHER);
    });

    it("should deduplicate non-generator guaranteedRewardOptions from the pool when fillRemaining is true", () => {
      const pool = new RewardPool({
        [RarityTier.COMMON]: [
          { id: RewardId.POTION, weight: 1 },
          { id: RewardId.ETHER, weight: 1 },
        ],
      });

      const guaranteed = generateRewardOptionFromId(RewardId.POTION)!;
      const options = pool.generateOptions(2, {
        customSettings: {
          guaranteedRewardOptions: [guaranteed],
          fillRemaining: true,
        },
      });

      expect(options).toHaveLength(2);
      expect(options[0]).toBe(guaranteed);
      expect(options[1].reward.id).toBe(RewardId.ETHER);
    });
  });

  describe("RewardGenerators and factories", () => {
    it("should exclude Tera Shards without Tera Orb or when all party members are Tera-locked", () => {
      const generator = new TeraTypeRewardGenerator();

      expect(generator.getAllAvailableItems()).toEqual([]);

      scene.trainerItems.add(TrainerItemId.TERA_ORB);
      expect(generator.getAllAvailableItems().length).toBeGreaterThan(0);

      // need to clear because initSceneWithoutEncounterPhase doesn't
      scene.getPlayerParty().length = 0;
      initSceneWithoutEncounterPhase(scene, [SpeciesId.TERAPAGOS, SpeciesId.OGERPON, SpeciesId.SHEDINJA]);
      scene.trainerItems.add(TrainerItemId.TERA_ORB);

      expect(generator.getAllAvailableItems()).toEqual([]);
    });

    it("should exclude a shared party Tera type and include all non-UNKNOWN types when mixed", () => {
      const generator = new TeraTypeRewardGenerator();
      scene.trainerItems.add(TrainerItemId.TERA_ORB);

      const [player1, player2] = scene.getPlayerParty();
      player1.teraType = PokemonType.FIRE;
      player2.teraType = PokemonType.FIRE;

      const availableShared = generator.getAllAvailableItems();
      expect(availableShared).not.toContain(PokemonType.FIRE);
      expect(availableShared).not.toContain(PokemonType.UNKNOWN);

      player2.teraType = PokemonType.WATER;
      const availableMixed = generator.getAllAvailableItems();
      expect(availableMixed).toContain(PokemonType.FIRE);
      expect(availableMixed).toContain(PokemonType.WATER);
    });

    it("should assign common vs rare RewardIds in createEvolutionItemReward and EvolutionItemRewardGenerator", () => {
      const commonEvo = createEvolutionItemReward(EvolutionItemId.FIRE_STONE);
      const rareEvo = createEvolutionItemReward(EvolutionItemId.BLACK_AUGURITE);

      expect(commonEvo.id).toBe(RewardId.EVOLUTION_ITEM);
      expect(rareEvo.id).toBe(RewardId.RARE_EVOLUTION_ITEM);

      initSceneWithoutEncounterPhase(scene, [SpeciesId.EEVEE, SpeciesId.SCYTHER]);
      const commonPool = new EvolutionItemRewardGenerator(false).getAllAvailableItems();
      const rarePool = new EvolutionItemRewardGenerator(true).getAllAvailableItems();

      expect(commonPool).toContain(EvolutionItemId.FIRE_STONE);
      expect(commonPool).not.toContain(EvolutionItemId.BLACK_AUGURITE);
      expect(rarePool).toContain(EvolutionItemId.BLACK_AUGURITE);
      expect(rarePool).not.toContain(EvolutionItemId.FIRE_STONE);
    });

    it("should assign common vs rare RewardIds in createFormChangeItemReward", () => {
      const commonForm = createFormChangeItemReward(FormChangeItemId.GRACIDEA);
      const rareForm = createFormChangeItemReward(FormChangeItemId.VENUSAURITE);

      expect(commonForm.id).toBe(RewardId.FORM_CHANGE_ITEM);
      expect(rareForm.id).toBe(RewardId.RARE_FORM_CHANGE_ITEM);
    });

    it("should assign TM tier RewardIds in createTmReward and exclude already-selected rewards in generators", () => {
      const commonTm = createTmReward(MoveId.PROTECT);
      expect(commonTm.id).toBe(RewardId.TM_COMMON);

      const mintGenerator = new MintRewardGenerator();
      const adamant = createMintReward(Nature.ADAMANT);
      const allMints = mintGenerator.getAllAvailableItems().map(n => createMintReward(n));
      const allButAdamant = allMints.filter(m => !m.equals(adamant));

      expect(mintGenerator.hasCapacity()).toBe(true);
      expect(mintGenerator.hasCapacity([adamant])).toBe(true);
      expect(mintGenerator.hasCapacity(allButAdamant)).toBe(true);
      expect(mintGenerator.generateRandomReward(allButAdamant)!).toEqual(adamant);

      const teraShard = createTeraShardReward(PokemonType.DRAGON);
      expect(teraShard.id).toBe(RewardId.TERA_SHARD);

      expect(mintGenerator.hasCapacity(allMints)).toBe(false);
      expect(mintGenerator.generateRandomReward(allMints)).toBeNull();
    });
  });

  describe("reward-utils and reward-weight-funcs", () => {
    it("should resolve RewardConfiguration entries via createRewardFromConfig", () => {
      const existing = createTmReward(MoveId.PROTECT);
      expect(createRewardFromConfig(existing)).toBe(existing);

      const held = createRewardFromConfig(HeldItemId.LEFTOVERS);
      expect(held).toBeInstanceOf(HeldItemReward);
      expect(held?.id).toBe(HeldItemId.LEFTOVERS);

      const trainer = createRewardFromConfig(TrainerItemId.EXP_SHARE);
      expect(trainer).toBeInstanceOf(TrainerItemReward);
      expect(trainer?.id).toBe(TrainerItemId.EXP_SHARE);

      const potion = createRewardFromConfig(RewardId.POTION);
      expect(potion?.id).toBe(RewardId.POTION);

      expect(createRewardFromConfig(RewardId.TERA_SHARD)).toBeNull();
    });

    it("should build RewardOption with default or overridden tier in generateRewardOptionFromId", () => {
      const defaultOpt = generateRewardOptionFromId(RewardId.POTION, 100);
      expect(defaultOpt).not.toBeNull();
      expect(defaultOpt?.tier).toBe(RarityTier.COMMON);
      expect(defaultOpt?.cost).toBe(100);

      const overriddenOpt = generateRewardOptionFromId(RewardId.POTION, 250, RarityTier.ULTRA, 2);
      expect(overriddenOpt?.tier).toBe(RarityTier.ULTRA);
      expect(overriddenOpt?.cost).toBe(250);
      expect(overriddenOpt?.upgradeCount).toBe(2);

      expect(generateRewardOptionFromId(RewardId.TERA_SHARD)).toBeNull();
    });

    it("should compute waveScaledWeightFunc with default and negative stepOffset", () => {
      const standard = waveScaledWeightFunc(50, 4, 6);
      const offset = waveScaledWeightFunc(10, 5, 2, -1);

      scene.currentBattle.waveIndex = 1;
      expect(standard(0)).toBe(6);
      expect(offset(0)).toBe(0);

      scene.currentBattle.waveIndex = 10;
      expect(offset(0)).toBe(0);

      scene.currentBattle.waveIndex = 11;
      expect(offset(0)).toBe(2);

      scene.currentBattle.waveIndex = 200;
      expect(standard(0)).toBe(24);
      expect(offset(0)).toBe(10);
    });
  });
});
