export function tg() {
  return window.Telegram?.WebApp || null;
}

export function initTelegram() {
  const t = tg();
  if (!t) return null;
  try {
    t.ready();
    t.expand();
    t.setHeaderColor?.("#10160f");
    t.setBackgroundColor?.("#10160f");
  } catch {
    // older Telegram clients may not support some methods
  }
  return t;
}

export function initData() {
  return tg()?.initData || "";
}

export function startParam() {
  return tg()?.initDataUnsafe?.start_param || "";
}

export function tgUser() {
  return tg()?.initDataUnsafe?.user || null;
}

export function share(text, url) {
  const t = tg();
  const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
  if (t?.openTelegramLink) t.openTelegramLink(shareUrl);
  else window.open(shareUrl, "_blank", "noopener");
}

export function haptic(style = "light") {
  try {
    tg()?.HapticFeedback?.impactOccurred(style);
  } catch {
    // ignore
  }
}
