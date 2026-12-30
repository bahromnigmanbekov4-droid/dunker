import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeStartPayload,
  codeFromStartPayload,
  inviteLinkFor,
  buildStartReply,
  handleBotUpdates,
} from "../bot.js";

const cfg = {
  botToken: "x",
  botUsername: "dunker_game_bot",
  appName: "",
  publicUrl: "https://example.app.lhr.life",
};

test("invite link uses start param when no main mini app name", () => {
  assert.equal(inviteLinkFor("dunker_game_bot", "", "ABCDE"), "https://t.me/dunker_game_bot?start=room_ABCDE");
  assert.equal(
    inviteLinkFor("dunker_game_bot", "bunker", "ABCDE"),
    "https://t.me/dunker_game_bot/bunker?startapp=ABCDE"
  );
  assert.equal(inviteLinkFor("", "", "ABCDE"), null);
});

test("start payload parsing", () => {
  assert.deepEqual(normalizeStartPayload("/start room_abcde"), { command: "/start", payload: "room_abcde" });
  assert.deepEqual(normalizeStartPayload("/start@dunker_game_bot"), { command: "/start", payload: "" });
  assert.equal(codeFromStartPayload("room_abcde"), "ABCDE");
  assert.equal(codeFromStartPayload("room_TOOLONG1"), null);
  assert.equal(codeFromStartPayload("hello"), null);
});

test("invite /start replies with a web_app button straight into the room", () => {
  const reply = buildStartReply("/start room_abcde", cfg);
  assert.ok(reply);
  const button = reply.reply_markup.inline_keyboard[0][0];
  assert.equal(button.web_app.url, "https://example.app.lhr.life/?room=ABCDE");
  assert.match(reply.text, /ABCDE/);
});

test("plain /start gives welcome text; other commands are ignored", () => {
  const reply = buildStartReply("/start", cfg);
  assert.ok(reply.text);
  assert.equal(reply.reply_markup, undefined);
  assert.equal(buildStartReply("/help", cfg), null);
  assert.equal(buildStartReply("salom", cfg), null);
});

test("without public url the bot still answers with the room code", () => {
  const reply = buildStartReply("/start room_ABCDE", { ...cfg, publicUrl: "" });
  assert.ok(!reply.reply_markup);
  assert.match(reply.text, /ABCDE/);
});

test("handleBotUpdates sends replies for start messages only", async () => {
  const sent = [];
  const send = async (method, body) => {
    sent.push({ method, body });
    return { ok: true };
  };
  const updates = [
    { update_id: 1, message: { chat: { id: 111 }, text: "/start room_ABCDE" } },
    { update_id: 2, message: { chat: { id: 222 }, text: "/start" } },
    { update_id: 3, message: { chat: { id: 333 }, text: "hi" } },
    { update_id: 4, edited_message: { chat: { id: 444 }, text: "/start room_ABCDE" } },
  ];
  const handled = await handleBotUpdates(updates, cfg, send);
  assert.equal(handled, 2);
  assert.equal(sent.length, 2);
  assert.equal(sent[0].method, "sendMessage");
  assert.equal(sent[0].body.chat_id, 111);
  assert.ok(sent[0].body.reply_markup.inline_keyboard[0][0].web_app.url.endsWith("?room=ABCDE"));
  assert.equal(sent[1].body.chat_id, 222);
});
