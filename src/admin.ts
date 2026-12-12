import { AdminMode, AdminRole } from "#enums/admin";
import { UiMode } from "#enums/ui-mode";
import { loggedInUser } from "./account";

/**
 * Get the name of the admin mode.
 * @param adminMode - The admin mode.
 * @returns The Uppercase name of the admin mode.
 */
export function getAdminModeName(adminMode: AdminMode): string {
  switch (adminMode) {
    case AdminMode.ACCOUNT_VIEW:
      return "Account View";
    case AdminMode.ACCOUNT_MANAGE:
      return "Account Manage";
    case AdminMode.DAILY_SEED:
      return "Daily Seed (Coming Soon)";
    case AdminMode.INBOX:
      return "Inbox (Coming Soon)";
    default:
      adminMode satisfies never;
      return "";
  }
}

/**
 * Get the corresponding {@linkcode UiMode} for a given {@linkcode AdminMode}.
 * @param adminMode - The admin mode for which to obtain the corresponding UI mode
 * @returns The UiMode that corresponds to the given AdminMode.
 */
export function getAdminUiMode(adminMode: AdminMode): UiMode {
  switch (adminMode) {
    case AdminMode.ACCOUNT_VIEW:
      return UiMode.ADMIN_ACCOUNT_VIEW;
    case AdminMode.ACCOUNT_MANAGE:
      return UiMode.ADMIN_LINK_VIEW;
    case AdminMode.DAILY_SEED:
      return UiMode.ADMIN_DAILY_VIEW;
    case AdminMode.INBOX:
      return UiMode.ADMIN_INBOX_VIEW;
    default:
      adminMode satisfies never;
      throw new Error("Invalid admin mode");
  }
}

/**
 * Get an Array of available AdminMode options for the logged in user.
 * @returns An array of {@linkcode AdminMode} options that the logged in user has access to.
 * @privateRemarks
 * The real checks happen server side, so this function should only be used for UI purposes..
 */
export function getAdminOptionsForUser(): AdminMode[] {
  if (!loggedInUser?.adminRoles) {
    return [];
  }
  const ret: Set<AdminMode> = new Set();
  for (const role of loggedInUser.adminRoles) {
    switch (role) {
      case AdminRole.DEV:
        ret.add(AdminMode.ACCOUNT_MANAGE);
        ret.add(AdminMode.ACCOUNT_VIEW);
        ret.add(AdminMode.DAILY_SEED);
        ret.add(AdminMode.INBOX);
        break;
      case AdminRole.BUG_REPORT_MANAGER:
        ret.add(AdminMode.ACCOUNT_VIEW);
        break;
      case AdminRole.HELPER:
        ret.add(AdminMode.ACCOUNT_VIEW);
        ret.add(AdminMode.ACCOUNT_MANAGE);
        break;
      case AdminRole.BALANCE:
        ret.add(AdminMode.DAILY_SEED);
        break;
      case AdminRole.DIV_HEAD:
        ret.add(AdminMode.INBOX);
        ret.add(AdminMode.ACCOUNT_VIEW);
        ret.add(AdminMode.ACCOUNT_MANAGE);
        break;
      default:
        role satisfies never;
        break;
    }
  }
  return Array.from(ret);
}
