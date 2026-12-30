import { CATEGORIES, DECKS, EVENTS } from "./cards.js";

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 12;
const CHAT_MAX = 120;
const CHAT_TEXT_MAX = 400;

const ROOM_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const COLORS = [
  "#f5a623", "#4f8cff", "#3ecf8e", "#e05d5d", "#b07cff", "#2bb3c0",
  "#ff7ab6", "#d9c037", "#8bc34a", "#ff8a5c", "#7f8fa6", "#c9a227",
];

function shuffle(list, rng) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

function makeRoomId(rng) {
  let id = "";
  for (let i = 0; i < 5; i++) id += ROOM_ALPHABET[Math.floor(rng() * ROOM_ALPHABET.length)];
  return id;
}

function clampMaxPlayers(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return MAX_PLAYERS;
  return Math.max(MIN_PLAYERS, Math.min(MAX_PLAYERS, parsed));
}

function alivePlayers(room) {
  return room.order.map((id) => room.players.get(id)).filter((p) => p && p.alive);
}

function cardView(card) {
  return { id: card.id, cat: card.cat, label: card.label, icon: card.icon, value: card.value };
}

export function playerIdOf(identity) {
  return identity.id;
}

/**
 * In-memory room/game state for the table-based Bunker party game.
 * Each round every alive player throws one card from their hand onto the
 * table, then the table discusses (chat + voice) and votes someone out.
 */
export class RoomManager {
  constructor({ now = () => Date.now(), rng = Math.random } = {}) {
    this.rooms = new Map();
    this.now = now;
    this.rng = rng;
  }

  createRoom(identity, { roomName, maxPlayers } = {}) {
    let id = makeRoomId(this.rng);
    let guard = 0;
    while (this.rooms.has(id) && guard++ < 1000) id = makeRoomId(this.rng);
    const room = {
      id,
      name: String(roomName || "").trim().slice(0, 24) || `Bunker ${id}`,
      hostId: identity.id,
      createdAt: this.now(),
      maxPlayers: clampMaxPlayers(maxPlayers),
      phase: "lobby",
      round: 0,
      seats: 0,
      order: [],
      players: new Map(),
      event: null,
      votes: new Map(),
      runoffCandidates: null,
      lastVoteResult: null,
      chat: [],
      chatSeq: 0,
      voice: new Map(),
    };
    this.rooms.set(id, room);
    this.#addPlayer(room, identity);
    this.#sys(room, `${identity.name} xonani yaratdi. Kod: ${id}`);
    return { ok: true, room };
  }

  joinRoom(roomId, identity) {
    const room = this.rooms.get(String(roomId || "").toUpperCase());
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    const existing = room.players.get(identity.id);
    if (existing) {
      existing.online = true;
      if (identity.name) existing.name = identity.name;
      if (identity.photo !== undefined) existing.photo = identity.photo;
      return { ok: true, room, player: existing, rejoined: true };
    }
    if (room.phase !== "lobby") return { ok: false, error: "ROOM_ALREADY_STARTED" };
    if (room.players.size >= room.maxPlayers) return { ok: false, error: "ROOM_FULL" };
    const player = this.#addPlayer(room, identity);
    this.#sys(room, `${player.name} xonaga qo'shildi.`);
    return { ok: true, room, player, rejoined: false };
  }

  /** Explicit leave button, or socket disconnect. */
  leaveRoom(roomId, playerId, { disconnect = false } = {}) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    const player = room.players.get(playerId);
    if (!player) return { ok: false, error: "NOT_IN_ROOM" };
    room.voice.delete(playerId);

    if (room.phase === "lobby") {
      this.#removePlayer(room, playerId);
      this.#sys(room, `${player.name} xonadan chiqdi.`);
      if (room.order.length === 0) {
        this.rooms.delete(roomId);
        return { ok: true, deleted: true };
      }
      if (room.hostId === playerId) this.#promoteHost(room);
      return { ok: true, room };
    }

    // Mid-game: keep the seat (they may rejoin), just mark offline.
    player.online = false;
    if (room.hostId === playerId) {
      const next = this.#nextHostCandidate(room, playerId);
      if (next) {
        room.hostId = next.id;
        this.#sys(room, `${next.name} yangi xona egasi bo'ldi.`);
      }
    }
    if (!disconnect) this.#sys(room, `${player.name} vaqtincha chiqdi.`);
    return { ok: true, room };
  }

  startGame(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (room.hostId !== playerId) return { ok: false, error: "NOT_HOST" };
    if (room.phase !== "lobby") return { ok: false, error: "WRONG_PHASE" };
    const count = room.players.size;
    if (count < MIN_PLAYERS) return { ok: false, error: "NOT_ENOUGH_PLAYERS" };

    room.phase = "play";
    room.round = 1;
    room.seats = Math.max(1, Math.floor(count / 2));
    room.event = pick(EVENTS, this.rng);
    room.votes.clear();
    room.runoffCandidates = null;
    room.lastVoteResult = null;

    const decks = {};
    for (const cat of CATEGORIES) {
      decks[cat.key] = shuffle(
        DECKS[cat.key].map(([value, icon]) => ({
          id: `${cat.key}:${value}`,
          cat: cat.key,
          label: cat.label,
          icon,
          value,
        })),
        this.rng
      );
    }
    for (const p of room.order.map((id) => room.players.get(id))) {
      p.alive = true;
      p.eliminatedRound = null;
      p.playedThisRound = false;
      p.hand = CATEGORIES.map((cat) => decks[cat.key].pop());
      p.placed = [];
    }

    this.#sys(room, `Voqea: ${room.event.title}. ${room.event.text}`);
    this.#sys(room, `Bunker sig'imi: ${room.seats} kishi. 1-tur boshlandi — har kim bitta kartasini stolga tashlasin!`);
    return { ok: true, room };
  }

  playCard(roomId, playerId, cardId) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (room.phase !== "play") return { ok: false, error: "WRONG_PHASE" };
    const player = room.players.get(playerId);
    if (!player) return { ok: false, error: "NOT_IN_ROOM" };
    if (!player.alive) return { ok: false, error: "NOT_ALIVE" };
    if (player.playedThisRound) return { ok: false, error: "ALREADY_PLAYED_THIS_ROUND" };
    const index = player.hand.findIndex((c) => c.id === cardId);
    if (index < 0) return { ok: false, error: "BAD_CARD" };

    const [card] = player.hand.splice(index, 1);
    player.placed.push(card);
    player.playedThisRound = true;
    this.#sys(room, `${player.name} stolga karta tashladi: ${card.label} — ${card.value}`);

    const alive = alivePlayers(room);
    if (alive.every((p) => p.playedThisRound)) {
      room.phase = "discussion";
      this.#sys(room, "Hamma kartasini stolga tashladi. Muhokama boshlandi!");
    }
    return { ok: true, room };
  }

  toVote(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (room.hostId !== playerId) return { ok: false, error: "NOT_HOST" };
    if (room.phase !== "play" && room.phase !== "discussion") return { ok: false, error: "WRONG_PHASE" };
    room.phase = "vote";
    room.votes.clear();
    room.runoffCandidates = null;
    room.lastVoteResult = null;
    this.#sys(room, "Ovoz berish boshlandi! Kimni bunkerga kiritmaymiz?");
    return { ok: true, room };
  }

  castVote(roomId, voterId, targetId) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (room.phase !== "vote") return { ok: false, error: "WRONG_PHASE" };
    const voter = room.players.get(voterId);
    const target = room.players.get(targetId);
    if (!voter) return { ok: false, error: "NOT_IN_ROOM" };
    if (!voter.alive) return { ok: false, error: "NOT_ALIVE" };
    if (!target || !target.alive) return { ok: false, error: "BAD_TARGET" };
    if (voterId === targetId) return { ok: false, error: "BAD_TARGET" };
    if (room.runoffCandidates && !room.runoffCandidates.includes(targetId)) {
      return { ok: false, error: "BAD_TARGET" };
    }
    room.votes.set(voterId, targetId);

    const aliveOnline = alivePlayers(room).filter((p) => p.online);
    if (aliveOnline.length > 0 && aliveOnline.every((p) => room.votes.has(p.id))) {
      this.#finalizeVote(room);
    }
    return { ok: true, room };
  }

  forceVoteEnd(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (room.hostId !== playerId) return { ok: false, error: "NOT_HOST" };
    if (room.phase !== "vote") return { ok: false, error: "WRONG_PHASE" };
    this.#finalizeVote(room);
    return { ok: true, room };
  }

  rematch(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (room.hostId !== playerId) return { ok: false, error: "NOT_HOST" };
    if (room.phase !== "ended") return { ok: false, error: "WRONG_PHASE" };

    for (const id of [...room.order]) {
      const p = room.players.get(id);
      if (!p.online) this.#removePlayer(room, id);
    }
    if (room.order.length === 0) {
      this.rooms.delete(roomId);
      return { ok: true, deleted: true };
    }
    if (!room.players.has(room.hostId)) room.hostId = room.order[0];
    room.phase = "lobby";
    room.round = 0;
    room.seats = 0;
    room.event = null;
    room.votes.clear();
    room.runoffCandidates = null;
    room.lastVoteResult = null;
    for (const p of room.players.values()) {
      p.alive = true;
      p.hand = [];
      p.placed = [];
      p.playedThisRound = false;
      p.eliminatedRound = null;
    }
    this.#sys(room, "Yangi o'yin uchun lobbi tayyor. Xona egasi o'yinni boshlashi mumkin.");
    return { ok: true, room };
  }

  chat(roomId, playerId, text) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    const player = room.players.get(playerId);
    if (!player) return { ok: false, error: "NOT_IN_ROOM" };
    const clean = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, CHAT_TEXT_MAX);
    if (!clean) return { ok: false, error: "EMPTY_TEXT" };
    const message = {
      id: ++room.chatSeq,
      playerId: player.id,
      name: player.name,
      color: player.color,
      system: false,
      text: clean,
      at: this.now(),
    };
    this.#pushChat(room, message);
    return { ok: true, room, message };
  }

  voiceJoin(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (!room.players.has(playerId)) return { ok: false, error: "NOT_IN_ROOM" };
    const peers = [...room.voice.keys()].filter((id) => id !== playerId);
    room.voice.set(playerId, { muted: false });
    return { ok: true, room, peers };
  }

  voiceLeave(roomId, playerId) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    room.voice.delete(playerId);
    return { ok: true, room };
  }

  setVoiceMuted(roomId, playerId, muted) {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: "ROOM_NOT_FOUND" };
    if (room.voice.has(playerId)) room.voice.set(playerId, { muted: Boolean(muted) });
    return { ok: true, room };
  }

  voiceParticipants(room) {
    return [...room.voice.entries()]
      .filter(([id]) => room.players.has(id))
      .map(([id, v]) => ({ id, muted: Boolean(v.muted) }));
  }

  serialize(room, viewerId) {
    const viewer = room.players.get(viewerId);
    const players = room.order.map((id) => {
      const p = room.players.get(id);
      const isSelf = id === viewerId;
      const fullRevealed = room.phase === "ended" || !p.alive;
      return {
        id: p.id,
        name: p.name,
        photo: p.photo,
        color: p.color,
        online: p.online,
        alive: p.alive,
        isHost: p.id === room.hostId,
        self: isSelf,
        placed: p.placed.map(cardView),
        handCount: p.hand.length,
        hand: isSelf ? p.hand.map(cardView) : null,
        all: fullRevealed ? [...p.placed, ...p.hand].map(cardView) : null,
        playedThisRound: p.playedThisRound,
        eliminatedRound: p.eliminatedRound ?? null,
        voted: room.votes.has(p.id),
      };
    });
    const alive = alivePlayers(room);
    return {
      id: room.id,
      name: room.name,
      phase: room.phase,
      round: room.round,
      hostId: room.hostId,
      seats: room.seats,
      minPlayers: MIN_PLAYERS,
      maxPlayers: room.maxPlayers,
      event: room.event,
      players,
      viewerId,
      viewerAlive: Boolean(viewer?.alive),
      viewerOnline: Boolean(viewer?.online),
      myVote: room.votes.get(viewerId) || null,
      runoffCandidates: room.runoffCandidates,
      playProgress:
        room.phase === "play"
          ? {
              played: alive.filter((p) => p.playedThisRound).length,
              total: alive.length,
            }
          : null,
      voteProgress:
        room.phase === "vote"
          ? {
              voted: alive.filter((p) => p.online && room.votes.has(p.id)).length,
              total: alive.filter((p) => p.online).length,
              aliveTotal: alive.length,
            }
          : null,
      lastVoteResult: room.lastVoteResult,
      chat: room.chat,
      voice: this.voiceParticipants(room),
      createdAt: room.createdAt,
    };
  }

  cleanup(maxIdleMs = 6 * 60 * 60 * 1000) {
    let removed = 0;
    const now = this.now();
    for (const [id, room] of this.rooms) {
      const anyOnline = [...room.players.values()].some((p) => p.online);
      if (!anyOnline && now - room.createdAt > maxIdleMs) {
        this.rooms.delete(id);
        removed++;
      }
    }
    return removed;
  }

  #addPlayer(room, identity) {
    const player = {
      id: identity.id,
      name: String(identity.name || "Mehmon").trim().slice(0, 20) || "Mehmon",
      photo: identity.photo || null,
      color: COLORS[room.order.length % COLORS.length],
      online: true,
      alive: true,
      hand: [],
      placed: [],
      playedThisRound: false,
      eliminatedRound: null,
    };
    room.players.set(player.id, player);
    room.order.push(player.id);
    return player;
  }

  #removePlayer(room, playerId) {
    room.players.delete(playerId);
    room.order = room.order.filter((id) => id !== playerId);
    room.votes.delete(playerId);
    for (const [voter, target] of [...room.votes.entries()]) {
      if (target === playerId) room.votes.delete(voter);
    }
    if (room.runoffCandidates) {
      room.runoffCandidates = room.runoffCandidates.filter((id) => id !== playerId);
      if (room.runoffCandidates.length < 2) room.runoffCandidates = null;
    }
  }

  #promoteHost(room) {
    const next = this.#nextHostCandidate(room, room.hostId);
    if (!next) return;
    room.hostId = next.id;
    this.#sys(room, `${next.name} yangi xona egasi bo'ldi.`);
  }

  #nextHostCandidate(room, excludeId) {
    const candidates = room.order
      .map((id) => room.players.get(id))
      .filter((p) => p && p.id !== excludeId);
    return (
      candidates.find((p) => p.online && p.alive) ||
      candidates.find((p) => p.online) ||
      candidates.find((p) => p.alive) ||
      candidates[0] ||
      null
    );
  }

  #finalizeVote(room) {
    const alive = alivePlayers(room);
    const candidates = room.runoffCandidates
      ? room.runoffCandidates.filter((id) => room.players.get(id)?.alive)
      : alive.map((p) => p.id);
    const valid = [...room.votes.entries()].filter(([voterId, targetId]) => {
      const voter = room.players.get(voterId);
      const target = room.players.get(targetId);
      return voter?.alive && target?.alive && voterId !== targetId && candidates.includes(targetId);
    });

    if (valid.length === 0) {
      room.votes.clear();
      room.runoffCandidates = null;
      room.phase = "discussion";
      this.#sys(room, "Ovozlar bo'lmadi — muhokamaga qaytdingiz.");
      return;
    }

    const counts = new Map();
    for (const [, targetId] of valid) counts.set(targetId, (counts.get(targetId) || 0) + 1);
    const max = Math.max(...counts.values());
    const tied = [...counts.entries()].filter(([, c]) => c === max).map(([id]) => id);

    if (tied.length > 1 && !room.runoffCandidates) {
      room.runoffCandidates = tied;
      room.votes.clear();
      const names = tied.map((id) => room.players.get(id).name).join(", ");
      this.#sys(room, `Teng ovoz! Qayta ovoz berish: ${names}`);
      return;
    }

    let eliminatedId = tied[0];
    let randomTie = false;
    if (tied.length > 1) {
      eliminatedId = tied[Math.floor(this.rng() * tied.length)];
      randomTie = true;
    }

    const tally = candidates
      .map((id) => ({ id, votes: counts.get(id) || 0 }))
      .sort((a, b) => b.votes - a.votes);
    const eliminated = room.players.get(eliminatedId);
    const eliminatedVotes = counts.get(eliminatedId) || 0;

    eliminated.alive = false;
    eliminated.eliminatedRound = room.round;

    room.lastVoteResult = {
      round: room.round,
      tally,
      eliminatedId,
      eliminatedVotes,
      tie: tied.length > 1,
      random: randomTie,
    };
    this.#sys(room, `${eliminated.name} bunkerdan chiqarildi (${eliminatedVotes} ovoz). Kartalari to'liq ochildi.`);
    if (randomTie) this.#sys(room, "Teng ovozlar tasodifiy tarzda hal qilindi.");

    if (alivePlayers(room).length <= room.seats) {
      this.#finishGame(room);
      return;
    }

    room.round += 1;
    room.phase = "play";
    room.votes.clear();
    room.runoffCandidates = null;
    for (const p of alivePlayers(room)) p.playedThisRound = false;
    this.#sys(room, `${room.round}-tur boshlandi. Har kim bitta kartasini stolga tashlasin!`);
  }

  #finishGame(room) {
    room.phase = "ended";
    const survivors = alivePlayers(room).map((p) => p.name).join(", ");
    this.#sys(room, `O'yin tugadi! Bunkerga kirdi: ${survivors}.`);
  }

  #sys(room, text) {
    this.#pushChat(room, {
      id: ++room.chatSeq,
      playerId: null,
      name: null,
      color: null,
      system: true,
      text,
      at: this.now(),
    });
  }

  #pushChat(room, message) {
    room.chat.push(message);
    if (room.chat.length > CHAT_MAX) room.chat.splice(0, room.chat.length - CHAT_MAX);
  }
}
