import { CLASSIC_MODE_MYSTERY_ENCOUNTER_WAVES } from "#app/constants";
import { globalScene } from "#app/global-scene";
import { speciesDataRegistry } from "#app/global-species-data-registry";
import { EncounterBattleAnim } from "#data/battle-anims";
import { allAbilities } from "#data/data-lists";
import { CustomPokemonData } from "#data/pokemon-data";
import { AbilityId } from "#enums/ability-id";
import { BattlerIndex } from "#enums/battler-index";
import { Challenges } from "#enums/challenges";
import { EncounterAnim } from "#enums/encounter-anims";
import { HeldItemCategoryId, HeldItemId } from "#enums/held-item-id";
import { MoveCategory } from "#enums/move-category";
import { MoveId } from "#enums/move-id";
import { MoveUseMode } from "#enums/move-use-mode";
import { MysteryEncounterOptionMode } from "#enums/mystery-encounter-option-mode";
import { MysteryEncounterTier } from "#enums/mystery-encounter-tier";
import { MysteryEncounterType } from "#enums/mystery-encounter-type";
import { PartyMemberStrength } from "#enums/party-member-strength";
import type { RegularPokemonType } from "#enums/pokemon-type";
import { RarityTier } from "#enums/reward-tier";
import { SpeciesId } from "#enums/species-id";
import { TrainerType } from "#enums/trainer-type";
import { UiMode } from "#enums/ui-mode";
import type { PlayerPokemon } from "#field/pokemon";
import { getHeldItemTier } from "#items/held-item-default-tiers";
import { isTransferableHeldItem } from "#items/held-item-manager";
import { assignItemsFromConfiguration } from "#items/held-item-pool";
import { PokemonMove } from "#moves/pokemon-move";
import { showEncounterDialogue, showEncounterText } from "#mystery-encounters/encounter-dialogue-utils";
import type { EnemyPartyConfig } from "#mystery-encounters/encounter-phase-utils";
import {
  initBattleWithEnemyConfig,
  leaveEncounterWithoutBattle,
  loadCustomMovesForEncounter,
  selectPokemonForOption,
  setEncounterRewards,
  transitionMysteryEncounterIntroVisuals,
} from "#mystery-encounters/encounter-phase-utils";
import { applyAbilityOverrideToPokemon } from "#mystery-encounters/encounter-pokemon-utils";
import type { MysteryEncounter } from "#mystery-encounters/mystery-encounter";
import { MysteryEncounterBuilder } from "#mystery-encounters/mystery-encounter";
import { MysteryEncounterOptionBuilder } from "#mystery-encounters/mystery-encounter-option";
import { trainerConfigs } from "#trainers/trainer-config";
import { TrainerPartyCompoundTemplate, TrainerPartyTemplate } from "#trainers/trainer-party-template";
import type { HeldItemPool } from "#types/held-item-data-types";
import type { ConfirmModeConfig } from "#types/ui-types";
import { randSeedInt, randSeedShuffle } from "#utils/common";
import { isItemInCategory } from "#utils/item-utils";
import { getRandomRegularPokemonType } from "#utils/pokemon-utils";

/** the i18n namespace for the encounter */
const namespace = "mysteryEncounters/clowningAround";

const RANDOM_ABILITY_POOL = [
  AbilityId.STURDY,
  AbilityId.INTIMIDATE,
  AbilityId.SERENE_GRACE,
  AbilityId.GUTS,
  AbilityId.DOWNLOAD,
  AbilityId.MAGIC_GUARD,
  AbilityId.MOLD_BREAKER,
  AbilityId.UNAWARE,
  AbilityId.SHEER_FORCE,
  AbilityId.FLARE_BOOST,
  AbilityId.REGENERATOR,
  AbilityId.PRANKSTER,
  // AbilityId.PROTEAN, TODO: Enable Protean when it is changed to once per time on field
  // AbilityId.MAGICIAN, TODO: Enable Magician after it is nerfed in 1.13
  AbilityId.OPPORTUNIST,
];

/**
 * Clowning Around encounter.
 * @see {@link https://github.com/pagefaultgames/pokerogue/issues/3807 | GitHub Issue #3807}
 * @see For biome requirements check {@linkcode mysteryEncountersByBiome}
 */
export const ClowningAroundEncounter: MysteryEncounter = MysteryEncounterBuilder.withEncounterType(
  MysteryEncounterType.CLOWNING_AROUND,
)
  .withEncounterTier(MysteryEncounterTier.ULTRA)
  .withDisallowedChallenges(Challenges.SINGLE_TYPE)
  .withSceneWaveRangeRequirement(80, CLASSIC_MODE_MYSTERY_ENCOUNTER_WAVES[1])
  .withAnimations(EncounterAnim.SMOKESCREEN)
  .withAutoHideIntroVisuals(false)
  .withIntroSpriteConfigs([
    {
      species: SpeciesId.MR_MIME,
      spriteKey: "",
      fileRoot: "",
      hasShadow: true,
      repeat: true,
      x: -25,
      tint: 0.3,
      y: -3,
      yShadow: -3,
    },
    {
      species: SpeciesId.BLACEPHALON,
      spriteKey: "",
      fileRoot: "",
      hasShadow: true,
      repeat: true,
      x: 25,
      tint: 0.3,
      y: -3,
      yShadow: -3,
    },
    {
      spriteKey: "harlequin",
      fileRoot: "trainer",
      hasShadow: true,
      x: 0,
      y: 2,
      yShadow: 2,
    },
  ])
  .withIntroDialogue([
    {
      text: `${namespace}:intro`,
    },
    {
      text: `${namespace}:introDialogue`,
      speaker: `${namespace}:speaker`,
    },
  ])
  .withOnInit(() => {
    const encounter = globalScene.currentBattle.mysteryEncounter!;

    const clownTrainerType = TrainerType.HARLEQUIN;
    const clownConfig = trainerConfigs[clownTrainerType].clone();
    const clownPartyTemplate = new TrainerPartyCompoundTemplate(
      new TrainerPartyTemplate(1, PartyMemberStrength.STRONG),
      new TrainerPartyTemplate(1, PartyMemberStrength.STRONGER),
    );
    clownConfig.setPartyTemplates(clownPartyTemplate);
    clownConfig.setDoubleOnly();
    // @ts-expect-error
    clownConfig.partyTemplateFunc = null; // Overrides party template func if it exists

    // Generate random ability for Blacephalon from pool
    // TODO: should this use `randSeedItem`?
    const ability = RANDOM_ABILITY_POOL[randSeedInt(RANDOM_ABILITY_POOL.length)];
    encounter.setDialogueToken("ability", allAbilities[ability].name);
    encounter.misc = { ability };

    // Decide the random types for Blacephalon. They should not be the same.
    const firstType: number = randSeedInt(18);
    let secondType: number = randSeedInt(17);
    if (secondType >= firstType) {
      secondType++;
    }

    encounter.enemyPartyConfigs.push({
      trainerConfig: clownConfig,
      pokemonConfigs: [
        // Overrides first 2 pokemon to be Mr. Mime and Blacephalon
        {
          species: speciesDataRegistry.getSpecies(SpeciesId.MR_MIME),
          isBoss: true,
          moveSet: [MoveId.TEETER_DANCE, MoveId.METRONOME, MoveId.DAZZLING_GLEAM, MoveId.PSYCHIC],
        },
        {
          // Blacephalon has the random ability from pool, and 2 entirely random types to fit with the theme of the encounter
          species: speciesDataRegistry.getSpecies(SpeciesId.BLACEPHALON),
          customPokemonData: new CustomPokemonData({
            ability,
            types: [firstType, secondType],
          }),
          isBoss: true,
          moveSet: [MoveId.TRICK, MoveId.HYPNOSIS, MoveId.SHADOW_BALL, MoveId.MIND_BLOWN],
        },
      ],
      doubleBattle: true,
    });

    // Load animations/sfx for start of fight moves
    loadCustomMovesForEncounter([MoveId.ROLE_PLAY, MoveId.TAUNT]);

    encounter.setDialogueToken("blacephalonName", speciesDataRegistry.getSpecies(SpeciesId.BLACEPHALON).getName());

    return true;
  })
  .setLocalizationKey(`${namespace}`)
  .withTitle(`${namespace}:title`)
  .withDescription(`${namespace}:description`)
  .withQuery(`${namespace}:query`)
  .withOption(
    MysteryEncounterOptionBuilder.newOptionWithMode(MysteryEncounterOptionMode.DEFAULT)
      .withDialogue({
        buttonLabel: `${namespace}:option.1.label`,
        buttonTooltip: `${namespace}:option.1.tooltip`,
        selected: [
          {
            text: `${namespace}:option.1.selected`,
            speaker: `${namespace}:speaker`,
          },
        ],
      })
      .withOptionPhase(async () => {
        const encounter = globalScene.currentBattle.mysteryEncounter!;
        // Spawn battle
        const config: EnemyPartyConfig = encounter.enemyPartyConfigs[0];

        setEncounterRewards({ fillRemaining: true });

        // TODO: when Magic Room is implemented, add it to start of battle
        encounter.startOfBattleEffects.push(
          {
            // Mr. Mime copies the Blacephalon's random ability
            sourceBattlerIndex: BattlerIndex.ENEMY,
            targets: [BattlerIndex.ENEMY_2],
            move: new PokemonMove(MoveId.ROLE_PLAY),
            useMode: MoveUseMode.IGNORE_PP,
          },
          {
            sourceBattlerIndex: BattlerIndex.ENEMY_2,
            targets: [BattlerIndex.PLAYER],
            move: new PokemonMove(MoveId.TAUNT),
            useMode: MoveUseMode.IGNORE_PP,
          },
          {
            sourceBattlerIndex: BattlerIndex.ENEMY_2,
            targets: [BattlerIndex.PLAYER_2],
            move: new PokemonMove(MoveId.TAUNT),
            useMode: MoveUseMode.IGNORE_PP,
          },
        );

        await transitionMysteryEncounterIntroVisuals();
        await initBattleWithEnemyConfig(config);
      })
      .withPostOptionPhase(async (): Promise<boolean> => {
        // After the battle, offer the player the opportunity to permanently swap ability
        const abilityWasSwapped = await handleSwapAbility();
        if (abilityWasSwapped) {
          await showEncounterText(`${namespace}:option.1.abilityGained`);
        }

        // Play animations once ability swap is complete
        // Trainer sprite that is shown at end of battle is not the same as mystery encounter intro visuals
        globalScene.tweens.add({
          targets: globalScene.currentBattle.trainer,
          x: "+=16",
          y: "-=16",
          alpha: 0,
          ease: "Sine.easeInOut",
          duration: 250,
        });
        const background = new EncounterBattleAnim(
          EncounterAnim.SMOKESCREEN,
          globalScene.getPlayerPokemon()!,
          globalScene.getPlayerPokemon(),
        );
        background.playWithoutTargets(230, 40, 2);
        return true;
      })
      .build(),
  )
  .withOption(
    MysteryEncounterOptionBuilder.newOptionWithMode(MysteryEncounterOptionMode.DEFAULT)
      .withDialogue({
        buttonLabel: `${namespace}:option.2.label`,
        buttonTooltip: `${namespace}:option.2.tooltip`,
        selected: [
          {
            text: `${namespace}:option.2.selected`,
            speaker: `${namespace}:speaker`,
          },
          {
            text: `${namespace}:option.2.selected2`,
          },
          {
            text: `${namespace}:option.2.selected3`,
            speaker: `${namespace}:speaker`,
          },
        ],
      })
      .withPreOptionPhase(async () => {
        // Swap player's items on pokemon with the most items
        // Item comparisons look at whichever Pokemon has the greatest number of TRANSFERABLE, non-berry items
        // So Vitamins, form change items, etc. are not included
        const encounter = globalScene.currentBattle.mysteryEncounter!;

        const party = globalScene.getPlayerParty();
        let mostHeldItemsPokemon = party[0];
        let count = mostHeldItemsPokemon.heldItemManager
          .getFilteredItems(isTransferableHeldItem)
          .filter(m => !isItemInCategory(m, HeldItemCategoryId.BERRY))
          .reduce((v, m) => v + mostHeldItemsPokemon.heldItemManager.getStackCount(m), 0);

        for (const pokemon of party) {
          const nextCount = pokemon.heldItemManager
            .getFilteredItems(isTransferableHeldItem)
            .filter(m => !isItemInCategory(m, HeldItemCategoryId.BERRY))
            .reduce((v, m) => v + pokemon.heldItemManager.getStackCount(m), 0);
          if (nextCount > count) {
            mostHeldItemsPokemon = pokemon;
            count = nextCount;
          }
        }

        encounter.setDialogueToken("switchPokemon", mostHeldItemsPokemon.getNameToRender());

        const items = mostHeldItemsPokemon.heldItemManager
          .getFilteredItems(isTransferableHeldItem)
          .filter(m => !isItemInCategory(m, HeldItemCategoryId.BERRY))
          .toArray();

        // Shuffles Berries (if they have any)
        const oldBerries = mostHeldItemsPokemon.heldItemManager
          .getItems()
          .filter(m => isItemInCategory(m, HeldItemCategoryId.BERRY));

        let numBerries = 0;
        for (const berry of oldBerries) {
          const stack = mostHeldItemsPokemon.heldItemManager.getStackCount(berry);
          numBerries += stack;
          mostHeldItemsPokemon.heldItemManager.remove(berry, stack);
        }

        assignItemsFromConfiguration(
          [
            {
              entry: HeldItemCategoryId.BERRY,
              count: numBerries,
            },
          ],
          mostHeldItemsPokemon,
        );

        // Shuffle Transferable held items in the same tier (only shuffles Ultra and Rogue atm)
        // For the purpose of this ME, Soothe Bells and Lucky Eggs are counted as Ultra tier
        // And Golden Eggs as Rogue tier
        let numUltra = 0;
        let numRogue = 0;

        for (const m of items) {
          const tier = getHeldItemTier(m);
          const stack = mostHeldItemsPokemon.heldItemManager.getStackCount(m);
          if (tier === RarityTier.ROGUE) {
            numRogue += stack;
            // TODO: Doing this to preserve previous behavior (treating soothe bell as ultra tier), but check with balance if intended
          } else if (tier === RarityTier.ULTRA || m === HeldItemId.SOOTHE_BELL) {
            numUltra += stack;
          }
          mostHeldItemsPokemon.heldItemManager.remove(m, stack);
        }

        assignItemsFromConfiguration(
          [
            {
              entry: ultraPool,
              count: numUltra,
            },
          ],
          mostHeldItemsPokemon,
        );

        assignItemsFromConfiguration(
          [
            {
              entry: roguePool,
              count: numRogue,
            },
          ],
          mostHeldItemsPokemon,
        );
      })
      .withOptionPhase(async () => {
        leaveEncounterWithoutBattle(true);
      })
      .withPostOptionPhase(async () => {
        // Play animations
        const background = new EncounterBattleAnim(
          EncounterAnim.SMOKESCREEN,
          globalScene.getPlayerPokemon()!,
          globalScene.getPlayerPokemon(),
        );
        background.playWithoutTargets(230, 40, 2);
        await transitionMysteryEncounterIntroVisuals(true, true, 200);
      })
      .build(),
  )
  .withOption(
    MysteryEncounterOptionBuilder.newOptionWithMode(MysteryEncounterOptionMode.DEFAULT)
      .withDialogue({
        buttonLabel: `${namespace}:option.3.label`,
        buttonTooltip: `${namespace}:option.3.tooltip`,
        selected: [
          {
            text: `${namespace}:option.3.selected`,
            speaker: `${namespace}:speaker`,
          },
          {
            text: `${namespace}:option.3.selected2`,
          },
          {
            text: `${namespace}:option.3.selected3`,
            speaker: `${namespace}:speaker`,
          },
        ],
      })
      .withPreOptionPhase(async () => {
        // Randomize the second type of all player's pokemon
        // If the pokemon does not normally have a second type, it will gain 1
        for (const pokemon of globalScene.getPlayerParty()) {
          const originalTypes = pokemon.getTypes({
            includeTeraType: false,
            bypassSummonData: true,
            ignoreThirdType: true,
          });

          // If the Pokemon has non-status moves that don't match the Pokemon's type, prioritizes those as the new type
          // Makes the "randomness" of the shuffle slightly less punishing
          let priorityTypes = pokemon.moveset
            .filter(
              move => !originalTypes.includes(move.getMove().type) && move.getMove().category !== MoveCategory.STATUS,
            )
            .map(move => move.getMove().type) as RegularPokemonType[];
          if (priorityTypes?.length > 0) {
            priorityTypes = [...new Set(priorityTypes)].sort();
            priorityTypes = randSeedShuffle(priorityTypes);
          }

          const newTypes: (RegularPokemonType | null)[] = [null];
          let secondType: RegularPokemonType | undefined;
          while (secondType == null || originalTypes.includes(secondType)) {
            if (priorityTypes.length > 0) {
              secondType = priorityTypes.pop();
            } else {
              secondType = getRandomRegularPokemonType();
            }
          }
          newTypes.push(secondType);

          // Apply the type changes (to both base and fusion, if pokemon is fused)
          pokemon.customPokemonData.types = newTypes;
          if (pokemon.isFusion()) {
            if (!pokemon.fusionCustomPokemonData) {
              pokemon.fusionCustomPokemonData = new CustomPokemonData();
            }
            pokemon.fusionCustomPokemonData.types = newTypes;
          }
        }
      })
      .withOptionPhase(async () => {
        leaveEncounterWithoutBattle(true);
      })
      .withPostOptionPhase(async () => {
        // Play animations
        const background = new EncounterBattleAnim(
          EncounterAnim.SMOKESCREEN,
          globalScene.getPlayerPokemon()!,
          globalScene.getPlayerPokemon(),
        );
        background.playWithoutTargets(230, 40, 2);
        await transitionMysteryEncounterIntroVisuals(true, true, 200);
      })
      .build(),
  )
  .withOutroDialogue([
    {
      text: `${namespace}:outro`,
    },
  ])
  .build();

async function handleSwapAbility(): Promise<boolean> {
  const { promise, resolve } = Promise.withResolvers<boolean>();

  await showEncounterDialogue(`${namespace}:option.1.applyAbilityDialogue`, `${namespace}:speaker`);
  await showEncounterText(`${namespace}:option.1.applyAbilityMessage`);

  await globalScene.ui.setMode(UiMode.MESSAGE);
  displayYesNoOptions(resolve);

  return promise;
}

function displayYesNoOptions(resolve: { (value: boolean | PromiseLike<boolean>): void; (arg0: boolean): void }): void {
  showEncounterText(`${namespace}:option.1.abilityPrompt`, { callbackDelay: 500, prompt: false });

  const confirmMenuConfig: ConfirmModeConfig = {
    yesHandler: () => {
      onYesAbilitySwap(resolve);
      return true;
    },
    noHandler: () => {
      resolve(false);
      return true;
    },
  };

  globalScene.ui.setModeWithoutClear(UiMode.CONFIRM, confirmMenuConfig);
}

function onYesAbilitySwap(resolve: {
  (value: boolean | PromiseLike<boolean>): void;
  (arg0: boolean): void;
  (arg0: boolean): any;
}): void {
  const onPokemonSelected = (pokemon: PlayerPokemon): void => {
    // Do ability swap
    const encounter = globalScene.currentBattle.mysteryEncounter!;

    applyAbilityOverrideToPokemon(pokemon, encounter.misc.ability);
    encounter.setDialogueToken("chosenPokemon", pokemon.getNameToRender());
    globalScene.ui.setMode(UiMode.MESSAGE).then(() => resolve(true));
  };

  const onPokemonNotSelected = (): void => {
    globalScene.ui.setMode(UiMode.MESSAGE).then(() => {
      displayYesNoOptions(resolve);
    });
  };

  selectPokemonForOption(onPokemonSelected, onPokemonNotSelected);
}

const ultraPool: HeldItemPool = [
  { entry: HeldItemCategoryId.TYPE_ATTACK_BOOSTER, weight: 1 },
  { entry: HeldItemId.REVIVER_SEED, weight: 1 },
  { entry: HeldItemId.GOLDEN_PUNCH, weight: 1 },
  { entry: HeldItemId.QUICK_CLAW, weight: 1 },
  { entry: HeldItemId.WIDE_LENS, weight: 1 },
];

const roguePool: HeldItemPool = [
  { entry: HeldItemId.LEFTOVERS, weight: 1 },
  { entry: HeldItemId.SHELL_BELL, weight: 1 },
  { entry: HeldItemId.SOUL_DEW, weight: 1 },
  { entry: HeldItemId.SCOPE_LENS, weight: 1 },
  { entry: HeldItemId.BATON, weight: 1 },
  { entry: HeldItemId.FOCUS_BAND, weight: 1 },
  { entry: HeldItemId.KINGS_ROCK, weight: 1 },
  { entry: HeldItemId.GRIP_CLAW, weight: 1 },
];
