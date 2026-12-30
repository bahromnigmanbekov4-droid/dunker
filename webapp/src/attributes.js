export const ERRORS = {
  ROOM_NOT_FOUND: "Bunday kodli xona topilmadi.",
  ROOM_FULL: "Xona to'lib ketgan.",
  ROOM_ALREADY_STARTED: "O'yin allaqachon boshlangan. Yangi xona yarating.",
  NOT_ENOUGH_PLAYERS: "Boshlash uchun kamida 3 o'yinchi kerak.",
  NOT_HOST: "Buni faqat xona egasi qila oladi.",
  WRONG_PHASE: "Hozir bu amalni bajarib bo'lmaydi.",
  NOT_ALIVE: "Siz bunkerdan chiqarilgansiz.",
  ALREADY_PLAYED_THIS_ROUND: "Bu turda allaqachon karta tashladingiz.",
  BAD_CARD: "Bunday karta qo'lingizda yo'q.",
  BAD_TARGET: "Bu o'yinchiga ovoz berib bo'lmaydi.",
  NOT_IN_ROOM: "Xonaga qaytadan kiring.",
  EMPTY_TEXT: "Xabar bo'sh.",
  AUTH_FAILED: "Telegram ma'lumotlari tasdiqlanmadi. Ilovani Telegram orqali oching.",
  BAD_IDENTITY: "Kirish ma'lumotlari noto'g'ri.",
  TIMEOUT: "Server javob bermadi. Qayta urinib ko'ring.",
  NO_RESPONSE: "Server javob bermadi.",
};

export function errorText(code) {
  return ERRORS[code] || "Xatolik yuz berdi.";
}
