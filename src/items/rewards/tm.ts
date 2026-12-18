import { globalScene } from "#app/global-scene";
import { settings } from "#app/global-settings-manager";
import { getTmNumber, tmPoolTiers } from "#balance/tm-pool-tiers";
import { allMoves } from "#data/data-lists";
import { LearnMoveType } from "#enums/learn-move-type";
import type { MoveId } from "#enums/move-id";
import { PokemonType } from "#enums/pokemon-type";
import { RewardId } from "#enums/reward-id";
import { RarityTier } from "#enums/reward-tier";
import type { PlayerPokemon } from "#field/pokemon";
import { PokemonReward, type PokemonRewardParams, type Reward, RewardGenerator } from "#items/reward";
import { PartyUiHandler } from "#ui/party-ui-handler";
import i18next from "i18next";

export class TmReward extends PokemonReward<RewardId> {
  public readonly moveId: MoveId;

  constructor(id: RewardId, moveId: MoveId) {
    super(id);
    this.moveId = moveId;
  }

  get name(): string {
    return i18next.t("reward:tm.name", {
      moveId: getTmNumber(this.moveId),
      moveName: allMoves[this.moveId].name,
    });
  }

  get description(): string {
    return i18next.t(settings.display.enableMoveInfo ? "reward:tmWithInfo.description" : "reward:tm.description", {
      moveName: allMoves[this.moveId].name,
    });
  }

  get iconName(): string {
    return `tm_${PokemonType[allMoves[this.moveId].type].toLowerCase()}`;
  }

  protected override getIneligibilityMessage(pokemon: PlayerPokemon): string | null {
    return pokemon.isTmCompatible(this.moveId, true) ? null : PartyUiHandler.NoEffectMessage;
  }

  public override equals(other: Reward): boolean {
    return other instanceof TmReward && this.moveId === other.moveId;
  }

  /**
   * Apply this reward, queueing a `LearnMovePhase` for the target.
   * @param pokemon - The {@linkcode PlayerPokemon} that should learn the TM
   * @returns always `true`
   */
  apply({ pokemon }: PokemonRewardParams): boolean {
    globalScene.phaseManager.unshiftNew(
      "LearnMovePhase",
      globalScene.getPlayerParty().indexOf(pokemon),
      this.moveId,
      LearnMoveType.TM,
    );

    return true;
  }
}

export class TmRewardGenerator extends RewardGenerator<MoveId> {
  private readonly tier: RarityTier;
  constructor(tier: RarityTier) {
    super();
    this.tier = tier;
  }

  public override getAllAvailableItems(): MoveId[] {
    const party = globalScene.getPlayerParty();
    const partyMemberCompatibleTms = party.map(p => p.getCompatibleTms(true, true, true));
    return partyMemberCompatibleTms
      .flat()
      .filter(tm => tmPoolTiers[tm] === this.tier)
      .filter(tm => !allMoves[tm].isUnimplemented)
      .filter((tm, i, array) => array.indexOf(tm) === i);
  }

  override generateReward(moveId: MoveId): TmReward {
    return createTmReward(moveId);
  }
}

/**
 * Create a TM reward for a specific move, resolving the appropriate rarity tier.
 * @param moveId - The move to grant
 */
export function createTmReward(moveId: MoveId): TmReward {
  const tier = tmPoolTiers[moveId] ?? RarityTier.COMMON;
  let rewardId: RewardId = RewardId.TM_COMMON;
  if (tier === RarityTier.GREAT) {
    rewardId = RewardId.TM_GREAT;
  } else if (tier === RarityTier.ULTRA) {
    rewardId = RewardId.TM_ULTRA;
  }
  return new TmReward(rewardId, moveId);
}
