import type { TOptions } from "i18next";

export interface Localizable {
  localize(): void;
}

export type ItemLocaleOptions = Omit<TOptions, "context"> & { context?: never };

export interface ItemLocaleConfig {
  key?: string;
  options?: ItemLocaleOptions;
}

export interface SimpleTranslationEntries {
  [key: string]: string;
}

export interface MoveTranslationEntry {
  name: string;
  effect: string;
}

export interface MoveTranslationEntries {
  [key: string]: MoveTranslationEntry;
}

export interface AbilityTranslationEntry {
  name: string;
  description: string;
}

export interface AbilityTranslationEntries {
  [key: string]: AbilityTranslationEntry;
}

export interface ItemTranslationEntry {
  name?: string;
  description?: string;
  extra?: SimpleTranslationEntries;
}

export interface RewardTranslationEntries {
  Reward: { [key: string]: ItemTranslationEntry };
  Item: { [key: string]: ItemTranslationEntry };
  EvolutionItemId: SimpleTranslationEntries;
}

export interface PokemonInfoTranslationEntries {
  Stat: SimpleTranslationEntries;
  Type: SimpleTranslationEntries;
}

export interface StatusEffectTranslationEntries {
  [key: string]: StatusEffectTranslationEntry;
}

export interface StatusEffectTranslationEntry {
  name: string;
  obtain: string;
  obtainSource: string;
  activation: string;
  overlap: string;
  heal: string;
  description: string;
}

export interface AchievementTranslationEntry {
  name?: string;
  description?: string;
}

export interface AchievementTranslationEntries {
  [key: string]: AchievementTranslationEntry;
}

export interface DialogueTranslationEntry {
  [key: number]: string;
}

export interface DialogueTranslationCategory {
  [category: string]: DialogueTranslationEntry;
}

export interface DialogueTranslationEntries {
  [trainertype: string]: DialogueTranslationCategory;
}
