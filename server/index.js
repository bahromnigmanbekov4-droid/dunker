import express from "express";
import http from "http";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import { loadConfig, iceServers } from "./config.js";
import { validateInitData } from "./telegram.js";
import { RoomManager, MIN_PLAYERS, MAX_PLAYERS } from "./rooms.js";
import { startBotPolling } from "./bot.js";
import { cloudflareTurnServers } from "./turn.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const config = loadConfig();
const manager = new RoomManager();

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "bunker-miniapp" });
});

app.get("/config", async (_req, res) => {
  const extraTurn = config.turn ? [] : await cloudflareTurnServers();
  res.json({
    authRequired: Boolean(config.botToken),
    botUsername: config.botUsername,
    appName: config.appName,
    iceServers: [...iceServers(config), ...extraTurn],
    minPlayers: MIN_PLAYERS,
    maxPlayers: MAX_PLAYERS,
  });
});

const distDir = path.resolve(__dirname, "../webapp/dist");
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^\/(?!socket\.io|health|config).*/, (_req, res) => {
    res.sendFile(path.join(distDir, "index.html"));
  });
}

const httpServer = http.createServer(app);
const io = new Server(httpServer, {
  cors: { origin: true, methods: ["GET", "POST"] },
});

// socketId -> { roomId, playerId }
const socketRefs = new Map();
// `${roomId}:${playerId}` -> socketId
const playerSockets = new Map();

function keyOf(roomId, playerId) {
  return `${roomId}:${playerId}`;
}

function resolveIdentity(payload) {
  const { initData, guestId, name, photo } = payload || {};
  if (config.botToken) {
    const user = validateInitData(initData, config.botToken);
    if (!user) return { error: "AUTH_FAILED" };
    return { id: `tg:${user.id}`, name: user.name, photo: user.photo };
  }
  if (typeof guestId !== "string" || !/^[a-z0-9-]{6,64}$/i.test(guestId)) {
    return { error: "BAD_IDENTITY" };
  }
  const cleanName = String(name || "").replace(/\s+/g, " ").trim().slice(0, 20) || "Mehmon";
  const cleanPhoto = typeof photo === "string" && /^https:\/\//.test(photo) ? photo : null;
  return { id: `g:${guestId}`, name: cleanName, photo: cleanPhoto };
}

function bindSocket(socket, roomId, playerId) {
  const prev = socketRefs.get(socket.id);
  if (prev) playerSockets.delete(keyOf(prev.roomId, prev.playerId));
  socketRefs.set(socket.id, { roomId, playerId });
  playerSockets.set(keyOf(roomId, playerId), socket.id);
  socket.join(roomId);
}

function unbindSocket(socket) {
  const ref = socketRefs.get(socket.id);
  if (!ref) return null;
  socketRefs.delete(socket.id);
  const key = keyOf(ref.roomId, ref.playerId);
  const isCurrent = playerSockets.get(key) === socket.id;
  if (isCurrent) playerSockets.delete(key);
  socket.leave(ref.roomId);
  return { ...ref, isCurrent };
}

function leaveCurrent(socket, { disconnect = false } = {}) {
  const ref = unbindSocket(socket);
  if (!ref || !ref.isCurrent) return null;
  const result = manager.leaveRoom(ref.roomId, ref.playerId, { disconnect });
  if (result.room) {
    broadcastState(result.room);
    broadcastVoice(result.room);
  }
  return result;
}

function broadcastState(room) {
  if (!room) return;
  for (const [playerId, player] of room.players) {
    if (!player.online) continue;
    const socketId = playerSockets.get(keyOf(room.id, playerId));
    const socket = socketId && io.sockets.sockets.get(socketId);
    if (socket) socket.emit("room:state", manager.serialize(room, playerId));
  }
}

function broadcastVoice(room) {
  if (!room) return;
  const payload = { participants: manager.voiceParticipants(room) };
  io.to(room.id).emit("voice:state", payload);
}

function currentRoom(socket) {
  const ref = socketRefs.get(socket.id);
  if (!ref) return null;
  return manager.rooms.get(ref.roomId) || null;
}

function currentRef(socket) {
  return socketRefs.get(socket.id) || null;
}

function respond(ack, result) {
  if (!result.ok) {
    ack?.({ ok: false, error: result.error });
    return false;
  }
  return true;
}

io.on("connection", (socket) => {
  socket.on("room:create", (payload = {}, ack) => {
    const identity = resolveIdentity(payload);
    if (identity.error) return ack?.({ ok: false, error: identity.error });
    leaveCurrent(socket);
    const result = manager.createRoom(identity, payload);
    if (!respond(ack, result)) return;
    bindSocket(socket, result.room.id, identity.id);
    broadcastState(result.room);
    ack?.({ ok: true, roomId: result.room.id, playerId: identity.id });
  });

  socket.on("room:join", (payload = {}, ack) => {
    const identity = resolveIdentity(payload);
    if (identity.error) return ack?.({ ok: false, error: identity.error });
    const targetCode = String(payload.roomId || "").toUpperCase();
    const prev = socketRefs.get(socket.id);
    if (prev && !(prev.roomId === targetCode && prev.playerId === identity.id)) leaveCurrent(socket);
    const result = manager.joinRoom(payload.roomId, identity);
    if (!respond(ack, result)) return;
    bindSocket(socket, result.room.id, identity.id);
    broadcastState(result.room);
    ack?.({ ok: true, roomId: result.room.id, playerId: identity.id });
  });

  socket.on("room:leave", (_payload, ack) => {
    const result = leaveCurrent(socket);
    if (!result) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    ack?.({ ok: true });
  });

  socket.on("room:start", (_payload, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.startGame(ref.roomId, ref.playerId);
    if (!respond(ack, result)) return;
    broadcastState(result.room);
    ack?.({ ok: true });
  });

  socket.on("game:play", ({ cardId } = {}, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.playCard(ref.roomId, ref.playerId, cardId);
    if (!respond(ack, result)) return;
    broadcastState(result.room);
    ack?.({ ok: true });
  });

  socket.on("game:toVote", (_payload, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.toVote(ref.roomId, ref.playerId);
    if (!respond(ack, result)) return;
    broadcastState(result.room);
    ack?.({ ok: true });
  });

  socket.on("vote:cast", ({ targetId } = {}, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.castVote(ref.roomId, ref.playerId, targetId);
    if (!respond(ack, result)) return;
    broadcastState(result.room);
    ack?.({ ok: true });
  });

  socket.on("vote:forceEnd", (_payload, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.forceVoteEnd(ref.roomId, ref.playerId);
    if (!respond(ack, result)) return;
    broadcastState(result.room);
    ack?.({ ok: true });
  });

  socket.on("room:rematch", (_payload, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.rematch(ref.roomId, ref.playerId);
    if (!respond(ack, result)) return;
    if (result.room) {
      broadcastState(result.room);
      broadcastVoice(result.room);
    }
    ack?.({ ok: true });
  });

  socket.on("chat:send", ({ text } = {}, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.chat(ref.roomId, ref.playerId, text);
    if (!respond(ack, result)) return;
    io.to(ref.roomId).emit("chat:message", result.message);
    ack?.({ ok: true });
  });

  // ---- Voice chat: WebRTC mesh over socket relay ----

  socket.on("voice:join", (_payload, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.voiceJoin(ref.roomId, ref.playerId);
    if (!respond(ack, result)) return;
    broadcastVoice(result.room);
    ack?.({ ok: true, peers: result.peers });
  });

  socket.on("voice:leave", (_payload, ack) => {
    const ref = currentRef(socket);
    if (!ref) return ack?.({ ok: false, error: "NOT_IN_ROOM" });
    const result = manager.voiceLeave(ref.roomId, ref.playerId);
    if (!respond(ack, result)) return;
    broadcastVoice(result.room);
    ack?.({ ok: true });
  });

  socket.on("voice:mute", ({ muted } = {}) => {
    const ref = currentRef(socket);
    if (!ref) return;
    const result = manager.setVoiceMuted(ref.roomId, ref.playerId, muted);
    if (result.ok) broadcastVoice(result.room);
  });

  socket.on("rtc:signal", ({ to, data } = {}) => {
    const ref = currentRef(socket);
    if (!ref || typeof to !== "string" || !data) return;
    const targetSocketId = playerSockets.get(keyOf(ref.roomId, to));
    if (!targetSocketId) return;
    io.to(targetSocketId).emit("rtc:signal", { from: ref.playerId, data });
  });

  socket.on("disconnect", () => {
    leaveCurrent(socket, { disconnect: true });
  });
});

setInterval(() => manager.cleanup(), 10 * 60 * 1000).unref();

httpServer.listen(config.port, () => {
  console.log(`bunker miniapp server listening on :${config.port}`);
  console.log(`auth mode: ${config.botToken ? "telegram initData" : "guest (dev)"}`);
  startBotPolling(config);
});
