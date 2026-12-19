import type { SystemSaveMigrator } from "#types/save-migrators";

const removeManaphyEggStat = {
  name: "removeManaphyEggStat",
  version: "1.12.4.0",
  migrate: (data): void => {
    // @ts-expect-error: `manaphyEggsPulled` doesn't exist anymore on the type definition
    data.gameStats.manaphyEggsPulled = undefined;
  },
} as const satisfies SystemSaveMigrator;

export const systemMigrators = [removeManaphyEggStat] as const satisfies readonly SystemSaveMigrator[];
