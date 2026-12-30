import crypto from "node:crypto";

const DEFAULT_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

export function validateInitData(initData, botToken, maxAgeSeconds = DEFAULT_MAX_AGE_SECONDS) {
  if (!initData || typeof initData !== "string" || !botToken) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return null;
  params.delete("hash");

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const computed = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const hashBuffer = Buffer.from(hash, "hex");
  const computedBuffer = Buffer.from(computed, "hex");
  if (hashBuffer.length !== computedBuffer.length) return null;
  if (!crypto.timingSafeEqual(hashBuffer, computedBuffer)) return null;

  const authDate = Number(params.get("auth_date"));
  if (!Number.isFinite(authDate) || authDate <= 0) return null;
  if (Date.now() - authDate * 1000 > maxAgeSeconds * 1000) return null;

  let user = null;
  try {
    user = JSON.parse(params.get("user") || "null");
  } catch {
    return null;
  }
  if (!user || typeof user.id !== "number") return null;

  const name =
    [user.first_name, user.last_name].filter(Boolean).join(" ").trim() ||
    user.username ||
    "O'yinchi";

  return {
    id: user.id,
    name: name.slice(0, 20),
    username: user.username || null,
    photo: typeof user.photo_url === "string" ? user.photo_url : null,
  };
}
