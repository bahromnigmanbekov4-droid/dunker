export function loadConfig(env = process.env) {
  const list = (value) =>
    String(value || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

  return {
    port: Number(env.PORT) || 4100,
    botToken: env.TELEGRAM_BOT_TOKEN || "",
    botUsername: (env.TELEGRAM_BOT_USERNAME || "").replace(/^@/, ""),
    appName: (env.TELEGRAM_APP_NAME || "").replace(/^\//, ""),
    publicUrl: String(env.PUBLIC_URL || "").replace(/\/+$/, ""),
    stunUrls: list(env.STUN_URLS).length
      ? list(env.STUN_URLS)
      : ["stun:stun.l.google.com:19302", "stun:global.stun.twilio.com:3478"],
    turn: env.TURN_URL
      ? {
          urls: env.TURN_URL,
          username: env.TURN_USERNAME || "",
          credential: env.TURN_CREDENTIAL || "",
        }
      : null,
  };
}

export function iceServers(cfg) {
  const servers = [{ urls: cfg.stunUrls }];
  if (cfg.turn) servers.push(cfg.turn);
  return servers;
}

export function appBase(cfg) {
  if (!cfg.botUsername) return null;
  return `https://t.me/${cfg.botUsername}${cfg.appName ? `/${cfg.appName}` : ""}`;
}
