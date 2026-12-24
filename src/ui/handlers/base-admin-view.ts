import { globalScene } from "#app/global-scene";
import { TextStyle } from "#enums/text-style";
import type { UiMode } from "#enums/ui-mode";
import type { FormModalConfig } from "#types/ui-types";
import { getTextColor } from "#ui/text";
import { FormModalUiHandler } from "./form-modal-ui-handler";

export abstract class BaseAdminView extends FormModalUiHandler {
  protected async showResult(mode: UiMode, config: FormModalConfig, message: string, isError: boolean): Promise<void> {
    const ui = globalScene.ui;
    await ui.setMode(mode, { ...config, errorMessage: message.trim() });

    const color = isError ? TextStyle.SUMMARY_PINK : TextStyle.SUMMARY_GREEN;
    this.errorMessage.setColor(getTextColor(color)).setShadowColor(getTextColor(color, true));
  }

  clear(): void {
    super.clear();
    for (const input of this.inputs) {
      input.text = "";
    }
  }
}
