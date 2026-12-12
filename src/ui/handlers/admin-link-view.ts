import { pokerogueApi } from "#api/api";
import { globalScene } from "#app/global-scene";
import { UiMode } from "#enums/ui-mode";
import type { AdminUiHandlerService, AdminUiHandlerServiceMode, PokerogueAdminApiParams } from "#types/api";
import { BaseAdminView } from "./base-admin-view";
import type { InputFieldConfig } from "./form-modal-ui-handler";

export class AdminLinkView extends BaseAdminView {
  override getModalTitle(): string {
    return "Admin Link View";
  }

  override getWidth(): number {
    return 180;
  }

  override getMargin(): [number, number, number, number] {
    return [0, 0, 0, 0];
  }

  override getButtonLabels(): string[] {
    return ["Link Account", "Cancel"];
  }

  override getInputFieldConfigs(): InputFieldConfig[] {
    return [{ label: "Username" }, { label: "Discord ID" }, { label: "Google ID" }];
  }

  public show(args: any[]): boolean {
    const { ui } = globalScene;
    const config = args[0];
    if (!super.show(args)) {
      return false;
    }
    const originalSubmitAction = this.submitAction;
    this.submitAction = () => {
      this.submitAction = originalSubmitAction;
      const validFields = this.areFieldsValid();
      if (validFields.error) {
        ui.setMode(UiMode.LOADING, { buttonActions: [] });
        this.showResult(UiMode.ADMIN_LINK_VIEW, config, validFields.errorMessage ?? "Invalid input.", true);
        ui.playError();
        return;
      }
      const linkConfig = {
        username: this.inputs[0].text,
        discordId: this.inputs[1].text,
        googleId: this.inputs[2].text,
      };
      ui.setMode(UiMode.LOADING, { buttonActions: [] });
      const linkRequests = [
        ...(linkConfig.discordId ? [{ service: "discord" as const, label: "Discord" }] : []),
        ...(linkConfig.googleId ? [{ service: "google" as const, label: "Google" }] : []),
      ];
      Promise.all(
        linkRequests.map(async ({ service, label }) => ({
          label,
          response: await this.adminLinkUnlink(linkConfig, service, "Link"),
        })),
      ).then(results => {
        const hasError = results.some(({ response }) => response.error);
        const message = results
          .map(({ label, response }) =>
            response.error
              ? `${label} Account linking failed: ${response.errorType ?? "Unknown error occurred."}`
              : `${label} Account linked successfully.`,
          )
          .join("\n");
        this.showResult(UiMode.ADMIN_LINK_VIEW, config, message, hasError);
        if (hasError) {
          ui.playError();
          return false;
        }
      });
    };

    return true;
  }

  private areFieldsValid(): { error: boolean; errorMessage?: string } {
    if (!this.inputs[0].text) {
      // username missing from link panel
      return {
        error: true,
        errorMessage: "Username is required.",
      };
    }
    if (!this.inputs[1].text && !this.inputs[2].text) {
      // discordId AND googleId missing from linking panel
      return {
        error: true,
        errorMessage: "Discord ID or Google ID is required.",
      };
    }
    return { error: false };
  }

  private async adminLinkUnlink(
    linkParams: PokerogueAdminApiParams[typeof service],
    service: AdminUiHandlerService,
    mode: AdminUiHandlerServiceMode,
  ) {
    try {
      const error = await pokerogueApi.admin.linkUnlinkRequest(mode, service, linkParams);
      if (error != null) {
        return { error: true, errorType: error };
      }
    } catch (err) {
      console.error(err);
      return { error: true, errorType: err };
    }
    return { linkParams, error: false };
  }
}
