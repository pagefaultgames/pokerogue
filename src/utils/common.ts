import { pokerogueApi } from "#api/api";
import { bypassLogin, isDev } from "#constants/app-constants";
import { BiomeId } from "#enums/biome-id";
import { MoneyFormat } from "#enums/money-format";
import type { Variant } from "#sprites/variant";
import { SUPPORTED_LANGUAGE_ENTRIES, type SupportedLanguage } from "#system/supported-languages";
import { enumValueToKey } from "#utils/enums";
import { toCamelCase } from "#utils/strings";
import i18next from "i18next";
import Phaser from "phaser";

// Re-export the value holder classes for compatibility with existing imports looking over here
// TODO: Remove these re-exports and update associated imports
// biome-ignore lint/performance/noBarrelFile: stopgap to avoid massive merge conflicts
export { BooleanHolder, NumberHolder } from "#utils/value-holder";

export const MissingTextureKey = "__MISSING";

// TODO: Draft tests for these utility functions
// TODO: Break up this file

export function randomString(length: number, seeded = false) {
  const characters = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let result = "";

  for (let i = 0; i < length; i++) {
    const randomIndex = seeded ? randSeedInt(characters.length) : Math.floor(Math.random() * characters.length);
    result += characters[randomIndex];
  }

  return result;
}

export function shiftCharCodes(str: string, shiftCount: number) {
  if (!shiftCount) {
    shiftCount = 0;
  }

  let newStr = "";

  for (let i = 0; i < str.length; i++) {
    const charCode = str.charCodeAt(i);
    const newCharCode = charCode + shiftCount;
    newStr += String.fromCharCode(newCharCode);
  }

  return newStr;
}

export function randGauss(stdev: number, mean = 0): number {
  if (!stdev) {
    return 0;
  }
  const u = 1 - Math.random();
  const v = Math.random();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return z * stdev + mean;
}

export function randSeedGauss(stdev: number, mean = 0): number {
  if (!stdev) {
    return 0;
  }
  const u = 1 - randSeedFloat();
  const v = randSeedFloat();
  const z = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  return z * stdev + mean;
}

export function padInt(value: number, length: number, padWith?: string): string {
  if (!padWith) {
    padWith = "0";
  }
  let valueStr: string = value.toString();
  while (valueStr.length < length) {
    valueStr = `${padWith}${valueStr}`;
  }
  return valueStr;
}

/**
 * Returns a **completely unseeded** random integer between `min` and `min + range`.
 * @param range - The amount of possible numbers to pick
 * @param min - The minimum number to pick; default `0`
 * @returns A psuedo-random, unseeded integer within the interval [min, min+range].
 * @remarks
 * This should not be used for battles or other outwards-facing randomness;
 * battles are intended to be seeded and deterministic.
 */
export function randInt(range: number, min = 0): number {
  if (range <= 1) {
    return min;
  }
  return Math.floor(Math.random() * range) + min;
}

/**
 * Generate a random integer using the global seed, or the current battle's seed if called via `Battle.randSeedInt`
 * @param range - How large of a range of random numbers to choose from. If {@linkcode range} <= 1, returns {@linkcode min}
 * @param min - The minimum integer to pick, default `0`
 * @returns A random integer between {@linkcode min} and ({@linkcode min} + {@linkcode range} - 1) inclusive
 */
export function randSeedInt(range: number, min = 0): number {
  if (range <= 1) {
    return min;
  }
  return Phaser.Math.RND.integerInRange(min, range - 1 + min);
}

/**
 * Generates a random number using the global seed
 * @param min The minimum integer to generate
 * @param max The maximum integer to generate
 * @returns a random integer between {@linkcode min} and {@linkcode max} inclusive
 */
export function randSeedIntRange(min: number, max: number): number {
  return randSeedInt(max - min + 1, min);
}

/**
 * Returns a **completely unseeded** random integer
 * @param min The lowest number
 * @param max The highest number
 * @returns a random integer between {@linkcode min} and {@linkcode max} inclusive
 */
export function randIntRange(min: number, max: number): number {
  return randInt(max - min + 1, min);
}

/**
 * Generate and return a random real number between `0` and `1` using the global seed.
 * @returns A random floating-point number between `0` and `1`
 */
export function randSeedFloat(): number {
  return Phaser.Math.RND.frac();
}

export function randItem<T>(items: ArrayLike<T>): T {
  return items.length === 1 ? items[0] : items[randInt(items.length)];
}

export function randSeedItem<T>(items: ArrayLike<T>): T {
  return items.length === 1 ? items[0] : Phaser.Math.RND.pick(items);
}

/**
 * Shuffle an array using seeded RNG via the Fisher-Yates algorithm.
 * @param items - The array to shuffle; will be mutated
 * @returns A reference to the same `items` array, now shuffled in place.
 */
export function randSeedShuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Phaser.Math.RND.integerInRange(0, i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

const FPS = 60;
const MILLISECONDS_PER_FRAME = 1000 / FPS;

/**
 * Convert a frame count into a millisecond duration for Phaser.
 * @param frameCount - The desired number of frames
 * @returns The duration of `frameCount` in milliseconds, assuming constant frame rate.
 */
export function getFrameMs(frameCount: number): number {
  return Math.floor(MILLISECONDS_PER_FRAME * frameCount);
}

export function getCurrentTime(): number {
  const date = new Date();
  return ((date.getHours() * 60 + date.getMinutes()) / 1440 + 0.675) % 1;
}

const secondsInHour = 3600;

export function getPlayTimeString(totalSeconds: number): string {
  const days = `${Math.floor(totalSeconds / (secondsInHour * 24))}`;
  const hours = `${Math.floor((totalSeconds % (secondsInHour * 24)) / secondsInHour)}`;
  const minutes = `${Math.floor((totalSeconds % secondsInHour) / 60)}`;
  const seconds = `${Math.floor(totalSeconds % 60)}`;

  return `${days.padStart(2, "0")}:${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}:${seconds.padStart(2, "0")}`;
}

/**
 * Generates IVs from a given {@linkcode id} by extracting 5 bits at a time
 * starting from the least significant bit up to the 30th most significant bit.
 * @param id 32-bit number
 * @returns An array of six numbers corresponding to 5-bit chunks from {@linkcode id}
 */
export function getIvsFromId(id: number): [number, number, number, number, number, number] {
  return [
    (id & 0x3e000000) >>> 25,
    (id & 0x01f00000) >>> 20,
    (id & 0x000f8000) >>> 15,
    (id & 0x00007c00) >>> 10,
    (id & 0x000003e0) >>> 5,
    id & 0x0000001f,
  ];
}

export function formatLargeNumber(count: number, threshold: number): string {
  if (count < threshold) {
    return Number.isInteger(count)
      ? count.toString()
      : formatNumberForCurrentLanguage(count, { useGrouping: false, maximumFractionDigits: 20 });
  }
  const ret = count.toString();
  let suffix = "";
  switch (Math.ceil(ret.length / 3) - 1) {
    case 1:
      suffix = i18next.t("common:abrThousand");
      break;
    case 2:
      suffix = i18next.t("common:abrMillion");
      break;
    case 3:
      suffix = i18next.t("common:abrBillion");
      break;
    case 4:
      suffix = i18next.t("common:abrTrillion");
      break;
    case 5:
      suffix = i18next.t("common:abrQuadrillion");
      break;
    default:
      return "?";
  }
  const digits = ((ret.length + 2) % 3) + 1;
  let decimalNumber = ret.slice(digits, digits + 2);
  while (decimalNumber.endsWith("0")) {
    decimalNumber = decimalNumber.slice(0, -1);
  }
  const abbreviatedNumber = Number(`${ret.slice(0, digits)}${decimalNumber ? `.${decimalNumber}` : ""}`);
  return `${formatNumberForCurrentLanguage(abbreviatedNumber, {
    useGrouping: false,
    maximumFractionDigits: 2,
  })}${suffix}`;
}

// Abbreviations from 10^0 to 10^33
function getAbbreviationsLargeNumber(): string[] {
  return [
    "",
    i18next.t("common:abrThousand"),
    i18next.t("common:abrMillion"),
    i18next.t("common:abrBillion"),
    i18next.t("common:abrTrillion"),
    i18next.t("common:abrQuadrillion"),
    i18next.t("common:abrQuintillion"),
    i18next.t("common:abrSextillion"),
    i18next.t("common:abrSeptillion"),
    i18next.t("common:abrOctillion"),
    i18next.t("common:abrNonillion"),
    i18next.t("common:abrDecillion"),
  ];
}

export function formatFancyLargeNumber(number: number, rounded = 3): string {
  const abbreviations = getAbbreviationsLargeNumber();
  let exponent: number;

  if (number < 1000) {
    exponent = 0;
  } else {
    const maxExp = abbreviations.length - 1;

    exponent = Math.floor(Math.log(number) / Math.log(1000));
    exponent = Math.min(exponent, maxExp);

    number /= Math.pow(1000, exponent);
  }

  let formattedNumber: string;
  if (exponent === 0) {
    formattedNumber = formatNumberForCurrentLanguage(number, {
      useGrouping: false,
      maximumFractionDigits: 20,
    });
  } else if (number % 1 === 0) {
    formattedNumber = number.toString();
  } else {
    formattedNumber = formatNumberForCurrentLanguage(number, {
      useGrouping: false,
      minimumFractionDigits: rounded,
      maximumFractionDigits: rounded,
    });
  }
  return `${formattedNumber}${abbreviations[exponent]}`;
}

export function formatNumberForCurrentLanguage(value: number, options?: Intl.NumberFormatOptions): string {
  const language = i18next.resolvedLanguage ?? i18next.language ?? "en";
  return new Intl.NumberFormat(language, options)
    .formatToParts(value)
    .map(part => (part.type === "group" && /^\s+$/u.test(part.value) ? "\u202f" : part.value))
    .join("");
}

/**
 * Formats a starter cost (e.g. `0.5`, `3.5`) using the game language's decimal separator.
 * @param cost - The cost to format
 * @param trimLeadingZero - Whether to drop the integer part of costs below 1 (`0.5` becomes `.5`)
 */
export function formatStarterCost(cost: number, trimLeadingZero = false): string {
  const formatted = formatNumberForCurrentLanguage(cost, { maximumFractionDigits: 2 });
  return trimLeadingZero && cost > 0 && cost < 1 ? formatted.replace(/^0(?=\D)/, "") : formatted;
}

export function formatDateForCurrentLanguage(date: Date | number, options?: Intl.DateTimeFormatOptions): string {
  const language = i18next.resolvedLanguage ?? i18next.language ?? "en";
  const dateLocale = getDateLocaleForLanguage(language);
  const dateOptions: Intl.DateTimeFormatOptions | undefined =
    dateLocale === "en-GB" ? { ...options, day: "2-digit", month: "2-digit", year: "numeric" } : options;
  return new Date(date).toLocaleDateString(dateLocale, dateOptions);
}

export function toFullWidthAlphanumerics(value: unknown): string {
  return String(value).replace(/[A-Za-z0-9/()]/g, character => String.fromCharCode(character.charCodeAt(0) + 0xfee0));
}

/** Converts the text to full-width characters when the current language is Japanese or Chinese */
export function toFullWidthForCurrentLanguage(value: unknown): string {
  const language = (i18next.resolvedLanguage ?? i18next.language ?? "en").toLowerCase();
  return language.startsWith("ja") || language.startsWith("zh") ? toFullWidthAlphanumerics(value) : String(value);
}

export function formatDateTimeForCurrentLanguage(date: Date | number): string {
  const language = i18next.resolvedLanguage ?? i18next.language ?? "en";
  const dateLocale = getDateLocaleForLanguage(language);
  const dateValue = new Date(date);
  if (dateLocale === "en-GB") {
    const formattedDate = dateValue.toLocaleDateString(dateLocale, {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    return `${formattedDate}, ${dateValue.toLocaleTimeString(language)}`;
  }
  return dateValue.toLocaleString(dateLocale);
}

export function getDateLocaleForLanguage(
  language: string,
  systemLocale = Intl.DateTimeFormat().resolvedOptions().locale,
): string {
  if (!language.toLowerCase().startsWith("en")) {
    return language;
  }

  const systemDateParts = new Intl.DateTimeFormat(systemLocale, {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  }).formatToParts(new Date(2000, 10, 22));
  const monthIndex = systemDateParts.findIndex(part => part.type === "month");
  const dayIndex = systemDateParts.findIndex(part => part.type === "day");
  const yearIndex = systemDateParts.findIndex(part => part.type === "year");
  return monthIndex < dayIndex && dayIndex < yearIndex ? language : "en-GB";
}

export function formatMoney(format: MoneyFormat, amount: number): string {
  if (format === MoneyFormat.ABBREVIATED) {
    return amount < 1_000_000 ? formatNumberForCurrentLanguage(amount) : formatFancyLargeNumber(amount);
  }
  return formatNumberForCurrentLanguage(amount);
}

export function formatStat(stat: number, forHp = false): string {
  return formatLargeNumber(stat, forHp ? 100_000 : 1_000_000);
}

// TODO: Remove in favor of async functions
export function executeIf<T>(condition: boolean, promiseFunc: () => Promise<T>): Promise<T | undefined> {
  return condition ? promiseFunc() : Promise.resolve(undefined);
}

export const sessionIdKey = "pokerogue_sessionId";

/** Used to disable api calls when `isDev` is true and a server is not found */
export let isLocalServerConnected = !bypassLogin;

/**
 * When locally running the game, "pings" the local server
 * with a GET request to verify if a server is running,
 * sets isLocalServerConnected based on results
 */
export async function localPing(): Promise<void> {
  if (isDev) {
    const titleStats = await pokerogueApi.getGameTitleStats();
    isLocalServerConnected = !!titleStats;
    console.log("isLocalServerConnected:", isLocalServerConnected);
  }
}

export class FixedInt {
  public readonly value: number;

  constructor(value: number) {
    this.value = value;
  }

  [Symbol.toPrimitive](_hint: string): number {
    return this.value;
  }
}

export function fixedInt(value: number): number {
  return new FixedInt(value) as unknown as number;
}

/**
 * This function checks if all localized images used by the game have been added for the given language.
 * @param key - The language key (e.g. "ko").
 * @returns Whether the given language is supported and has localized sprites.
 */
export function hasAllLocalizedSprites(key: string): boolean {
  return !!SUPPORTED_LANGUAGE_ENTRIES[key as SupportedLanguage]?.hasAllLocalizedImages;
}

/**
 * Prints the type and name of all game objects in a container for debugging purposes
 * @param container container with game objects inside it
 */
export function printContainerList(container: Phaser.GameObjects.Container): void {
  console.log(
    container.list.map(go => {
      return { type: go.type, name: go.name };
    }),
  );
}

/**
 * Truncate a string to a specified maximum length and add an ellipsis if it exceeds that length.
 *
 * @param str - The string to be truncated.
 * @param maxLength - The maximum length of the truncated string, defaults to 10.
 * @returns The truncated string with an ellipsis if it was longer than maxLength.
 */
export function truncateString(str: string, maxLength = 10) {
  // Check if the string length exceeds the maximum length
  if (str.length > maxLength) {
    // Truncate the string and add an ellipsis
    return str.slice(0, maxLength - 3) + "..."; // Subtract 3 to accommodate the ellipsis
  }
  // Return the original string if it does not exceed the maximum length
  return str;
}

/**
 * This function is used in the context of a Pokémon battle game to calculate the actual integer damage value from a float result.
 * Many damage calculation formulas involve various parameters and result in float values.
 * The actual damage applied to a Pokémon's HP must be an integer.
 * This function helps in ensuring that by flooring the float value and enforcing a minimum damage value.
 *
 * @param value - The value to round
 * @returns The converted value as an integer.
 */
export function toDmgValue(value: number): number {
  return Math.max(Math.floor(value), 1);
}

/**
 * Helper method to localize a sprite key (e.g. for types)
 * @param baseKey the base key of the sprite (e.g. `type`)
 * @returns the localized sprite key
 */
export function getLocalizedSpriteKey(baseKey: string) {
  const lang = i18next.resolvedLanguage ?? "en";
  return `${baseKey}${lang !== "en" && hasAllLocalizedSprites(lang) ? `_${i18next.resolvedLanguage}` : ""}`;
}

/**
 * Check if a number is **inclusively** between two numbers.
 * @param num - the number to check
 * @param min - the minimum value (inclusive)
 * @param max - the maximum value (inclusive)
 * @returns Whether num is no less than min and no greater than max
 */
export function isBetween(num: number, min: number, max: number): boolean {
  return min <= num && num <= max;
}

/** Get the localized shiny descriptor for the provided variant
 * @param variant - The variant to get the shiny descriptor for
 * @returns The localized shiny descriptor
 */
export function getShinyDescriptor(variant: Variant): string {
  switch (variant) {
    case 2:
      return i18next.t("common:epicShiny");
    case 1:
      return i18next.t("common:rareShiny");
    case 0:
      return i18next.t("common:commonShiny");
  }
}

/**
 * If the input isn't already an array, turns it into one.
 * @returns An array with the same type as the type of the input
 */
export function coerceArray<T>(input: T): T extends any[] ? T : [T];
export function coerceArray<T>(input: T): T | [T] {
  return Array.isArray(input) ? input : [input];
}

export function getBiomeName(biome: BiomeId | -1) {
  if (biome === -1) {
    return i18next.t("biome:unknownLocation");
  }

  return i18next.t(`biome:${toCamelCase(enumValueToKey(BiomeId, biome))}`);
}

/**
 * @param ms The duration to sleep for, in milliseconds
 * @returns A promise that resolves after the specified duration
 */
export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}
