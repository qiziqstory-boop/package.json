import crypto from "node:crypto";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

const TOKEN = process.env.BOT_TOKEN;
const SITE = process.env.URL;
const SECRET = crypto.createHash("sha256").update(TOKEN || "").digest("hex");
const VOICES = {
  "uz-f": "uz-UZ-MadinaNeural", "uz-m": "uz-UZ-SardorNeural",
  "ru-f": "ru-RU-SvetlanaNeural", "ru-m": "ru-RU-DmitryNeural",
  "en-f": "en-US-JennyNeural", "en-m": "en-US-GuyNeural",
};

const tg = async (method, body) => {
  const form = body instanceof FormData;
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${method}`, {
    method: "POST",
    headers: form ? undefined : { "Content-Type": "application/json" },
    body: form ? body : JSON.stringify(body),
  });
  return r.json();
};

function getUser(initData) {
  if (!TOKEN || !initData) return null;
  const p = new URLSearchParams(initData);
  const hash = p.get("hash");
  p.delete("hash");
  const str = [...p].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const key = crypto.createHmac("sha256", "WebAppData").update(TOKEN).digest();
  if (crypto.createHmac("sha256", key).update(str).digest("hex") !== hash) return null;
  if (Date.now() / 1000 - Number(p.get("auth_date")) > 86400) return null;
  return JSON.parse(p.get("user") || "null");
}

async function speak(text, voice) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  const safe = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const { audioStream } = await tts.toStream(safe);
  const chunks = [];
  for await (const c of audioStream) chunks.push(c);
  return Buffer.concat(chunks);
}

export default async (req) => {
  const path = new URL(req.url).pathname;
  if (path !== "/api/tts" && !TOKEN) return new Response("BOT_TOKEN yo'q", { status: 500 });

  if (path === "/api/setup") {
    const hook = await tg("setWebhook", { url: `${SITE}/api/bot`, secret_token: SECRET });
    await tg("setChatMenuButton", { menu_button: { type: "web_app", text: "Ovoz", web_app: { url: SITE } } });
    return Response.json(hook);
  }

  if (path === "/api/bot") {
    if (req.headers.get("x-telegram-bot-api-secret-token") !== SECRET)
      return new Response("", { status: 403 });
    const { message } = await req.json();
    if (message?.text?.startsWith("/start")) {
      await tg("sendMessage", {
        chat_id: message.chat.id,
        text: "Matnni ovozga aylantiraman.\nОзвучу ваш текст.\nI turn text into speech.",
        reply_markup: { inline_keyboard: [[{ text: "🎙 Ochish / Открыть / Open", web_app: { url: SITE } }]] },
      });
    }
    return new Response("ok");
  }

  try {
    const { text, voice, initData } = await req.json();
    const user = getUser(initData);
    const clean = String(text || "").trim();
    if (!clean || clean.length > 1000 || !VOICES[voice])
      return new Response("bad request", { status: 400 });
    const audio = await speak(clean, VOICES[voice]);
    if (!audio.length) throw new Error("empty audio");
    let sent = false;
    if (user) {
      try {
        const form = new FormData();
        form.append("chat_id", String(user.id));
        form.append("title", clean.slice(0, 40));
        form.append("audio", new Blob([audio], { type: "audio/mpeg" }), "ovoz.mp3");
        sent = (await tg("sendAudio", form)).ok === true;
      } catch (e) {
        console.error(e);
      }
    }
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "X-Sent-To-Chat": sent ? "1" : "0" } });
  } catch (e) {
    console.error(e);
    return new Response("tts failed", { status: 502 });
  }
};

export const config = { path: ["/api/tts", "/api/bot", "/api/setup"] };
