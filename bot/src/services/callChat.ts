import { Page } from "playwright";
import { MEET_SELECTORS } from "../config/constants";

const PANEL_TIMEOUT_MS = 5_000;
const DELIVERY_WAIT_MS = 1_500;
const MAX_CHARS = 3_500;

class CallChat {
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly page: Page) {}

  post(text: string): Promise<void> {
    const posted = this.queue.then(() => this.send(text.slice(0, MAX_CHARS)));
    this.queue = posted.catch(() => {});
    return posted;
  }

  private async send(text: string): Promise<void> {
    const box = this.page.locator(MEET_SELECTORS.CHAT_INPUT).first();
    if (!(await box.isVisible().catch(() => false))) {
      await this.toggle();
      await box.waitFor({ state: "visible", timeout: PANEL_TIMEOUT_MS });
    }
    try {
      await box.fill(text);
      await box.press("Enter");
      await this.page.waitForTimeout(DELIVERY_WAIT_MS);
      const resend = this.page.locator(MEET_SELECTORS.CHAT_RESEND).last();
      if (await resend.isVisible().catch(() => false)) {
        await resend.click();
        await this.page.waitForTimeout(DELIVERY_WAIT_MS);
        if (await resend.isVisible().catch(() => false)) {
          throw new Error("Meet did not deliver the chat message");
        }
      }
    } finally {
      await this.toggle();
    }
  }

  private async toggle(): Promise<void> {
    await this.page.locator(MEET_SELECTORS.CHAT_BUTTON).first().dispatchEvent("click");
  }
}

export default CallChat;
