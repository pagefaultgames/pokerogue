import { applyAbAttrs } from "#abilities/apply-ab-attrs";
import { FieldPhase } from "#phases/field-phase";

/**
 * Triggers Cud Chew's "repeat berry use" effects
 */
// TODO: Do we need CudChewPhase or can this be placed elsewhere?
export class BerryPhase extends FieldPhase {
  public readonly phaseName = "BerryPhase";
  start() {
    super.start();

    this.executeForAll(pokemon => {
      applyAbAttrs("CudChewConsumeBerryAbAttr", { pokemon });
    });

    this.end();
  }
}
