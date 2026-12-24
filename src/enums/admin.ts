export const AdminMode = Object.freeze({
  ACCOUNT_VIEW: 0,
  ACCOUNT_MANAGE: 1,
  DAILY_SEED: 2,
  INBOX: 3,
} as const);

export type AdminMode = (typeof AdminMode)[keyof typeof AdminMode];

//! Any changes to this enum must be reflected server side
export const AdminRole = Object.freeze({
  DEV: 0,
  BUG_REPORT_MANAGER: 1,
  HELPER: 2,
  BALANCE: 3,
  DIV_HEAD: 4,
} as const);

export type AdminRole = (typeof AdminRole)[keyof typeof AdminRole];
