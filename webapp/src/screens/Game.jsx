import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowUp,
  Check,
  CheckCheck,
  CheckCircle2,
  Crown,
  Eye,
  Hourglass,
  Layers,
  MessageSquareText,
  Mic,
  MicOff,
  RotateCcw,
  Skull,
  Trophy,
  Users,
  Vote,
  Volume2,
  VolumeX,
} from "lucide-react";
import TopBar from "../components/TopBar.jsx";
import CardView from "../components/CardView.jsx";
import ProfileModal from "../components/ProfileModal.jsx";
import Glyph, { eventGlyph } from "../components/Glyph.jsx";
import { haptic } from "../telegram.js";

const PHASE_LABELS = {
  play: "Karta tashlash",
  discussion: "Muhokama",
  vote: "Ovoz berish",
  ended: "Yakun",
};

// Evenly distributes seats around the round table (starting at 12 o'clock).
function seatPositions(n) {
  const positions = [];
  for (let i = 0; i < n; i++) {
    const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
    positions.push({
      x: 50 + 43 * Math.cos(a),
      y: 50 + 43.5 * Math.sin(a),
    });
  }
  return positions;
}

// Deterministic scatter of played cards on the felt: [dx%, dy%, rotation deg].
const FELT_SCATTER = [
  [0, 0, -5],
  [-13, 5, 6],
  [12, 7, -4],
  [-7, -11, 8],
  [9, -11, -8],
  [-19, -2, 5],
  [18, -3, -6],
  [-2, 14, 7],
  [20, 12, 10],
  [-21, 13, -10],
  [4, -19, 12],
  [-13, 19, -12],
];

function PlayerFullCards({ p }) {
  const cards = p.all || p.placed || [];
  return (
    <div className={"dossier-card" + (p.self ? " self" : "") + (!p.alive ? " dead" : "")}>
      <div className="dc-head">
        <span className="avatar sm" style={{ background: p.color }}>
          {p.photo ? <img src={p.photo} alt="" /> : (p.name || "?").slice(0, 1).toUpperCase()}
        </span>
        <span className="dc-name">{p.name}</span>
        <span className="dc-chips">
          {p.isHost && (
            <span className="chip gold">
              <Crown size={11} strokeWidth={2.6} /> egasi
            </span>
          )}
          {p.self && <span className="chip">siz</span>}
          {!p.alive && (
            <span className="chip dead-chip">
              <Skull size={11} strokeWidth={2.4} /> chiqarilgan
              {p.eliminatedRound ? ` · ${p.eliminatedRound}-tur` : ""}
            </span>
          )}
        </span>
      </div>
      <div className="cards-grid">
        {cards.map((c) => (
          <CardView key={c.id} card={c} size="sm" />
        ))}
      </div>
    </div>
  );
}

export default function Game({
  room,
  onPlay,
  onToVote,
  onVote,
  onForceVoteEnd,
  onRematch,
  onOpenChat,
  unread,
  onLeave,
  voice,
  onToggleVoice,
  onToggleMute,
}) {
  const [selected, setSelected] = useState(null);
  const [profileId, setProfileId] = useState(null);

  const me = room.players.find((p) => p.self) || room.players.find((p) => p.id === room.viewerId);
  const isHost = room.hostId === room.viewerId;
  const alive = room.players.filter((p) => p.alive);
  const phaseLabel =
    room.phase === "vote" || room.phase === "ended"
      ? PHASE_LABELS[room.phase]
      : `${PHASE_LABELS[room.phase] || ""} · ${room.round}-tur`;
  const voiceCount = room.voice?.length || 0;

  const handKey = me?.hand ? me.hand.map((c) => c.id).join("|") : "";
  useEffect(() => {
    if (!selected) return;
    const ok =
      room.phase === "play" &&
      me?.alive &&
      !me?.playedThisRound &&
      (me?.hand || []).some((c) => c.id === selected);
    if (!ok) setSelected(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.phase, me?.alive, me?.playedThisRound, handKey, selected]);

  useEffect(() => {
    if (profileId && !room.players.some((p) => p.id === profileId)) setProfileId(null);
  }, [profileId, room.players]);

  if (room.phase === "ended") {
    const survivors = alive;
    const eliminated = room.players.filter((p) => !p.alive);
    return (
      <div className="screen game ended">
        <TopBar
          room={room}
          label="Yakun"
          unread={unread}
          onOpenChat={onOpenChat}
          voice={voice}
          onToggleVoice={onToggleVoice}
          onLeave={onLeave}
        />
        <div className="ended-wrap">
          <div className="ended-hero">
            <div className="ended-emblem">
              <Trophy size={32} strokeWidth={2} />
            </div>
            <h1>O'yin tugadi</h1>
            <p>
              Bunkerga kirdi: <b>{survivors.map((s) => s.name).join(", ")}</b>
            </p>
          </div>

          <section className="event-panel compact">
            <div className="event-icon">
              <Glyph name={eventGlyph(room.event)} className="event-glyph" />
            </div>
            <div className="event-body">
              <div className="event-meta">
                <span className="event-tag">Voqea</span>
              </div>
              <h3>{room.event?.title}</h3>
              <p>{room.event?.text}</p>
            </div>
          </section>

          <h2 className="sec-title alive-title">
            <Trophy size={17} strokeWidth={2.2} /> Omon qolganlar <span>{survivors.length}</span>
          </h2>
          {survivors.map((p) => (
            <PlayerFullCards key={p.id} p={p} />
          ))}

          <h2 className="sec-title dead-title">
            <Skull size={17} strokeWidth={2.2} /> Bunkerdan chiqarilganlar <span>{eliminated.length}</span>
          </h2>
          {eliminated.map((p) => (
            <PlayerFullCards key={p.id} p={p} />
          ))}

          <div className="end-actions">
            {isHost ? (
              <button className="btn big accent block" onClick={onRematch}>
                <RotateCcw size={18} strokeWidth={2.4} />
                Yana o'ynash
              </button>
            ) : (
              <div className="waiting">
                <Hourglass size={15} strokeWidth={2.2} />
                Xona egasi yangi o'yin boshlashini kuting...
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const playedCount = room.playProgress?.played ?? alive.filter((p) => p.playedThisRound).length;
  const canPlay = room.phase === "play" && me?.alive && !me?.playedThisRound;
  const lastRes = room.lastVoteResult;
  const eliminatedPlayer = lastRes ? room.players.find((p) => p.id === lastRes.eliminatedId) : null;
  const runoffIds = room.runoffCandidates || null;
  const slots = seatPositions(room.players.length);
  const profile = profileId ? room.players.find((p) => p.id === profileId) : null;
  const tableCards = alive.filter((p) => p.placed.length > 0).map((p) => ({ p, card: p.placed[p.placed.length - 1] }));

  const selectedCard = selected ? (me?.hand || []).find((c) => c.id === selected) : null;
  const showTray = room.phase === "play" && me?.alive && (me?.hand?.length || 0) > 0;
  const voteProgress = room.voteProgress || null;
  const votePct = voteProgress && voteProgress.total ? Math.round((voteProgress.voted / voteProgress.total) * 100) : 0;

  const openProfile = (id) => {
    haptic();
    setProfileId(id);
  };

  const voteFor = (targetId) => {
    haptic();
    onVote(targetId);
  };

  const playSelected = async () => {
    if (!selected) return;
    haptic();
    const res = await onPlay(selected);
    if (res?.ok !== false) setSelected(null);
  };

  return (
    <div className={"screen game" + (showTray ? " has-tray" : "")}>
      <TopBar
        room={room}
        label={phaseLabel}
        unread={unread}
        onOpenChat={onOpenChat}
        voice={voice}
        onToggleVoice={onToggleVoice}
        onToggleMute={onToggleMute}
        onLeave={onLeave}
      />

      <div className="game-scroll">
        {voice.joined && (
          <div className="voice-bar">
            <span className="voice-live">
              <i className="live-dot" />
              <Mic size={14} strokeWidth={2.4} /> Ovozda: {voiceCount} kishi
            </span>
            <div className="voice-actions">
              <button className="btn tiny" onClick={onToggleMute}>
                {voice.muted ? <MicOff size={13} strokeWidth={2.4} /> : <Volume2 size={13} strokeWidth={2.4} />}
                {voice.muted ? "Yoqish" : "O'chirish"}
              </button>
              <button className="btn tiny danger" onClick={onToggleVoice}>
                <VolumeX size={13} strokeWidth={2.4} />
                Chiqish
              </button>
            </div>
          </div>
        )}

        <section className="event-panel">
          <div className="event-icon">
            <Glyph name={eventGlyph(room.event)} className="event-glyph" />
          </div>
          <div className="event-body">
            <div className="event-meta">
              <span className="event-tag">Favqulodda xabar</span>
              <span className="event-cap">
                <Users size={12} strokeWidth={2.4} /> Bunker: {room.seats} kishi
              </span>
            </div>
            <h3>{room.event?.title}</h3>
            <p>{room.event?.text}</p>
          </div>
        </section>

        {!me?.alive && (
          <div className="notice warn">
            <Eye size={16} strokeWidth={2.2} />
            <span>
              Siz bunkerdan chiqarilgansiz. Endi kuzatuvchi sifatida kuzatyapsiz — chatda gaplashishingiz mumkin.
            </span>
          </div>
        )}

        {lastRes && eliminatedPlayer && (
          <div className="notice info">
            <Skull size={16} strokeWidth={2.2} />
            <span>
              {lastRes.round}-tur: <b>{eliminatedPlayer.name}</b> chiqarildi ({lastRes.eliminatedVotes} ovoz)
              {lastRes.random ? " · teng ovoz tasodifan hal qilindi" : ""}
            </span>
          </div>
        )}

        <div className="table-stage">
          <div className="table-top" aria-hidden="true" />
          <div className="table-lamp" aria-hidden="true" />

          <div className="felt-cards">
            {tableCards.length > 0 ? (
              tableCards.map(({ p, card }, i) => {
                const [dx, dy, rot] = FELT_SCATTER[i % FELT_SCATTER.length];
                return (
                  <button
                    key={p.id}
                    className="felt-card"
                    style={{ left: `${50 + dx}%`, top: `${50 + dy}%`, "--rot": `${rot}deg` }}
                    onClick={() => openProfile(p.id)}
                    aria-label={`${p.name}: ${card.label} — ${card.value}`}
                  >
                    <CardView card={card} size="mini" />
                  </button>
                );
              })
            ) : (
              <div className="felt-empty">
                <Layers size={18} strokeWidth={2} />
                <span>Stol bo'sh — tashlangan kartalar shu yerda ko'rinadi</span>
              </div>
            )}
          </div>

          {room.players.map((p, i) => {
            const pos = slots[i];
            const badges = [];
            if (p.isHost) {
              badges.push(
                <span key="h" className="sbadge crown" title="Xona egasi">
                  <Crown size={11} strokeWidth={2.6} />
                </span>
              );
            }
            if (!p.alive) {
              badges.push(
                <span key="d" className="sbadge dead" title="Chiqarilgan">
                  <Skull size={11} strokeWidth={2.6} />
                </span>
              );
            }
            if (p.alive && room.phase === "play" && p.playedThisRound) {
              badges.push(
                <span key="c" className="sbadge ok" title="Karta tashladi">
                  <Check size={11} strokeWidth={3} />
                </span>
              );
            }
            if (p.alive && room.phase === "vote" && p.voted) {
              badges.push(
                <span key="v" className="sbadge voted" title="Ovoz berdi">
                  <Vote size={11} strokeWidth={2.6} />
                </span>
              );
            }
            const cls =
              "seat" +
              (p.self ? " self" : "") +
              (!p.alive ? " dead" : "") +
              (p.alive && room.phase === "play" && p.playedThisRound ? " ready" : "");
            return (
              <button
                key={p.id}
                className={cls}
                style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                onClick={() => openProfile(p.id)}
                aria-label={`${p.name} profili`}
              >
                <span className="seat-avatar" style={{ background: p.color }}>
                  {p.photo ? <img src={p.photo} alt="" /> : (p.name || "?").slice(0, 1).toUpperCase()}
                  {p.online && <i className="online-dot" />}
                  {badges.length > 0 && <span className="seat-badges">{badges}</span>}
                </span>
                <span className="seat-name">{p.name}</span>
              </button>
            );
          })}
        </div>

        {room.phase === "play" && !me?.alive && (
          <div className="notice info">
            <Hourglass size={16} strokeWidth={2.2} />
            <span>
              O'yinchilar karta tashlamoqda: {playedCount}/{alive.length}
            </span>
          </div>
        )}

        {room.phase === "play" && isHost && (
          <div className="host-skip">
            <button className="btn small" onClick={onToVote}>
              <Vote size={15} strokeWidth={2.3} />
              Karta tashlashni tugatib ovoz berishga o'tish
            </button>
          </div>
        )}

        {room.phase === "discussion" && (
          <div className="phase-panel">
            <div className="phase-head">
              <div className="phase-ico">
                <MessageSquareText size={20} strokeWidth={2.1} />
              </div>
              <div className="phase-body">
                <div className="phase-title">Muhokama boshlandi</div>
                <p>
                  O'yinchi avatarini bosib uning stolga tashlagan kartalarini ko'ring, chatda va ovozda fikrlashing.
                </p>
              </div>
            </div>
            {isHost && (
              <button className="btn accent block" onClick={onToVote}>
                <Vote size={16} strokeWidth={2.3} />
                Ovoz berishni boshlash
              </button>
            )}
          </div>
        )}

        {room.phase === "vote" && (
          <div className="phase-panel vote">
            <div className="phase-head">
              <div className="phase-ico">
                <Vote size={20} strokeWidth={2.1} />
              </div>
              <div className="phase-body">
                <div className="phase-title">Kim bunkerga kirmaydi?</div>
                <p>O'yinchi avatarini bosib, ochilgan oynada ovoz bering.</p>
              </div>
            </div>
            {voteProgress && (
              <div className="vote-meter">
                <div className="meter-bar">
                  <i style={{ width: `${votePct}%` }} />
                </div>
                <span>
                  Ovoz berdi: {voteProgress.voted}/{voteProgress.total}
                </span>
              </div>
            )}
            {runoffIds && (
              <div className="runoff">
                <AlertTriangle size={14} strokeWidth={2.4} />
                <span>
                  Teng ovoz! Qayta ovoz: <b>{runoffIds.map((id) => room.players.find((p) => p.id === id)?.name).join(" yoki ")}</b>
                </span>
              </div>
            )}
            {isHost && (
              <button className="btn accent block" onClick={onForceVoteEnd}>
                <CheckCheck size={16} strokeWidth={2.4} />
                Ovoz berishni yakunlash
              </button>
            )}
          </div>
        )}
      </div>

      {showTray && (
        <div className="hand-tray">
          <div className="hand-tray-inner">
            <div className="tray-bar">
              {canPlay ? (
                selectedCard ? (
                  <>
                    <div className="tray-sel">
                      <i className={"cat-dot cat-" + selectedCard.cat} />
                      <span className="tray-cat">{selectedCard.label}</span>
                      <span className="tray-val">{selectedCard.value}</span>
                    </div>
                    <button className="btn accent tray-btn" onClick={playSelected}>
                      <ArrowUp size={17} strokeWidth={2.6} />
                      Stolga tashlash
                    </button>
                  </>
                ) : (
                  <div className="tray-hint">Kartani tanlab, stolga tashlang</div>
                )
              ) : (
                <div className="tray-done">
                  <CheckCircle2 size={17} strokeWidth={2.2} />
                  Kartangiz stol ustida — boshqalar kutilmoqda: {playedCount}/{alive.length}
                </div>
              )}
            </div>
            <div className="hand-row">
              {me.hand.map((c) => (
                <CardView
                  key={c.id}
                  card={c}
                  size="md"
                  selected={selected === c.id}
                  onClick={
                    canPlay
                      ? () => {
                          haptic();
                          setSelected(selected === c.id ? null : c.id);
                        }
                      : undefined
                  }
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {profile && (
        <ProfileModal room={room} player={profile} onClose={() => setProfileId(null)} onVote={voteFor} />
      )}
    </div>
  );
}
