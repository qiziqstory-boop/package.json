import { TOKEN, SITE, connectBot } from "../lib/telegram.mjs";

export default {
  async deploySucceeded(event) {
    if (event.deploy?.context !== "production") return;
    if (!TOKEN || !SITE) {
      console.log("Telegram bot not connected: BOT_TOKEN or URL missing");
      return;
    }
    const { webhook, menu } = await connectBot();
    console.log("Telegram setWebhook:", webhook.ok, webhook.description || "");
    console.log("Telegram setChatMenuButton:", menu.ok, menu.description || "");
  },
};
