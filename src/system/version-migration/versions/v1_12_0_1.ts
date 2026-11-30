import { defaultStarterSpecies } from "#app/constants";
import { speciesDataRegistry } from "#app/global-species-data-registry";
import { DexAttr } from "#enums/dex-attr";
import { SpeciesId } from "#enums/species-id";
import type { SystemSaveMigrator } from "#types/save-migrators";

const fixDexData = {
  name: "fixDexData",
  version: "1.12.0.1",
  migrate: (data): void => {
    const defaultStarterAttr =
      DexAttr.NON_SHINY | DexAttr.MALE | DexAttr.FEMALE | DexAttr.DEFAULT_VARIANT | DexAttr.DEFAULT_FORM;

    for (const speciesId of speciesDataRegistry.getAllStarters()) {
      if (defaultStarterSpecies.includes(speciesId)) {
        continue;
      }

      const starterEntry = data.starterData[speciesId];
      const dexEntry = data.dexData[speciesId];

      const species = SpeciesId[speciesId];

      if (starterEntry == null) {
        console.warn("Missing starter data for %s (%d)!", species, speciesId);
        continue;
      }
      if (dexEntry == null) {
        console.warn("Missing dex data for %s (%d)!", species, speciesId);
        continue;
      }

      const hasStarterData =
        starterEntry.abilityAttr > 1
        || starterEntry.eggMoves > 0
        || starterEntry.moveset != null
        || starterEntry.passiveAttr > 0
        || starterEntry.valueReduction > 0;

      const noDexData = dexEntry.caughtCount === 0 && dexEntry.hatchedCount === 0 && dexEntry.caughtAttr === 0n;

      if (hasStarterData && noDexData) {
        console.warn("Missing dex data for %s (%d), creating backup data.", species, speciesId);

        data.dexData[speciesId] = {
          ...data.dexData[speciesId],
          caughtCount: 1,
          caughtAttr: defaultStarterAttr,
          natureAttr: 1,
          ivs: [15, 15, 15, 15, 15, 15],
        };
      }
    }
  },
} as const satisfies SystemSaveMigrator;

export const systemMigrators = [fixDexData] as const satisfies readonly SystemSaveMigrator[];
