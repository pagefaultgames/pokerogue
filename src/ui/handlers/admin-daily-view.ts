import { FormModalUiHandler, type InputFieldConfig } from "./form-modal-ui-handler";

export class AdminDailyView extends FormModalUiHandler {
  override getModalTitle(): string {
    return "Admin Daily View";
  }

  override getWidth(): number {
    return 180;
  }

  override getMargin(): [number, number, number, number] {
    return [0, 0, 0, 0];
  }

  override getButtonLabels(): string[] {
    return ["Close"];
  }

  override getInputFieldConfigs(): InputFieldConfig[] {
    return [{ label: "Coming Soon", isReadOnly: true }];
  }
}
