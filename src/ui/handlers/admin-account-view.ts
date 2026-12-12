import { pokerogueApi } from "#api/api";
import { getAdminOptionsForUser } from "#app/admin";
import { globalScene } from "#app/global-scene";
import { bypassLogin } from "#constants/app-constants";
import { AdminMode } from "#enums/admin";
import { UiMode } from "#enums/ui-mode";
import { GameData } from "#system/game-data";
import type {
  AdminUiHandlerService,
  AdminUiHandlerServiceMode,
  PokerogueAdminApiParams,
  SearchAccountResponse,
} from "#types/api";
import type { ModalConfig } from "#types/ui-types";
import { BaseAdminView } from "./base-admin-view";
import type { InputFieldConfig } from "./form-modal-ui-handler";

interface UnlinkField {
  service: AdminUiHandlerService;
  index: number;
}

export class AdminAccountView extends BaseAdminView {
  private searchResult: SearchAccountResponse | null = null;
  private tempGameData: GameData | null = null;
  private unlinkButtons: Record<AdminUiHandlerService, Phaser.GameObjects.Image> = {} as Record<
    AdminUiHandlerService,
    Phaser.GameObjects.Image
  >;

  override getModalTitle(): string {
    return "Admin Account View";
  }

  override getWidth(): number {
    return 180;
  }

  override getMargin(): [number, number, number, number] {
    return [0, 0, 0, 0];
  }

  override getButtonLabels(): string[] {
    return ["Search", "Exit", "Stats", "Pokedex"];
  }

  override getInputFieldConfigs(): InputFieldConfig[] {
    return [
      { label: "Username" },
      {
        label: "Discord ID",
        isReadOnly: true,
      },
      {
        label: "Google ID",
        isReadOnly: true,
      },
      { label: "Last played", isReadOnly: true },
      { label: "Registered", isReadOnly: true },
    ];
  }

  public setup(): void {
    super.setup();

    const unlinkFields: UnlinkField[] = [
      { service: "discord", index: 1 },
      { service: "google", index: 2 },
    ];
    for (const { service, index } of unlinkFields) {
      const inputContainer = this.inputContainers[index];
      const nineSlice = inputContainer.list.find(
        (child): child is Phaser.GameObjects.NineSlice => child.type === "NineSlice",
      )!;
      const img = globalScene.add
        .image(
          inputContainer.x + nineSlice.width + 10,
          inputContainer.y + Math.floor(nineSlice.height / 2),
          "unlink_icon",
        )
        .setName(`adminBtn_${service}Id`)
        .setOrigin()
        .setInteractive()
        .setVisible(false)
        .on("pointerdown", async () => {
          const config = this.getButtonActions();
          const searchResult = this.searchResult;
          const tempGameData = this.tempGameData;
          const linkConfig = {
            username: this.inputs[0].text,
            discordId: this.inputs[1].text,
            googleId: this.inputs[2].text,
          };
          await globalScene.ui.setMode(UiMode.LOADING, { buttonActions: [] });
          const response = await this.adminLinkUnlink(linkConfig, service, "Unlink");
          if (!response.error && searchResult) {
            searchResult[`${service}Id`] = "";
          }
          this.searchResult = searchResult;
          this.tempGameData = tempGameData;
          await this.showResult(
            UiMode.ADMIN_ACCOUNT_VIEW,
            config,
            `${response.error ? "Failed to unlink" : "Successfully unlinked"} ${service}`,
            response.error,
          );
        });
      this.addInteractionHoverEffect(img);
      this.modalContainer.add(img);
      this.unlinkButtons[service] = img;
    }

    this.inputs[0].on("textchange", () => {
      this.searchResult = null;
      this.tempGameData = null;
      this.resetFields();
    });
  }

  public show(args: any[]): boolean {
    const { ui } = globalScene;
    let config = args[0] as ModalConfig;
    if (!super.show(args)) {
      return false;
    }
    if (this.searchResult) {
      this.populateFields();
    }

    const originalSubmitAction = this.submitAction;
    this.submitAction = async () => {
      this.submitAction = originalSubmitAction;
      const username = this.inputs[0].text.trim();
      ui.setMode(UiMode.LOADING, { buttonActions: [] });
      const searchResult = await this.handleSearch(username);
      if (searchResult.error) {
        return this.showResult(UiMode.ADMIN_ACCOUNT_VIEW, config, searchResult.errorType, searchResult.error);
      }

      config = this.getButtonActions();
      await this.showResult(UiMode.ADMIN_ACCOUNT_VIEW, config, "", false);
    };

    return true;
  }

  private async handleSearch(username: string) {
    if (!username) {
      return { searchResult: null, error: true, errorType: "Username is required" };
    }

    this.tempGameData = null;
    this.searchResult = null;
    // Mocking response, solely for local testing
    if (bypassLogin) {
      const fakeResponse: SearchAccountResponse = {
        username,
        discordId: "",
        googleId: "",
        lastLoggedIn: "",
        registered: "",
      };
      this.tempGameData = globalScene.gameData;
      this.searchResult = fakeResponse;
      return { searchResult: fakeResponse, error: false };
    }

    try {
      const [adminInfo, errorType] = await pokerogueApi.admin.searchAccount({
        username,
      });
      if (errorType || !adminInfo) {
        // error - if adminInfo.status === this.httpUserNotFoundErrorCode that means the username can't be found in the db
        return { searchResult: null, error: true, errorType };
      }
      if (adminInfo.systemData) {
        const rawSystem = JSON.stringify(adminInfo.systemData);
        try {
          this.tempGameData = GameData.fromRawSystem(rawSystem);
        } catch {
          console.warn("Could not parse system data for admin panel, stats/pokedex will be unavailable!");
        }
      }
      this.searchResult = adminInfo;
      return { searchResult: adminInfo, error: false };
    } catch (err) {
      console.error(err);
      return { error: true, errorType: err };
    }
  }

  private populateFields(): void {
    if (!this.searchResult) {
      return;
    }
    const canViewIds = getAdminOptionsForUser().includes(AdminMode.ACCOUNT_MANAGE);

    this.inputs[0].text = this.searchResult.username || "";
    this.inputs[1].text = canViewIds ? this.searchResult.discordId || "" : "No Access";
    this.inputs[2].text = canViewIds ? this.searchResult.googleId || "" : "No Access";
    this.inputs[3].text = this.searchResult.lastLoggedIn || "";
    this.inputs[4].text = this.searchResult.registered || "";

    this.unlinkButtons.discord?.setVisible(canViewIds && !!this.searchResult.discordId);
    this.unlinkButtons.google?.setVisible(canViewIds && !!this.searchResult.googleId);
  }

  /**
   * Reset all input fields except the username field.
   */
  private resetFields(): void {
    this.inputs[1].text = "";
    this.inputs[2].text = "";
    this.inputs[3].text = "";
    this.inputs[4].text = "";
    this.unlinkButtons.discord?.setVisible(false);
    this.unlinkButtons.google?.setVisible(false);
  }

  public override clear(): void {
    super.clear();
    this.searchResult = null;
    this.tempGameData = null;
    this.unlinkButtons.discord?.setVisible(false);
    this.unlinkButtons.google?.setVisible(false);
  }

  private getButtonActions(): ModalConfig {
    const { ui } = globalScene;
    const ret: ModalConfig = { buttonActions: [] };

    if (this.searchResult) {
      ret.buttonActions = [
        () => {
          globalScene.ui.revertMode();
          globalScene.ui.revertMode();
        },
        () => {
          globalScene.ui.revertMode();
          globalScene.ui.revertMode();
        },
        () => {
          if (this.tempGameData == null) {
            globalScene.ui.playError();
            return;
          }
          this.hide();
          globalScene.ui.setOverlayMode(
            UiMode.GAME_STATS,
            this.searchResult!.username,
            this.tempGameData,
            this.unhide.bind(this),
          );
        },
        () => {
          if (this.tempGameData == null) {
            ui.playError();
            return;
          }
          this.hide();
          ui.setOverlayMode(UiMode.POKEDEX, this.tempGameData, this.unhide.bind(this));
        },
      ];
    } else {
      ret.buttonActions = [
        () => {
          ui.revertMode();
          ui.revertMode();
        },
        () => {
          ui.revertMode();
          ui.revertMode();
        },
      ];
    }
    return ret;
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
