import crypto from "node:crypto";

export const TOKEN = process.env.BOT_TOKEN;
// Telegram requires HTTPS for both the webhook and the mini app URL.
export const SITE = (process.env.URL || "").replace(/^http:\/\//, "https://");
export const SECRET = crypto.createHash("sha256").update(TOKEN || "").digest("hex");

export const tg = async (method, body) => {
  const form = body instanceof FormData;
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: form ? undefined : { "Content-Type": "application/json" },
    body: form ? body : JSON.stringify(body),
  });
  return r.json();
};

// Points the bot's webhook at this site and adds the mini app menu button.
export async function connectBot() {
  const webhook = await tg("setWebhook", {
    url: `${SITE}/api/bot`,
    secret_token: SECRET,
    allowed_updates: ["message"],
  });
  const menu = await tg("setChatMenuButton", {
    menu_button: { type: "web_app", text: "Ovoz", web_app: { url: SITE } },
  });
  return { webhook, menu };
}
