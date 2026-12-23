import type { BrowserContext } from "playwright";

const ACCOUNT_URL = "https://myaccount.google.com/";
const ACCOUNT_HOST = "myaccount.google.com";
const CHECK_TIMEOUT_MS = 10_000;

export type SessionState = "signed_in" | "signed_out" | "unknown";

export const LOGIN_EXPIRED_HINT =
  "Raven's Google login has expired, so it tried to join as a guest. Run `pnpm auth` in bot/ to sign in again.";

export async function checkGoogleSession(context: BrowserContext): Promise<SessionState> {
  try {
    const response = await context.request.get(ACCOUNT_URL, { timeout: CHECK_TIMEOUT_MS });
    if (!response.ok()) return "unknown";
    return new URL(response.url()).hostname === ACCOUNT_HOST ? "signed_in" : "signed_out";
  } catch {
    return "unknown";
  }
}
