import { appBase } from "./config.js";

/**
 * Bot long-polling: answers /start messages. When opened through an invite
 * link (https://t.me/<bot>?start=room_CODE) the bot replies with a web_app
 * button that opens the Mini App straight into that room.
 */

export function normalizeStartPayload(text) {
  if (typeof text !== "string") return { command: "", payload: "" };
  const parts = text.trim().split(/\s+/);
  const command = (parts[0] || "").toLowerCase().split("@")[0];
  return { command, payload: parts[1] || "" };
}

export function codeFromStartPayload(payload) {
  const match = /^room_([A-Za-z0-9]{4,6})$/.exec(payload || "");
  return match ? match[1].toUpperCase() : null;
}

export function inviteLinkFor(botUsername, appName, roomId) {
  if (!botUsername) return null;
  if (appName) return `https://t.me/${botUsername}/${appName}?startapp=${roomId}`;
  return `https://t.me/${botUsername}?start=room_${roomId}`;
}

export function startButtonUrl(cfg, code) {
  if (cfg.publicUrl) return `${cfg.publicUrl}/?room=${code}`;
  if (cfg.botUsername && cfg.appName) return `https://t.me/${cfg.botUsername}/${cfg.appName}?startapp=${code}`;
  return null;
}

export function buildStartReply(text, cfg) {
  const { command, payload } = normalizeStartPayload(text);
  if (command !== "/start") return null;
  const code = codeFromStartPayload(payload);
  if (!code) {
    return {
      text:
        "Salom! Dunker — do'stlar bilan Telegram ichida o'ynaladigan bunker o'yini.\n\n" +
        "Sizni o'yinga taklif qilishsa, havolani bosing — men sizga kirish tugmasini yuboraman.\n" +
        "O'zingiz xona ochish uchun pastdagi «Bunker» tugmasini bosing.",
    };
  }
  const url = startButtonUrl(cfg, code);
  const base = { text: `Sizni Dunker o'yiniga taklif qilishdi!\nXona kodi: ${code}` };
  if (!url) {
    return { text: `${base.text}\n\n«Bunker» tugmasini bosib, kodni kiriting.` };
  }
  return {
    text: `${base.text}\n\nQo'shilish uchun tugmani bosing:`,
    reply_markup: { inline_keyboard: [[{ text: "O'yinga kirish", web_app: { url } }]] },
  };
}

export async function handleBotUpdates(updates, cfg, send) {
  let handled = 0;
  for (const update of updates || []) {
    const msg = update?.message;
    if (!msg || !msg.chat || typeof msg.text !== "string") continue;
    const reply = buildStartReply(msg.text, cfg);
    if (!reply) continue;
    await send("sendMessage", {
      chat_id: msg.chat.id,
      text: reply.text,
      ...(reply.reply_markup ? { reply_markup: reply.reply_markup } : {}),
    }).catch(() => {});
    handled++;
  }
  return handled;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function startBotPolling(cfg) {
  if (!cfg.botToken) return;
  const token = cfg.botToken;
  const call = (method, body) =>
    fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => r.json());

  (async () => {
    try {
      const info = await fetch(`https://api.telegram.org/bot${token}/getWebhookInfo`).then((r) => r.json());
      if (info?.ok && info.result?.url) {
        console.log("bot: webhook o'rnatilgan — polling o'tkazib yuborildi");
        return;
      }
    } catch {
      // fall through to polling
    }
    console.log("bot polling started");
    let offset = 0;
    for (;;) {
      try {
        const res = await fetch(
          `https://api.telegram.org/bot${token}/getUpdates?timeout=25&offset=${offset}`,
          { signal: AbortSignal.timeout(35000) }
        ).then((r) => r.json());
        if (res?.ok) {
          for (const update of res.result || []) {
            offset = Math.max(offset, update.update_id + 1);
          }
          await handleBotUpdates(res.result, cfg, call);
        }
      } catch {
        await wait(3000);
      }
    }
  })();
}
