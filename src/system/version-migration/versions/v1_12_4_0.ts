import { SpeciesId } from "#enums/species-id";
import { RibbonData } from "#system/ribbon-data";
import type { DexEntry, StarterDataEntry, SystemSaveData } from "#types/save-data";
import type { SessionSaveMigrator, SystemSaveMigrator } from "#types/save-migrators";
import { validateIsArrayOfObjects } from "#utils/migrator-utils";

/** Cosplay Pikachu form indices before the split into separate species */
const COSPLAY_FORM_INDICES = [2, 3, 4, 5, 6, 7] as const;
const GMAX_FORM_INDEX = 8;

function getFormAttr(formIndex: number): bigint {
  return BigInt(1) << BigInt(7 + formIndex);
}

//#region System

/**
 * Unset all Cosplay Pikachu form bits in the seen and caught attributes
 * @param dexData - The dex entry to update for Cosplay Pikachu forms
 */
function clearOldCosplayFormData(dexData: DexEntry): void {
  if (dexData == null) {
    return;
  }
  for (const formIndex of COSPLAY_FORM_INDICES) {
    const formAttr = getFormAttr(formIndex);
    dexData.seenAttr &= ~formAttr;
    dexData.caughtAttr &= ~formAttr;
  }
}

// Move Gmax form data from formindex 8 to 2
function moveGmaxFormData(dexData: DexEntry): void {
  const gmaxFormAttr = getFormAttr(GMAX_FORM_INDEX);

  if (dexData.seenAttr & gmaxFormAttr) {
    dexData.seenAttr &= ~gmaxFormAttr;
    dexData.seenAttr |= getFormAttr(2);
  }
  if (dexData.caughtAttr & gmaxFormAttr) {
    dexData.caughtAttr &= ~gmaxFormAttr;
    dexData.caughtAttr |= getFormAttr(2);
  }
}

function migrateSystemCosplayPikachu(data: SystemSaveData): void {
  const newStarterData: StarterDataEntry = {
    moveset: null,
    eggMoves: 0,
    candyCount: 0,
    friendship: 0,
    abilityAttr: 0,
    passiveAttr: 0,
    valueReduction: 0,
    classicWinCount: 0,
    pity: [0, 0],
  };

  const newDexData: DexEntry = {
    seenAttr: 0n,
    caughtAttr: 0n,
    natureAttr: 0,
    seenCount: 0,
    caughtCount: 0,
    hatchedCount: 0,
    ivs: [0, 0, 0, 0, 0, 0],
    ribbons: RibbonData.fromJSON("0"),
  };

  const pikachuDexData = data.dexData[SpeciesId.PIKACHU];

  let isUnlocked = false;
  let isSeen = false;
  for (const formIndex of COSPLAY_FORM_INDICES) {
    if (pikachuDexData.seenAttr & getFormAttr(formIndex)) {
      newDexData.seenAttr |= getFormAttr(formIndex - 2);
      isSeen = true;
    }
    if (pikachuDexData.caughtAttr & getFormAttr(formIndex)) {
      newDexData.caughtAttr |= getFormAttr(formIndex - 2);
      isUnlocked = true;
    }
  }

  if (isSeen) {
    newDexData.seenAttr |= pikachuDexData.seenAttr & 127n;
    newDexData.seenCount = 1;
  }

  if (isUnlocked) {
    newDexData.caughtAttr |= pikachuDexData.caughtAttr & 127n;
    newStarterData.abilityAttr = 1;

    newDexData.natureAttr = pikachuDexData.natureAttr;
    newDexData.caughtCount = 1;
    newDexData.ivs = [...pikachuDexData.ivs];
  }

  data.starterData[SpeciesId.COSPLAY_PIKACHU] = newStarterData;
  data.dexData[SpeciesId.COSPLAY_PIKACHU] = newDexData;
  clearOldCosplayFormData(pikachuDexData);
  moveGmaxFormData(pikachuDexData);

  delete data.starterData[SpeciesId.PIKACHU];
}

const splitPikachuSystem = {
  name: "splitPikachuSystem",
  version: "1.12.4.0",
  migrate: (data): void => {
    if (!data.starterData || !data.dexData) {
      console.warn("Missing `starterData` or `dexData`, skipping Cosplay Pikachu migration.");
      return;
    }
    migrateSystemCosplayPikachu(data);
  },
} as const satisfies SystemSaveMigrator;

//#endregion System
//#region Session

function migrateSessionCosplayPikachu(data: Record<string, any>, monoGen1: boolean): void {
  if (COSPLAY_FORM_INDICES.includes(data.formIndex)) {
    if (monoGen1) {
      data.formIndex = 0;
    } else {
      data.species = SpeciesId.COSPLAY_PIKACHU;
      data.formIndex -= 2;
    }
  } else if (data.formIndex === GMAX_FORM_INDEX) {
    data.formIndex = 2;
  }
}

function migrateSessionCosplayPikachuFusion(data: Record<string, any>, monoGen1: boolean): void {
  if (COSPLAY_FORM_INDICES.includes(data.fusionFormIndex)) {
    if (monoGen1) {
      data.fusionFormIndex = 0;
    } else {
      data.fusionSpecies = SpeciesId.COSPLAY_PIKACHU;
      data.fusionFormIndex -= 2;
    }
  } else if (data.fusionFormIndex === GMAX_FORM_INDEX) {
    data.fusionFormIndex = 2;
  }
}

function migrateSessionLightBall(modifier: Record<string, unknown>) {
  if (
    modifier.className === "SpeciesStatBoosterModifier"
    && Array.isArray(modifier.typePregenArgs)
    && typeof modifier.typePregenArgs[0] === "string"
    && modifier.typePregenArgs[0] === "LIGHT_BALL"
    && Array.isArray(modifier.args)
    && modifier.args.length > 3
  ) {
    modifier.args[3] = [25, 2025];
  }
}

const migratePikachuSession = {
  name: "splitPikachuSession",
  version: "1.12.4.0",
  migrate: (data): void => {
    let monoGenChallenge: number | undefined;
    const challenges = data.challenges;
    if (validateIsArrayOfObjects(challenges)) {
      monoGenChallenge = challenges.find(c => c.id === 0)?.value as number;
    }

    for (const pokemon of [...data.party, ...data.enemyParty]) {
      if (pokemon.species === SpeciesId.PIKACHU) {
        migrateSessionCosplayPikachu(pokemon, monoGenChallenge === 1);
      }
      if (pokemon.fusionSpecies === SpeciesId.PIKACHU) {
        migrateSessionCosplayPikachuFusion(pokemon, monoGenChallenge === 1);
      }
    }
  },
} as const satisfies SessionSaveMigrator;

const migrateLightBallSession = {
  name: "migrateLightBallSession",
  version: "1.12.4.0",
  migrate: (data): void => {
    if (validateIsArrayOfObjects(data.modifiers)) {
      data.modifiers.forEach(migrateSessionLightBall);
    } else {
      console.warn("Malformed modifiers in save data, skipping Light Ball item migrator");
    }

    if (validateIsArrayOfObjects(data.enemyModifiers)) {
      data.enemyModifiers.forEach(migrateSessionLightBall);
    } else {
      console.warn("Malformed modifiers in save data, skipping Light Ball item migrator");
    }
  },
} as const satisfies SessionSaveMigrator;

//#endregion Session

export const systemMigrators = [splitPikachuSystem] as const satisfies readonly SystemSaveMigrator[];
export const sessionMigrators = [
  migratePikachuSession,
  migrateLightBallSession,
] as const satisfies readonly SessionSaveMigrator[];
