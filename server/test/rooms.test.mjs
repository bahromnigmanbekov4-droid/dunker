import test from "node:test";
import assert from "node:assert/strict";
import { RoomManager, MIN_PLAYERS, MAX_PLAYERS } from "../rooms.js";
import { CATEGORIES, DECKS, EVENTS } from "../cards.js";

function makeManager(seed = 42) {
  let s = seed;
  const rng = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  return new RoomManager({ rng });
}

const alice = { id: "g:alice1", name: "Alice", photo: null };
const bob = { id: "g:bob123", name: "Bob", photo: null };
const carol = { id: "g:carol1", name: "Carol", photo: null };
const dave = { id: "g:dave11", name: "Dave", photo: null };

function setupRoom(m, identities = [alice, bob, carol]) {
  const { room } = m.createRoom(identities[0]);
  for (const who of identities.slice(1)) {
    const res = m.joinRoom(room.id, who);
    assert.equal(res.ok, true);
  }
  return room;
}

test("cards: 8 categories, enough unique cards for a full table", () => {
  assert.equal(CATEGORIES.length, 8);
  for (const cat of CATEGORIES) {
    const deck = DECKS[cat.key];
    assert.ok(deck.length >= MAX_PLAYERS, `${cat.key} deck size`);
    const values = deck.map(([value]) => value);
    assert.equal(new Set(values).size, values.length, `${cat.key} values unique`);
  }
});

test("events: at least 20 including virus, asteroid, flood, zombie", () => {
  assert.ok(EVENTS.length >= 20);
  const ids = EVENTS.map((e) => e.id);
  for (const need of ["virus", "asteroid", "flood", "zombie"]) assert.ok(ids.includes(need), need);
  for (const e of EVENTS) {
    assert.ok(e.title && e.text && e.icon, `event ${e.id}`);
  }
  assert.equal(new Set(ids).size, ids.length);
});

test("create and join room, reject unknown code, enforce full cap", () => {
  const m = makeManager();
  const { room } = m.createRoom(alice, { maxPlayers: 3 });
  assert.equal(room.phase, "lobby");
  assert.equal(m.joinRoom("NOPE1", bob).error, "ROOM_NOT_FOUND");
  assert.equal(m.joinRoom(room.id, bob).ok, true);
  assert.equal(m.joinRoom(room.id, carol).ok, true);
  assert.equal(m.joinRoom(room.id, dave).error, "ROOM_FULL");
  const rejoin = m.joinRoom(room.id, alice);
  assert.equal(rejoin.ok, true);
  assert.equal(rejoin.rejoined, true);
});

test("start deals one card of every category to each player", () => {
  const m = makeManager();
  const { room } = m.createRoom(alice);
  m.joinRoom(room.id, bob);
  assert.equal(m.startGame(room.id, alice.id).error, "NOT_ENOUGH_PLAYERS");
  m.joinRoom(room.id, carol);
  assert.equal(m.startGame(room.id, bob.id).error, "NOT_HOST");
  assert.equal(m.startGame(room.id, alice.id).ok, true);
  assert.equal(room.phase, "play");
  assert.equal(room.round, 1);
  assert.equal(room.seats, 1);
  assert.ok(room.event);
  const professions = [];
  for (const p of room.players.values()) {
    assert.equal(p.hand.length, CATEGORIES.length);
    assert.deepEqual(
      p.hand.map((c) => c.cat).sort(),
      CATEGORIES.map((c) => c.key).sort()
    );
    for (const c of p.hand) assert.ok(c.id && c.label && c.value && c.icon, `card ${c.id}`);
    professions.push(p.hand.find((c) => c.cat === "profession").value);
  }
  assert.equal(new Set(professions).size, professions.length, "unique professions");
});

test("serialize hides other hands but shows cards placed on the table", () => {
  const m = makeManager();
  const room = setupRoom(m);
  m.startGame(room.id, alice.id);
  const aliceCard = room.players.get(alice.id).hand[0];
  m.playCard(room.id, alice.id, aliceCard.id);

  const viewBob = m.serialize(room, bob.id);
  const aliceView = viewBob.players.find((p) => p.id === alice.id);
  const bobView = viewBob.players.find((p) => p.id === bob.id);
  assert.equal(aliceView.hand, null);
  assert.equal(aliceView.handCount, 7);
  assert.deepEqual(aliceView.placed, [aliceCard]);
  assert.equal(aliceView.all, null);
  assert.equal(aliceView.playedThisRound, true);
  assert.equal(bobView.hand.length, 8);
  assert.equal(m.serialize(room, alice.id).playProgress.played, 1);
});

test("cannot play twice per round or play a card not in hand", () => {
  const m = makeManager();
  const room = setupRoom(m);
  m.startGame(room.id, alice.id);
  const aHand = room.players.get(alice.id).hand;
  const bCard = room.players.get(bob.id).hand[0];
  assert.equal(m.playCard(room.id, alice.id, aHand[0].id).ok, true);
  assert.equal(m.playCard(room.id, alice.id, aHand[1].id).error, "ALREADY_PLAYED_THIS_ROUND");
  assert.equal(m.playCard(room.id, bob.id, bCard.id).ok, true);
  assert.equal(m.playCard(room.id, carol.id, "nope:card").error, "BAD_CARD");
  assert.equal(m.playCard(room.id, carol.id, aHand[1].id).error, "BAD_CARD");
});

test("discussion starts only after all three placed a card", () => {
  const m = makeManager();
  const room = setupRoom(m);
  m.startGame(room.id, alice.id);
  m.playCard(room.id, alice.id, room.players.get(alice.id).hand[0].id);
  m.playCard(room.id, bob.id, room.players.get(bob.id).hand[0].id);
  assert.equal(room.phase, "play");
  m.playCard(room.id, carol.id, room.players.get(carol.id).hand[0].id);
  assert.equal(room.phase, "discussion");
});

test("vote eliminates the majority and reveals all cards of the eliminated player", () => {
  const m = makeManager();
  const room = setupRoom(m);
  m.startGame(room.id, alice.id);
  assert.equal(m.toVote(room.id, bob.id).error, "NOT_HOST");
  assert.equal(m.toVote(room.id, alice.id).ok, true);
  assert.equal(room.phase, "vote");

  assert.equal(m.castVote(room.id, alice.id, alice.id).error, "BAD_TARGET");
  assert.equal(m.castVote(room.id, alice.id, bob.id).ok, true);
  assert.equal(m.castVote(room.id, carol.id, bob.id).ok, true);
  assert.equal(room.phase, "vote"); // bob still has to vote
  assert.equal(m.castVote(room.id, bob.id, alice.id).ok, true);

  assert.equal(room.phase, "play"); // 2 alive left, 1 seat -> round 2
  assert.equal(room.round, 2);
  const bobP = room.players.get(bob.id);
  assert.equal(bobP.alive, false);
  assert.equal(m.serialize(room, alice.id).players.find((p) => p.id === bob.id).all.length, 8);
  assert.equal(m.serialize(room, bob.id).players.find((p) => p.id === bob.id).all.length, 8);
  assert.equal(room.lastVoteResult.eliminatedId, bob.id);
  assert.equal(room.lastVoteResult.eliminatedVotes, 2);
  for (const p of room.players.values()) {
    if (p.alive) assert.equal(p.playedThisRound, false);
  }
});

test("tie triggers a runoff, then random tiebreak on the second tie", () => {
  const m = makeManager(7);
  const room = setupRoom(m, [alice, bob, carol, dave]);
  // 4 players -> seats = 2, so a single elimination ends the game
  m.startGame(room.id, alice.id);
  m.toVote(room.id, alice.id);

  m.castVote(room.id, alice.id, bob.id);
  m.castVote(room.id, carol.id, bob.id);
  m.castVote(room.id, bob.id, alice.id);
  assert.equal(room.runoffCandidates, null);
  m.castVote(room.id, dave.id, alice.id);
  // tie alice vs bob -> runoff
  assert.equal(room.phase, "vote");
  assert.deepEqual([...room.runoffCandidates].sort(), [alice.id, bob.id].sort());
  assert.equal(room.votes.size, 0);

  // votes for non-candidates are rejected
  assert.equal(m.castVote(room.id, alice.id, carol.id).error, "BAD_TARGET");

  // tie again -> random pick among the two
  m.castVote(room.id, alice.id, bob.id);
  m.castVote(room.id, bob.id, alice.id);
  m.castVote(room.id, carol.id, bob.id);
  m.castVote(room.id, dave.id, alice.id);
  assert.equal(room.phase, "play");
  assert.equal(room.round, 2);
  const eliminatedId = room.lastVoteResult.eliminatedId;
  assert.ok([alice.id, bob.id].includes(eliminatedId));
  assert.equal(room.lastVoteResult.random, true);
});

test("multi-round game with 5 players ends when alive equals seats", () => {
  const m = makeManager(99);
  const eve = { id: "g:eve123", name: "Eve", photo: null };
  const room = setupRoom(m, [alice, bob, carol, dave, eve]);
  m.startGame(room.id, alice.id);
  assert.equal(room.seats, 2); // floor(5/2)=2, needs 3 eliminations
  const order = [alice, bob, carol, dave, eve];

  for (const target of [eve, dave, carol]) {
    assert.equal(room.phase, "play");
    for (const p of room.players.values()) {
      if (p.alive) {
        const card = p.hand[0];
        const res = m.playCard(room.id, p.id, card.id);
        assert.equal(res.ok, true, `play ${p.name}`);
      }
    }
    assert.equal(room.phase, "discussion");
    m.toVote(room.id, alice.id);
    assert.equal(room.phase, "vote");
    for (const who of order) {
      const voter = room.players.get(who.id);
      if (!voter.alive) continue;
      if (who.id !== target.id) m.castVote(room.id, who.id, target.id);
      else {
        const other = order.find((o) => o.id !== target.id && room.players.get(o.id).alive);
        m.castVote(room.id, who.id, other.id);
      }
    }
  }
  assert.equal(room.phase, "ended");
  const alive = [...room.players.values()].filter((p) => p.alive).map((p) => p.id);
  assert.deepEqual(alive.sort(), [alice.id, bob.id].sort());
  // all hands fully revealed to everyone at the end
  const view = m.serialize(room, alice.id);
  for (const p of view.players) assert.equal(p.all.length, 8);
});

test("force vote end works with partial votes; zero votes returns to discussion", () => {
  const m = makeManager();
  const room = setupRoom(m);
  m.startGame(room.id, alice.id);
  m.toVote(room.id, alice.id);
  assert.equal(m.forceVoteEnd(room.id, alice.id).ok, true);
  assert.equal(room.phase, "discussion");

  m.toVote(room.id, alice.id);
  m.castVote(room.id, alice.id, bob.id);
  assert.equal(m.forceVoteEnd(room.id, bob.id).error, "NOT_HOST");
  assert.equal(m.forceVoteEnd(room.id, alice.id).ok, true);
  assert.equal(room.phase, "play");
  assert.equal(room.round, 2);
  assert.equal(room.lastVoteResult.eliminatedId, bob.id);
});

test("host transfer when host leaves and offline seats kept mid-game", () => {
  const m = makeManager();
  const room = setupRoom(m);
  m.startGame(room.id, alice.id);
  const res = m.leaveRoom(room.id, alice.id, { disconnect: true });
  assert.equal(res.ok, true);
  assert.notEqual(room.hostId, alice.id);
  assert.equal(room.players.get(alice.id).online, false);
  assert.equal(room.order.length, 3); // seat kept

  const rejoined = m.joinRoom(room.id, alice);
  assert.equal(rejoined.ok, true);
  assert.equal(room.players.get(alice.id).online, true);
});

test("lobby leave removes player and deletes empty room", () => {
  const m = makeManager();
  const { room } = m.createRoom(alice);
  const res = m.leaveRoom(room.id, alice.id);
  assert.equal(res.deleted, true);
  assert.equal(m.rooms.has(room.id), false);
});

test("chat stores messages and system messages", () => {
  const m = makeManager();
  const room = setupRoom(m);
  const res = m.chat(room.id, bob.id, "  salom   dunyo  ");
  assert.equal(res.ok, true);
  assert.equal(res.message.text, "salom dunyo");
  assert.equal(m.chat(room.id, bob.id, "   ").error, "EMPTY_TEXT");
  const state = m.serialize(room, alice.id);
  assert.ok(state.chat.some((x) => x.system));
  assert.ok(state.chat.some((x) => !x.system && x.text === "salom dunyo"));
});

test("rematch resets to lobby with online players and fresh deal", () => {
  const m = makeManager();
  const room = setupRoom(m);
  m.startGame(room.id, alice.id);
  // round 1: bob out -> round 2
  m.toVote(room.id, alice.id);
  m.castVote(room.id, alice.id, bob.id);
  m.castVote(room.id, carol.id, bob.id);
  m.castVote(room.id, bob.id, alice.id);
  assert.equal(room.phase, "play");
  // round 2: host forces carol out -> ended (1 alive <= 1 seat)
  m.toVote(room.id, alice.id);
  m.castVote(room.id, alice.id, carol.id);
  assert.equal(m.forceVoteEnd(room.id, alice.id).ok, true);
  assert.equal(room.phase, "ended");
  assert.equal(m.rematch(room.id, bob.id).error, "NOT_HOST");
  assert.equal(m.rematch(room.id, alice.id).ok, true);
  assert.equal(room.phase, "lobby");
  for (const p of room.players.values()) {
    assert.equal(p.alive, true);
    assert.deepEqual(p.hand, []);
    assert.deepEqual(p.placed, []);
  }
  assert.equal(m.startGame(room.id, alice.id).ok, true);
  for (const p of room.players.values()) assert.equal(p.hand.length, 8);
});

test("voice join returns existing peers and mute toggles", () => {
  const m = makeManager();
  const room = setupRoom(m);
  const a = m.voiceJoin(room.id, alice.id);
  assert.deepEqual(a.peers, []);
  const b = m.voiceJoin(room.id, bob.id);
  assert.deepEqual(b.peers, [alice.id]);
  m.setVoiceMuted(room.id, bob.id, true);
  assert.deepEqual(m.voiceParticipants(room), [
    { id: alice.id, muted: false },
    { id: bob.id, muted: true },
  ]);
  m.voiceLeave(room.id, alice.id);
  assert.equal(m.voiceParticipants(room).length, 1);
});

test("min players constant is 3", () => {
  assert.equal(MIN_PLAYERS, 3);
});
