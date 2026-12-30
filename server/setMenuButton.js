// Usage: TELEGRAM_BOT_TOKEN=123:abc node server/setMenuButton.js https://your-app-url
const [url] = process.argv.slice(2);
const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token || !url) {
  console.error("Usage: TELEGRAM_BOT_TOKEN=... node server/setMenuButton.js <https-url>");
  process.exit(1);
}

const res = await fetch(`https://api.telegram.org/bot${token}/setChatMenuButton`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    menu_button: { type: "web_app", text: "Bunker", web_app: { url } },
  }),
});
console.log(JSON.stringify(await res.json(), null, 2));
