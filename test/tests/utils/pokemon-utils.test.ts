import { SpeciesId } from "#enums/species-id";
import { getFormToUnlock } from "#utils/pokemon-utils";
import { describe, expect, it } from "vitest";

describe("Utils - Pokemon", () => {
  describe("getFormToUnlock", () => {
    it("should return the correct base form for a given caught form and species", () => {
      expect(getFormToUnlock(SpeciesId.PIKACHU, SpeciesId.PICHU, 0)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.PIKACHU, SpeciesId.PICHU, 1)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.PIKACHU, SpeciesId.PICHU, 2)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.PIKACHU, SpeciesId.PICHU, 8)).toEqual(0);

      expect(getFormToUnlock(SpeciesId.LYCANROC, SpeciesId.ROCKRUFF, 0)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.LYCANROC, SpeciesId.ROCKRUFF, 1)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.LYCANROC, SpeciesId.ROCKRUFF, 2)).toEqual(1);
      expect(getFormToUnlock(SpeciesId.LYCANROC, SpeciesId.LYCANROC, 2)).toEqual(-1);

      expect(getFormToUnlock(SpeciesId.URSHIFU, SpeciesId.URSHIFU, 2)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.URSHIFU, SpeciesId.URSHIFU, 3)).toEqual(1);

      expect(getFormToUnlock(SpeciesId.ZYGARDE, SpeciesId.ZYGARDE, 4)).toEqual(2);
      expect(getFormToUnlock(SpeciesId.ZYGARDE, SpeciesId.ZYGARDE, 5)).toEqual(3);

      expect(getFormToUnlock(SpeciesId.CASTFORM, SpeciesId.CASTFORM, 1)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.CASTFORM, SpeciesId.CASTFORM, 2)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.CASTFORM, SpeciesId.CASTFORM, 3)).toEqual(0);

      expect(getFormToUnlock(SpeciesId.CHARIZARD, SpeciesId.CHARIZARD, 3)).toEqual(0);
      expect(getFormToUnlock(SpeciesId.SWAMPERT, SpeciesId.SWAMPERT, 1)).toEqual(0);

      expect(getFormToUnlock(SpeciesId.VIVILLON, SpeciesId.VIVILLON, 10)).toEqual(-1);
    });
  });
});
