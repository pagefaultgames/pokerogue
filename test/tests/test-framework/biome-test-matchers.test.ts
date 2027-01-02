import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// TODO: Remove and replace with per-rule `RuleTester` tests once Biome adds RuleTester and actually has ergonomic JS plugins
const require = createRequire(import.meta.url);
const BIOME_BIN = require.resolve("@biomejs/biome/bin/biome");
const REPO_ROOT = resolve(import.meta.dirname, "../../..");

interface BiomeDiagnostic {
  severity: "fatal" | "error" | "warning" | "information" | "hint";
  message: string;
  category: string;
  location: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
}

interface BiomeJsonReport {
  diagnostics: BiomeDiagnostic[];
}

interface RewriteCase {
  name: string;
  input: string;
  expected: string;
}

interface DiagnosticOnlyCase {
  name: string;
  input: string;
  severity: "error" | "warning";
  messageIncludes: string;
}

interface ValidCase {
  name: string;
  input: string;
}

const REWRITE_CASES: readonly RewriteCase[] = [
  // #region toHaveFainted
  {
    name: "toHaveFainted: isFainted() toBe(true)",
    input: "expect(p.isFainted()).toBe(true);",
    expected: "expect(p).toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() toEqual(true)",
    input: "expect(p.isFainted()).toEqual(true);",
    expected: "expect(p).toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() toStrictEqual(true)",
    input: "expect(p.isFainted()).toStrictEqual(true);",
    expected: "expect(p).toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() toBeTruthy()",
    input: "expect(p.isFainted()).toBeTruthy();",
    expected: "expect(p).toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() toBe(false)",
    input: "expect(p.isFainted()).toBe(false);",
    expected: "expect(p).not.toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() toBeFalsy()",
    input: "expect(p.isFainted()).toBeFalsy();",
    expected: "expect(p).not.toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() not.toBe(false)",
    input: "expect(p.isFainted()).not.toBe(false);",
    expected: "expect(p).toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() not.toBeFalsy()",
    input: "expect(p.isFainted()).not.toBeFalsy();",
    expected: "expect(p).toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() not.toBe(true)",
    input: "expect(p.isFainted()).not.toBe(true);",
    expected: "expect(p).not.toHaveFainted();",
  },
  {
    name: "toHaveFainted: isFainted() not.toBeTruthy()",
    input: "expect(p.isFainted()).not.toBeTruthy();",
    expected: "expect(p).not.toHaveFainted();",
  },
  {
    name: "toHaveFainted: hp toBe(0)",
    input: "expect(p.hp).toBe(0);",
    expected: "expect(p).toHaveFainted();",
  },
  {
    name: "toHaveFainted: hp not.toBe(0)",
    input: "expect(p.hp).not.toBe(0);",
    expected: "expect(p).not.toHaveFainted();",
  },
  // #endregion toHaveFainted

  // #region toHaveFullHp (must precede toHaveTakenDamage & toHaveHp)
  {
    name: "toHaveFullHp: isFullHp() toBe(true)",
    input: "expect(p.isFullHp()).toBe(true);",
    expected: "expect(p).toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: isFullHp() toBeTruthy()",
    input: "expect(p.isFullHp()).toBeTruthy();",
    expected: "expect(p).toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: getInverseHp() toBe(0)",
    input: "expect(p.getInverseHp()).toBe(0);",
    expected: "expect(p).toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: hp toBe(getMaxHp())",
    input: "expect(p.hp).toBe(p.getMaxHp());",
    expected: "expect(p).toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: isFullHp() toBe(false)",
    input: "expect(p.isFullHp()).toBe(false);",
    expected: "expect(p).not.toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: isFullHp() toBeFalsy()",
    input: "expect(p.isFullHp()).toBeFalsy();",
    expected: "expect(p).not.toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: hp toBeLessThan(getMaxHp())",
    input: "expect(p.hp).toBeLessThan(p.getMaxHp());",
    expected: "expect(p).not.toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: isFullHp() not.toBe(false)",
    input: "expect(p.isFullHp()).not.toBe(false);",
    expected: "expect(p).toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: isFullHp() not.toBeFalsy()",
    input: "expect(p.isFullHp()).not.toBeFalsy();",
    expected: "expect(p).toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: isFullHp() not.toBe(true)",
    input: "expect(p.isFullHp()).not.toBe(true);",
    expected: "expect(p).not.toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: getInverseHp() not.toBe(0)",
    input: "expect(p.getInverseHp()).not.toBe(0);",
    expected: "expect(p).not.toHaveFullHp();",
  },
  {
    name: "toHaveFullHp: hp not.toBe(getMaxHp())",
    input: "expect(p.hp).not.toBe(p.getMaxHp());",
    expected: "expect(p).not.toHaveFullHp();",
  },
  // #endregion toHaveFullHp

  // #region toHaveTakenDamage (must precede toHaveHp)
  {
    name: "toHaveTakenDamage: hp toBe(getMaxHp() - dmg)",
    input: "expect(p.hp).toBe(p.getMaxHp() - 25);",
    expected: "expect(p).toHaveTakenDamage(25);",
  },
  {
    name: "toHaveTakenDamage: getInverseHp() toBe(dmg)",
    input: "expect(p.getInverseHp()).toBe(25);",
    expected: "expect(p).toHaveTakenDamage(25);",
  },
  {
    name: "toHaveTakenDamage: hp not.toBe(getMaxHp() - dmg)",
    input: "expect(p.hp).not.toBe(p.getMaxHp() - 25);",
    expected: "expect(p).not.toHaveTakenDamage(25);",
  },
  {
    name: "toHaveTakenDamage: getInverseHp() not.toBe(dmg)",
    input: "expect(p.getInverseHp()).not.toBe(25);",
    expected: "expect(p).not.toHaveTakenDamage(25);",
  },
  // #endregion toHaveTakenDamage

  // #region toHaveHp
  { name: "toHaveHp: hp toBe(val)", input: "expect(p.hp).toBe(42);", expected: "expect(p).toHaveHp(42);" },
  { name: "toHaveHp: hp not.toBe(val)", input: "expect(p.hp).not.toBe(42);", expected: "expect(p).not.toHaveHp(42);" },
  // #endregion toHaveHp

  // #region toHaveStatStage
  {
    name: "toHaveStatStage: positive",
    input: "expect(p.getStatStage(Stat.ATK)).toBe(2);",
    expected: "expect(p).toHaveStatStage(Stat.ATK, 2);",
  },
  {
    name: "toHaveStatStage: negated",
    input: "expect(p.getStatStage(Stat.ATK)).not.toBe(2);",
    expected: "expect(p).not.toHaveStatStage(Stat.ATK, 2);",
  },
  // #endregion toHaveStatStage

  // #region toHaveEffectiveStat (2-arg before 1-arg)
  {
    name: "toHaveEffectiveStat: 1-arg positive",
    input: "expect(p.getEffectiveStat(Stat.SPD)).toBe(100);",
    expected: "expect(p).toHaveEffectiveStat(Stat.SPD, 100);",
  },
  {
    name: "toHaveEffectiveStat: 2-arg positive",
    input: "expect(p.getEffectiveStat(Stat.SPDEF, opts)).toBe(100);",
    expected: "expect(p).toHaveEffectiveStat(Stat.SPDEF, 100, opts);",
  },
  {
    name: "toHaveEffectiveStat: 1-arg negated",
    input: "expect(p.getEffectiveStat(Stat.SPD)).not.toBe(100);",
    expected: "expect(p).not.toHaveEffectiveStat(Stat.SPD, 100);",
  },
  {
    name: "toHaveEffectiveStat: 2-arg negated",
    input: "expect(p.getEffectiveStat(Stat.SPDEF, opts)).not.toBe(100);",
    expected: "expect(p).not.toHaveEffectiveStat(Stat.SPDEF, 100, opts);",
  },
  // #endregion toHaveEffectiveStat

  // #region toHaveShownMessage
  {
    name: "toHaveShownMessage: positive",
    input: 'expect(game.textInterceptor.logs).toContain("hello");',
    expected: 'expect(game).toHaveShownMessage("hello");',
  },
  {
    name: "toHaveShownMessage: negated",
    input: 'expect(game.textInterceptor.logs).not.toContain("hello");',
    expected: 'expect(game).not.toHaveShownMessage("hello");',
  },
  // #endregion toHaveShownMessage

  // #region toHaveAbilityApplied
  {
    name: "toHaveAbilityApplied: toContain",
    input: "expect(p.waveData.abilitiesApplied).toContain(AbilityId.INTIMIDATE);",
    expected: "expect(p).toHaveAbilityApplied(AbilityId.INTIMIDATE);",
  },
  {
    name: "toHaveAbilityApplied: has() toBe(true)",
    input: "expect(p.waveData.abilitiesApplied.has(AbilityId.INTIMIDATE)).toBe(true);",
    expected: "expect(p).toHaveAbilityApplied(AbilityId.INTIMIDATE);",
  },
  {
    name: "toHaveAbilityApplied: has() toBeTruthy()",
    input: "expect(p.waveData.abilitiesApplied.has(AbilityId.INTIMIDATE)).toBeTruthy();",
    expected: "expect(p).toHaveAbilityApplied(AbilityId.INTIMIDATE);",
  },
  {
    name: "toHaveAbilityApplied: has() toBe(false)",
    input: "expect(p.waveData.abilitiesApplied.has(AbilityId.INTIMIDATE)).toBe(false);",
    expected: "expect(p).not.toHaveAbilityApplied(AbilityId.INTIMIDATE);",
  },
  {
    name: "toHaveAbilityApplied: has() toBeFalsy()",
    input: "expect(p.waveData.abilitiesApplied.has(AbilityId.INTIMIDATE)).toBeFalsy();",
    expected: "expect(p).not.toHaveAbilityApplied(AbilityId.INTIMIDATE);",
  },
  {
    name: "toHaveAbilityApplied: not.toContain",
    input: "expect(p.waveData.abilitiesApplied).not.toContain(AbilityId.INTIMIDATE);",
    expected: "expect(p).not.toHaveAbilityApplied(AbilityId.INTIMIDATE);",
  },
  {
    name: "toHaveAbilityApplied: has() not.toBe(true)",
    input: "expect(p.waveData.abilitiesApplied.has(AbilityId.INTIMIDATE)).not.toBe(true);",
    expected: "expect(p).not.toHaveAbilityApplied(AbilityId.INTIMIDATE);",
  },
  {
    name: "toHaveAbilityApplied: has() not.toBe(false)",
    input: "expect(p.waveData.abilitiesApplied.has(AbilityId.INTIMIDATE)).not.toBe(false);",
    expected: "expect(p).toHaveAbilityApplied(AbilityId.INTIMIDATE);",
  },
  // #endregion toHaveAbilityApplied

  // #region toHaveStatusEffect
  {
    name: "toHaveStatusEffect: status.effect",
    input: "expect(p.status.effect).toBe(StatusEffect.BURN);",
    expected: "expect(p).toHaveStatusEffect(StatusEffect.BURN);",
  },
  {
    name: "toHaveStatusEffect: status?.effect",
    input: "expect(p.status?.effect).toBe(StatusEffect.BURN);",
    expected: "expect(p).toHaveStatusEffect(StatusEffect.BURN);",
  },
  {
    name: "toHaveStatusEffect: status!.effect",
    input: "expect(p.status!.effect).toBe(StatusEffect.BURN);",
    expected: "expect(p).toHaveStatusEffect(StatusEffect.BURN);",
  },
  {
    name: "toHaveStatusEffect: status toBeUndefined()",
    input: "expect(p.status).toBeUndefined();",
    expected: "expect(p).toHaveStatusEffect(StatusEffect.NONE);",
  },
  {
    name: "toHaveStatusEffect: status toBe(null)",
    input: "expect(p.status).toBe(null);",
    expected: "expect(p).toHaveStatusEffect(StatusEffect.NONE);",
  },
  {
    name: "toHaveStatusEffect: status?.effect toBe(undefined)",
    input: "expect(p.status?.effect).toBe(undefined);",
    expected: "expect(p).toHaveStatusEffect(StatusEffect.NONE);",
  },
  {
    name: "toHaveStatusEffect: status toBeDefined()",
    input: "expect(p.status).toBeDefined();",
    expected: "expect(p).not.toHaveStatusEffect(StatusEffect.NONE);",
  },
  {
    name: "toHaveStatusEffect: status?.effect toBeTruthy()",
    input: "expect(p.status?.effect).toBeTruthy();",
    expected: "expect(p).not.toHaveStatusEffect(StatusEffect.NONE);",
  },
  {
    name: "toHaveStatusEffect: toxicTurnCount",
    input: "expect(p.status?.toxicTurnCount).toBe(3);",
    expected: "expect(p).toHaveStatusEffect({ effect: StatusEffect.TOXIC, toxicTurnCount: 3 });",
  },
  {
    name: "toHaveStatusEffect: sleepTurnsRemaining",
    input: "expect(p.status!.sleepTurnsRemaining).toBe(2);",
    expected: "expect(p).toHaveStatusEffect({ effect: StatusEffect.SLEEP, sleepTurnsRemaining: 2 });",
  },
  {
    name: "toHaveStatusEffect: freezeTurnsRemaining",
    input: "expect(p.status.freezeTurnsRemaining).toBe(1);",
    expected: "expect(p).toHaveStatusEffect({ effect: StatusEffect.FREEZE, freezeTurnsRemaining: 1 });",
  },
  {
    name: "toHaveStatusEffect: status?.effect not.toBe(BURN)",
    input: "expect(p.status?.effect).not.toBe(StatusEffect.BURN);",
    expected: "expect(p).not.toHaveStatusEffect(StatusEffect.BURN);",
  },
  {
    name: "toHaveStatusEffect: status not.toBeUndefined() precedes toBeDefined",
    input: "expect(p.status).not.toBeUndefined();",
    expected: "expect(p).not.toHaveStatusEffect(StatusEffect.NONE);",
  },
  {
    name: "toHaveStatusEffect: status not.toBeTruthy()",
    input: "expect(p.status).not.toBeTruthy();",
    expected: "expect(p).toHaveStatusEffect(StatusEffect.NONE);",
  },
  // #endregion toHaveStatusEffect

  // #region toHaveWeather
  {
    name: "toHaveWeather: weather?.weatherType",
    input: "expect(game.scene.arena.weather?.weatherType).toBe(WeatherType.SUNNY);",
    expected: "expect(game).toHaveWeather(WeatherType.SUNNY);",
  },
  {
    name: "toHaveWeather: weather toBe(null)",
    input: "expect(game.scene.arena.weather).toBe(null);",
    expected: "expect(game).toHaveWeather(WeatherType.NONE);",
  },
  {
    name: "toHaveWeather: weather toBeDefined()",
    input: "expect(game.scene.arena.weather).toBeDefined();",
    expected: "expect(game).not.toHaveWeather(WeatherType.NONE);",
  },
  {
    name: "toHaveWeather: weather!.weatherType not.toBe(RAIN)",
    input: "expect(game.scene.arena.weather!.weatherType).not.toBe(WeatherType.RAIN);",
    expected: "expect(game).not.toHaveWeather(WeatherType.RAIN);",
  },
  {
    name: "toHaveWeather: weather not.toBeUndefined()",
    input: "expect(game.scene.arena.weather).not.toBeUndefined();",
    expected: "expect(game).not.toHaveWeather(WeatherType.NONE);",
  },
  {
    name: "toHaveWeather: weather not.toBeTruthy()",
    input: "expect(game.scene.arena.weather).not.toBeTruthy();",
    expected: "expect(game).toHaveWeather(WeatherType.NONE);",
  },
  // #endregion toHaveWeather

  // #region toHaveTerrain
  {
    name: "toHaveTerrain: terrain?.terrainType",
    input: "expect(game.scene.arena.terrain?.terrainType).toBe(TerrainType.GRASSY);",
    expected: "expect(game).toHaveTerrain(TerrainType.GRASSY);",
  },
  {
    name: "toHaveTerrain: terrain toBeUndefined()",
    input: "expect(game.scene.arena.terrain).toBeUndefined();",
    expected: "expect(game).toHaveTerrain(TerrainType.NONE);",
  },
  {
    name: "toHaveTerrain: terrain toBeTruthy()",
    input: "expect(game.scene.arena.terrain).toBeTruthy();",
    expected: "expect(game).not.toHaveTerrain(TerrainType.NONE);",
  },
  {
    name: "toHaveTerrain: terrain!.terrainType not.toBe(MISTY)",
    input: "expect(game.scene.arena.terrain!.terrainType).not.toBe(TerrainType.MISTY);",
    expected: "expect(game).not.toHaveTerrain(TerrainType.MISTY);",
  },
  {
    name: "toHaveTerrain: terrain not.toBeUndefined()",
    input: "expect(game.scene.arena.terrain).not.toBeUndefined();",
    expected: "expect(game).not.toHaveTerrain(TerrainType.NONE);",
  },
  {
    name: "toHaveTerrain: terrain not.toBeDefined()",
    input: "expect(game.scene.arena.terrain).not.toBeDefined();",
    expected: "expect(game).toHaveTerrain(TerrainType.NONE);",
  },
  // #endregion toHaveTerrain

  // #region toHaveArenaTag (must precede toHaveBattlerTag)
  {
    name: "toHaveArenaTag: getTag toBeDefined()",
    input: "expect(game.scene.arena.getTag(ArenaTagType.MIST)).toBeDefined();",
    expected: "expect(game).toHaveArenaTag(ArenaTagType.MIST);",
  },
  {
    name: "toHaveArenaTag: getTagOnSide toBeUndefined()",
    input: "expect(game.scene.arena.getTagOnSide(ArenaTagType.SPIKES, ArenaTagSide.ENEMY)).toBeUndefined();",
    expected: "expect(game).not.toHaveArenaTag(ArenaTagType.SPIKES, ArenaTagSide.ENEMY);",
  },
  {
    name: "toHaveArenaTag: getTag not.toBeUndefined()",
    input: "expect(game.scene.arena.getTag(ArenaTagType.MIST)).not.toBeUndefined();",
    expected: "expect(game).toHaveArenaTag(ArenaTagType.MIST);",
  },
  {
    name: "toHaveArenaTag: getTag not.toBeDefined()",
    input: "expect(game.scene.arena.getTag(ArenaTagType.MIST)).not.toBeDefined();",
    expected: "expect(game).not.toHaveArenaTag(ArenaTagType.MIST);",
  },
  // #endregion toHaveArenaTag

  // #region toHaveBattlerTag
  {
    name: "toHaveBattlerTag: getTag toBeTruthy()",
    input: "expect(p.getTag(BattlerTagType.CONFUSED)).toBeTruthy();",
    expected: "expect(p).toHaveBattlerTag(BattlerTagType.CONFUSED);",
  },
  {
    name: "toHaveBattlerTag: getTag toBeUndefined()",
    input: "expect(p.getTag(BattlerTagType.CONFUSED)).toBeUndefined();",
    expected: "expect(p).not.toHaveBattlerTag(BattlerTagType.CONFUSED);",
  },
  {
    name: "toHaveBattlerTag: getTag not.toBeUndefined()",
    input: "expect(p.getTag(BattlerTagType.CONFUSED)).not.toBeUndefined();",
    expected: "expect(p).toHaveBattlerTag(BattlerTagType.CONFUSED);",
  },
  {
    name: "toHaveBattlerTag: getTag not.toBeDefined()",
    input: "expect(p.getTag(BattlerTagType.CONFUSED)).not.toBeDefined();",
    expected: "expect(p).not.toHaveBattlerTag(BattlerTagType.CONFUSED);",
  },
  // #endregion toHaveBattlerTag

  // #region toHaveTypes
  {
    name: "toHaveTypes: isOfType toBe(true)",
    input: "expect(p.isOfType(PokemonType.FIRE)).toBe(true);",
    expected: 'expect(p).toHaveTypes(PokemonType.FIRE, { mode: "superset" });',
  },
  {
    name: "toHaveTypes: isOfType toBeTruthy()",
    input: "expect(p.isOfType(PokemonType.FIRE)).toBeTruthy();",
    expected: 'expect(p).toHaveTypes(PokemonType.FIRE, { mode: "superset" });',
  },
  {
    name: "toHaveTypes: getTypes toContain",
    input: "expect(p.getTypes()).toContain(PokemonType.FIRE);",
    expected: 'expect(p).toHaveTypes(PokemonType.FIRE, { mode: "superset" });',
  },
  {
    name: "toHaveTypes: isOfType toBe(false)",
    input: "expect(p.isOfType(PokemonType.FIRE)).toBe(false);",
    expected: 'expect(p).not.toHaveTypes(PokemonType.FIRE, { mode: "superset" });',
  },
  {
    name: "toHaveTypes: getTypes toEqual",
    input: "expect(p.getTypes()).toEqual([PokemonType.FIRE]);",
    expected: 'expect(p).toHaveTypes([PokemonType.FIRE], { mode: "ordered" });',
  },
  {
    name: "toHaveTypes: isOfType not.toBe(false)",
    input: "expect(p.isOfType(PokemonType.FIRE)).not.toBe(false);",
    expected: 'expect(p).toHaveTypes(PokemonType.FIRE, { mode: "superset" });',
  },
  {
    name: "toHaveTypes: isOfType not.toBe(true)",
    input: "expect(p.isOfType(PokemonType.FIRE)).not.toBe(true);",
    expected: 'expect(p).not.toHaveTypes(PokemonType.FIRE, { mode: "superset" });',
  },
  {
    name: "toHaveTypes: getTypes not.toContain",
    input: "expect(p.getTypes()).not.toContain(PokemonType.FIRE);",
    expected: 'expect(p).not.toHaveTypes(PokemonType.FIRE, { mode: "superset" });',
  },
  {
    name: "toHaveTypes: getTypes not.toEqual",
    input: "expect(p.getTypes()).not.toEqual([PokemonType.FIRE]);",
    expected: 'expect(p).not.toHaveTypes([PokemonType.FIRE], { mode: "ordered" });',
  },
  // #endregion toHaveTypes

  // #region toHaveUsedMove
  {
    name: "toHaveUsedMove: [0] toMatchObject",
    input: "expect(p.getLastXMoves()[0]).toMatchObject({ move: MoveId.TACKLE, result: MoveResult.SUCCESS });",
    expected: "expect(p).toHaveUsedMove({ move: MoveId.TACKLE, result: MoveResult.SUCCESS });",
  },
  {
    name: "toHaveUsedMove: [0] toEqual(objectContaining)",
    input:
      "expect(p.getLastXMoves(1)[0]).toEqual(expect.objectContaining({ move: MoveId.SPLASH, result: MoveResult.SUCCESS }));",
    expected: "expect(p).toHaveUsedMove({ move: MoveId.SPLASH, result: MoveResult.SUCCESS });",
  },
  {
    name: "toHaveUsedMove: [i] toMatchObject",
    input: "expect(p.getLastXMoves(-1)[2]).toMatchObject({ move: MoveId.TACKLE, result: MoveResult.FAIL });",
    expected: "expect(p).toHaveUsedMove({ move: MoveId.TACKLE, result: MoveResult.FAIL }, 2);",
  },
  {
    name: "toHaveUsedMove: [i] toEqual(objectContaining)",
    input:
      "expect(p.getLastXMoves(-1)[1]).toEqual(expect.objectContaining({ move: MoveId.TACKLE, result: MoveResult.FAIL }));",
    expected: "expect(p).toHaveUsedMove({ move: MoveId.TACKLE, result: MoveResult.FAIL }, 1);",
  },
  {
    name: "toHaveUsedMove: [0].move",
    input: "expect(p.getLastXMoves()[0].move).toBe(MoveId.TACKLE);",
    expected: "expect(p).toHaveUsedMove(MoveId.TACKLE);",
  },
  {
    name: "toHaveUsedMove: [0]?.move",
    input: "expect(p.getLastXMoves()[0]?.move).toBe(MoveId.STRUGGLE);",
    expected: "expect(p).toHaveUsedMove(MoveId.STRUGGLE);",
  },
  {
    name: "toHaveUsedMove: [0]!.move",
    input: "expect(p.getLastXMoves(1)[0]!.move).toBe(MoveId.TACKLE);",
    expected: "expect(p).toHaveUsedMove(MoveId.TACKLE);",
  },
  {
    name: "toHaveUsedMove: [i].move",
    input: "expect(p.getLastXMoves(-1)[1].move).toBe(MoveId.TACKLE);",
    expected: "expect(p).toHaveUsedMove(MoveId.TACKLE, 1);",
  },
  {
    name: "toHaveUsedMove: [i]?.move",
    input: "expect(p.getLastXMoves(-1)[1]?.move).toBe(MoveId.TACKLE);",
    expected: "expect(p).toHaveUsedMove(MoveId.TACKLE, 1);",
  },
  {
    name: "toHaveUsedMove: [0] not.toMatchObject",
    input: "expect(p.getLastXMoves()[0]).not.toMatchObject({ move: MoveId.TACKLE, result: MoveResult.FAIL });",
    expected: "expect(p).not.toHaveUsedMove({ move: MoveId.TACKLE, result: MoveResult.FAIL });",
  },
  {
    name: "toHaveUsedMove: [i] not.toEqual(objectContaining)",
    input:
      "expect(p.getLastXMoves(-1)[1]).not.toEqual(expect.objectContaining({ move: MoveId.TACKLE, result: MoveResult.FAIL }));",
    expected: "expect(p).not.toHaveUsedMove({ move: MoveId.TACKLE, result: MoveResult.FAIL }, 1);",
  },
  {
    name: "toHaveUsedMove: [0]?.move not.toBe",
    input: "expect(p.getLastXMoves()[0]?.move).not.toBe(MoveId.TACKLE);",
    expected: "expect(p).not.toHaveUsedMove(MoveId.TACKLE);",
  },
  {
    name: "toHaveUsedMove: [i].move not.toBe",
    input: "expect(p.getLastXMoves(-1)[1].move).not.toBe(MoveId.TACKLE);",
    expected: "expect(p).not.toHaveUsedMove(MoveId.TACKLE, 1);",
  },
  // #endregion toHaveUsedMove

  // #region toBeUndefined / toBeDefined
  {
    name: "toBeUndefined: toBe(undefined)",
    input: "expect(foo).toBe(undefined);",
    expected: "expect(foo).toBeUndefined();",
  },
  {
    name: "toBeUndefined: getLastXMoves()[0]?.move toBe(undefined) falls through",
    input: "expect(p.getLastXMoves()[0]?.move).toBe(undefined);",
    expected: "expect(p.getLastXMoves()[0]?.move).toBeUndefined();",
  },
  {
    name: "toBeDefined: not.toBeUndefined()",
    input: "expect(foo).not.toBeUndefined();",
    expected: "expect(foo).toBeDefined();",
  },
  {
    name: "toBeDefined: not.toBe(undefined)",
    input: "expect(foo).not.toBe(undefined);",
    expected: "expect(foo).toBeDefined();",
  },
  // #endregion toBeUndefined / toBeDefined
];

const DIAGNOSTIC_ONLY_CASES: readonly DiagnosticOnlyCase[] = [
  // #region toHaveUsedPP
  {
    name: "toHaveUsedPP: .ppUsed",
    input: "expect(move.ppUsed).toBe(1);",
    severity: "error",
    messageIncludes: "toHaveUsedPP",
  },
  {
    name: "toHaveUsedPP: ?.ppUsed",
    input: "expect(p.moveset[0]?.ppUsed).toBe(2);",
    severity: "error",
    messageIncludes: "toHaveUsedPP",
  },
  {
    name: "toHaveUsedPP: !.ppUsed",
    input: "expect(p.moveset[0]!.ppUsed).toBe(2);",
    severity: "error",
    messageIncludes: "toHaveUsedPP",
  },
  {
    name: "toHaveUsedPP: negated .ppUsed",
    input: "expect(move.ppUsed).not.toBe(0);",
    severity: "error",
    messageIncludes: "toHaveUsedPP",
  },
  // #endregion toHaveUsedPP

  // #region toHaveUsedMove non-move properties (warn-only because object form requires `move`)
  {
    name: "toHaveUsedMove warn: [0].result",
    input: "expect(p.getLastXMoves()[0].result).toBe(MoveResult.FAIL);",
    severity: "warning",
    messageIncludes: "toHaveUsedMove",
  },
  {
    name: "toHaveUsedMove warn: [0]?.result",
    input: "expect(p.getLastXMoves(1)[0]?.result).toBe(MoveResult.SUCCESS);",
    severity: "warning",
    messageIncludes: "toHaveUsedMove",
  },
  {
    name: "toHaveUsedMove warn: [1]!.targets",
    input: "expect(p.getLastXMoves(-1)[1]!.targets).toEqual([BattlerIndex.ENEMY]);",
    severity: "warning",
    messageIncludes: "toHaveUsedMove",
  },
  {
    name: "toHaveUsedMove warn: [0].useMode",
    input: "expect(p.getLastXMoves()[0].useMode).toBe(MoveUseMode.NORMAL);",
    severity: "warning",
    messageIncludes: "toHaveUsedMove",
  },
  {
    name: "toHaveUsedMove warn: negated [0].result",
    input: "expect(p.getLastXMoves()[0].result).not.toBe(MoveResult.FAIL);",
    severity: "warning",
    messageIncludes: "toHaveUsedMove",
  },
  {
    name: "toHaveUsedMove warn: exact object toEqual (not objectContaining)",
    input: "expect(p.getLastXMoves(1)[0]).toEqual({ move: MoveId.TACKLE, targets: [], useMode: 0 });",
    severity: "warning",
    messageIncludes: "toHaveUsedMove",
  },
  // #endregion toHaveUsedMove non-move properties

  // #region toHaveStatusEffect turn-counter nullish checks
  {
    name: "toHaveStatusEffect error: sleepTurnsRemaining toBe(undefined)",
    input: "expect(p.status?.sleepTurnsRemaining).toBe(undefined);",
    severity: "error",
    messageIncludes: "toHaveStatusEffect",
  },
  {
    name: "toHaveStatusEffect error: toxicTurnCount toBeUndefined()",
    input: "expect(p.status?.toxicTurnCount).toBeUndefined();",
    severity: "error",
    messageIncludes: "toHaveStatusEffect",
  },
  // #endregion toHaveStatusEffect turn-counter nullish checks

  // #region toHaveArenaTag / toHaveBattlerTag non-enum arguments (warn-only because matchers reject constructors)
  {
    name: "toHaveArenaTag warn: getTag with constructor",
    input: "expect(game.scene.arena.getTag(MistTag)).toBeDefined();",
    severity: "warning",
    messageIncludes: "toHaveArenaTag",
  },
  {
    name: "toHaveArenaTag warn: getTagOnSide with constructor",
    input: "expect(game.scene.arena.getTagOnSide(SpikesTag, ArenaTagSide.ENEMY)).toBeUndefined();",
    severity: "warning",
    messageIncludes: "toHaveArenaTag",
  },
  {
    name: "toHaveBattlerTag warn: getTag with constructor",
    input: "expect(p.getTag(StockpilingTag)).toBeDefined();",
    severity: "warning",
    messageIncludes: "toHaveBattlerTag",
  },
  {
    name: "toHaveBattlerTag warn: getTag with non-enum variable",
    input: "expect(p.getTag(tag)).toBeUndefined();",
    severity: "warning",
    messageIncludes: "toHaveBattlerTag",
  },
  // #endregion toHaveArenaTag / toHaveBattlerTag non-enum arguments
];

const VALID_CASES: readonly ValidCase[] = [
  { name: "already idiomatic custom matchers", input: "expect(p).toHaveFainted();" },
  {
    name: "arena alias getTag is not treated as battler tag",
    input: "expect(arena.getTag(ArenaTagType.MIST)).toBeDefined();",
  },
  {
    name: "scene.arena alias getTag is not treated as battler tag",
    input: "expect(scene.arena.getTag(ArenaTagType.MIST)).toBeUndefined();",
  },
  { name: "getLastXMoves length check", input: "expect(p.getLastXMoves(-1)).toHaveLength(2);" },
  { name: "getLastXMoves targets length check", input: "expect(p.getLastXMoves(-1)[1].targets).toHaveLength(3);" },
  { name: "getLastXMoves undefined entry check", input: "expect(p.getLastXMoves(-1)[1]).toBeUndefined();" },
  // TODO: Enable and add to the regex if/when custom matchers support asymmetric matchers
  {
    name: "status?.effect toBeOneOf",
    input: "expect(p.status?.effect).toBeOneOf([StatusEffect.POISON, StatusEffect.PARALYSIS]);",
  },
  { name: "sleepTurnsRemaining inequality", input: "expect(p.status!.sleepTurnsRemaining).toBeGreaterThan(1);" },
  { name: "hp inequality against constant", input: "expect(p.hp).toBeLessThan(50);" },
  // TODO: should we diagnose this? probably...
  { name: "weather turnsLeft", input: "expect(game.scene.arena.weather?.turnsLeft).toBe(9);" },
];

function runBiomeLintJson(filePath: string): BiomeDiagnostic[] {
  const result = spawnSync(
    process.execPath,
    [
      BIOME_BIN,
      "lint",
      "--only=plugin",
      "--reporter=json",
      "--max-diagnostics=500",
      `--config-path=${REPO_ROOT}`,
      filePath,
    ],
    { cwd: REPO_ROOT, encoding: "utf8" },
  );
  expect(result.error).toBeUndefined();
  expect([0, 1], `Biome lint failed (status=${result.status}): ${result.stderr}`).toContain(result.status);
  expect(result.stdout.trim(), `Biome lint produced no JSON output: ${result.stderr}`).not.toBe("");
  const report = JSON.parse(result.stdout) as BiomeJsonReport;
  return report.diagnostics;
}

function runBiomeAutofix(source: string): string {
  const result = spawnSync(
    process.execPath,
    [
      BIOME_BIN,
      "lint",
      "--only=plugin",
      `--config-path=${REPO_ROOT}`,
      "--stdin-file-path=test/fixture.test.ts",
      "--write",
      "--unsafe",
    ],
    { cwd: REPO_ROOT, input: source, encoding: "utf8" },
  );
  expect(result.error).toBeUndefined();
  expect([0, 1], `Biome autofix failed (status=${result.status}): ${result.stderr}`).toContain(result.status);
  expect(result.stdout.trim(), `Biome autofix produced empty output: ${result.stderr}`).not.toBe("");
  return result.stdout;
}

describe("Biome plugin: test-matchers.grit", () => {
  let tempRoot: string;
  let diagnosticsByLine: Map<number, BiomeDiagnostic[]>;
  let fixedLines: string[];

  const allInputs = [
    ...REWRITE_CASES.map(c => c.input),
    ...DIAGNOSTIC_ONLY_CASES.map(c => c.input),
    ...VALID_CASES.map(c => c.input),
  ];
  const rewriteOffset = 0;
  const diagOnlyOffset = REWRITE_CASES.length;
  const validOffset = diagOnlyOffset + DIAGNOSTIC_ONLY_CASES.length;

  beforeAll(() => {
    tempRoot = mkdtempSync(join(tmpdir(), "pokerogue-biome-plugin-"));
    const testDir = join(tempRoot, "test");
    mkdirSync(testDir);
    const fixtureFile = join(testDir, "cases.test.ts");
    const source = `${allInputs.join("\n")}\n`;
    writeFileSync(fixtureFile, source, "utf8");

    diagnosticsByLine = new Map();
    for (const diag of runBiomeLintJson(fixtureFile)) {
      const line = diag.location.start.line;
      const existing = diagnosticsByLine.get(line) ?? [];
      existing.push(diag);
      diagnosticsByLine.set(line, existing);
    }

    fixedLines = runBiomeAutofix(source).replaceAll("\r\n", "\n").split("\n");
  });

  afterAll(() => {
    if (tempRoot) {
      rmSync(tempRoot, { recursive: true, force: true });
    }
  });

  describe("autofixable matchers", () => {
    it.each(REWRITE_CASES.map((c, idx) => ({ ...c, idx: rewriteOffset + idx })))("$name", ({ idx, expected }) => {
      const diags = diagnosticsByLine.get(idx + 1) ?? [];
      expect(diags).toHaveLength(1);
      expect(diags[0].severity).toBe("error");
      expect(fixedLines[idx]).toBe(expected);
    });
  });

  describe("diagnostic-only matchers", () => {
    it.each(DIAGNOSTIC_ONLY_CASES.map((c, idx) => ({ ...c, idx: diagOnlyOffset + idx })))(
      "$name",
      ({ idx, input, severity, messageIncludes }) => {
        const diags = diagnosticsByLine.get(idx + 1) ?? [];
        expect(diags).toHaveLength(1);
        expect(diags[0].severity).toBe(severity);
        expect(diags[0].message).toContain(messageIncludes);
        expect(fixedLines[idx]).toBe(input);
      },
    );
  });

  describe("valid / non-matching assertions", () => {
    it.each(VALID_CASES.map((c, idx) => ({ ...c, idx: validOffset + idx })))("$name", ({ idx, input }) => {
      expect(diagnosticsByLine.get(idx + 1) ?? []).toEqual([]);
      expect(fixedLines[idx]).toBe(input);
    });
  });
});
