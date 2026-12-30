# Bunker — Telegram Mini App

Telegram ichida ochiladigan ko'p o'yinchili "Bunker" o'yini: xona yaratish, havola orqali do'stlarni qo'shish, dumaloq stol atrofida kartalar tashlash, muhokama, ovoz berish, matnli chat va ovozli chat (WebRTC).

## Tuzilishi

```
bunker/
├── package.json          # server: npm start / dev:server / build / test / set-menu
├── server/
│   ├── index.js          # Express + Socket.IO, webapp/dist ni ham xizmat qiladi
│   ├── rooms.js          # xona holati, o'yin qoidalari (karta tashlash, ovoz, chiqarish...)
│   ├── cards.js          # 8 toifa kartalari va 24 ta voqea (o'zbekcha)
│   ├── bot.js            # bot long-polling: /start room_KOD -> "O'yinga kirish" tugmasi
│   ├── telegram.js       # Telegram initData tekshiruvi (HMAC-SHA256)
│   ├── config.js         # PORT, bot, PUBLIC_URL, STUN/TURN sozlamalari
│   ├── setMenuButton.js  # bot menyu tugmasini o'rnatish skripti
│   └── test/             # node:test testlari
└── webapp/               # Vite + React mini app (mobil-first, o'zbekcha UI)
    └── src/
        ├── App.jsx       # holat, socket, avto-qo'shilish, reconnect
        ├── voice.js      # WebRTC mesh ovozli chat
        ├── screens/      # Home, Lobby, Game (stol, qo'l kartalari, yakun ekrani)
        └── components/   # TopBar, ChatPanel, CardView, ProfileModal
```

## O'yin qoidalari (qisqacha)

- 3–12 o'yinchi. Boshlanganda bunker sig'imi = `floor(N/2)` (kamida 1) va tasodifiy voqea e'lon qilinadi (virus, asteroid, suv toshqini, zombi va boshqalar — jami 24 ta).
- Har bir o'yinchiga 8 toifadan bittadan karta beriladi: Kasb, Xarakter, Biologiya, Sog'liq, Fobiya, Faktlar, Xobbi, Bagaj.
- O'yinchilar dumaloq stol atrofida tartibli joylashadi (odam soniga qarab joylar teng taqsimlanadi). Har turda har bir tirik o'yinchi bitta kartasini stolga tashlaydi; hammasi tashlagach avtomatik muhokama boshlanadi.
- Stolga tashlangan kartalar kichik ko'rinadi. Istalgan o'yinchining tashlagan kartalarini ko'rish uchun uning avatarini bosing — oynada faqat stolga tashlagan kartalari chiqadi.
- Xona egasi muhokamadan ovoz berishga o'tkazadi. Ko'p ovoz olgan chiqariladi va uning barcha 8 kartasi ochiladi. Teng ovoz — faqat tenglar orasida qayta ovoz; yana teng bo'lsa tasodifiy hal qilinadi.
- Tiriklar soni bunker sig'imi qolguncha davom etadi; oxirida hamma kartalar ochiladi. O'yinchilar matnli chatda va ovozli chatda gaplashadi.

## Lokal ishga tushirish

```bash
cd bunker
npm install
npm install --prefix webapp

# 1-terminal: server (4100-port)
npm run dev:server

# 2-terminal: webapp dev server (5174-port, API/socket 4100-ga proxy)
npm run dev:web
```

Brauzerda `http://localhost:5174` ni oching (Telegram tashqarisida "mehmon" rejimida ishlaydi — ism kiritib o'ynash mumkin).

Testlar:

```bash
npm test
```

Production build (webapp/dist ni yasaydi, server shundan keyin statik sifatida tarqatadi):

```bash
npm install --prefix webapp && npm run build
npm start
```

## Telegram botga ulash (BotFather)

1. Telegramda **@BotFather** ga yozing → `/newbot` → nom va username bering → **token** oling.
2. Menyu tugmasi (chatda pastdagi "Bunker" tugmasi — Mini App'ni ochadi): botga o'zingiz yozib yoki skript bilan:
   ```bash
   TELEGRAM_BOT_TOKEN=123456:ABC... node server/setMenuButton.js https://SIZNING-URL
   ```
   (yoki BotFather: `/mybots` → bot → Bot Settings → Menu Button → Configure menu button → URL kiriting).
3. Serverda `TELEGRAM_BOT_TOKEN` va `PUBLIC_URL` (https manzil) o'rnatilsa, bot long-polling orqali `/start room_KOD` xabarlarini o'zi qabul qiladi va "O'yinga kirish" tugmasini (Web App havolasi `PUBLIC_URL/?room=KOD`) qaytaradi. Shuning uchun lobbida "Ulashish" tugmasi bilan yuborilgan `https://t.me/<bot>?start=room_<KOD>` havolasi orqali do'stlar to'g'ridan-to'g'ri xonaga qo'shiladi. Token o'rnatilmasa — mehmon (dev) rejimi.
4. BotFather'da `/newapp` qilish shart emas, lekin qilsangiz `TELEGRAM_APP_NAME` ham ishlaydi (`t.me/<bot>/<app>?startapp=KOD` ko'rinishidagi havolalar).

## Render'ga deploy (server + webapp bitta servisda)

1. O'zgarishlarni GitHub'ga push qiling.
2. Render → **New → Web Service** → repozitoriyani tanlang.
3. Sozlamalar:
   - **Root Directory:** `bunker`
   - **Build Command:** `npm install --prefix webapp && npm run build`
   - **Start Command:** `node server/index.js`
   - **Health Check Path:** `/health`
4. Environment Variables:
   | Nomi | Qiymat |
   |---|---|
   | `TELEGRAM_BOT_TOKEN` | BotFather bergan token (maxfiy!) |
   | `TELEGRAM_BOT_USERNAME` | bot username, `@` siz (masalan `bunker_play_bot`) |
   | `PUBLIC_URL` | servisning https manzili (masalan `https://bunker.onrender.com`) — bot tugmalari va taklif havolalari uchun |
   | `TELEGRAM_APP_NAME` | ixtiyoriy, `/newapp` short name qilingan bo'lsa |
   | `STUN_URLS` | ixtiyoriy, vergul bilan |
   | `TURN_URL`, `TURN_USERNAME`, `TURN_CREDENTIAL` | ixtiyoriy, ovozli chat uchun TURN server |
5. `PORT` ni Render o'zi beradi. Deploydan keyin `https://<servis>.onrender.com/health` javob berishini tekshiring va shu URL ni BotFather'dagi Web App URL ga qo'ying.

## Kompyuterdan sinov uchun (lokal + tunnel)

Telegram Mini App'ga https manzil kerak. `bunker` papkasida:

```bash
npm run build
TELEGRAM_BOT_TOKEN=... TELEGRAM_BOT_USERNAME=... PUBLIC_URL=https://<tunnel-manzil> PORT=4100 node server/index.js
# boshqa terminalda:
npx -y tunnelmole 4100   # chiqqan https manzilni PUBLIC_URL va menyu tugmasiga qo'ying
```

Eslatma: bepul tunnel manzili vaqti-vaqti bilan o'zgaradi — manzil o'zgarsa, serverni yangi `PUBLIC_URL` bilan qayta ishga tushirib, menyu tugmasini yangilang. Kompyuter o'chsa, o'yin ham to'xtaydi.

## Ovozli chat haqida

- Ovozli chat — brauzer WebRTC (mesh). Ishtirokchilar soni ko'proq bo'lsa, internet trafigi oshadi.
- Bir xil Wi-Fi da odatda TURN'siz ham ishlaydi. Turli mobil tarmoqlarda barqaror ulanish uchun TURN server tavsiya etiladi (masalan, Metered yoki o'z `coturn` serveringiz) va yuqoridagi `TURN_*` o'zgaruvchilarini qo'ying.
- Mikrofon ruxsati so'raladi; `https` majburiy (Render beradi).

## Dizayn va assetlar

- Interfeys va karta dizayni — "Dunker" uslubi: qorong'i bunker fonida chiroq bilan yoritilgan stol, har bir kategoriya o'z rangiga ega.
- Karta belgilari (SVG) `game-icons.net` dan olingan — CC BY 3.0 litsenziyasi. Boshqa barcha elementlar (xona foni, stol, kartalar tuzilishi, portretlar) loyiha uchun maxsus yaratilgan.
- Shriftlar: `Lilita One` (sarlavhalar) va `Rubik` (matn) — Google Fonts (OFL).

## Avtomatik ishga tushirish (Windows)

- `autostart/start-dunker.ps1` — watchdog: 4100-portdagi serverni va tunnelmole tunnelini tirik ushlaydi. Tunnel uzilsa yoki manzili o'zgarsa, avtomatik yangi tunnel ochadi, bot menyu tugmasini yangilaydi va serverni yangi `PUBLIC_URL` bilan qayta ishga tushiradi.
- `autostart/DunkerServer.vbs` — skriptni yashirin ishga tushiradi; uning nusxasi Windows "Startup" papkasida turadi (kompyuter yonganda o'zi boshlanadi).
- Bot tokeni Windows foydalanuvchi muhit o'zgaruvchisida saqlanadi (`TELEGRAM_BOT_TOKEN`), loyiha fayllarida emas.
- Loglar: `autostart/logs/watchdog.log`.
- Kompyuter uxlab qolsa tunnel uziladi — uyg'ongandan keyin watchdog ~1-2 daqiqada o'zi tiklaydi. Doimiy o'yin uchun quvvat rejimida "uxlash" ni o'chirib qo'yish tavsiya etiladi.
