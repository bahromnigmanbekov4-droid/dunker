import { Check, Crown, Inbox, Skull, Vote, WifiOff, X } from "lucide-react";
import CardView from "./CardView.jsx";
import { haptic } from "../telegram.js";

function Avatar({ player, size = "" }) {
  return (
    <span className={"avatar " + size} style={{ background: player.color }}>
      {player.photo ? <img src={player.photo} alt="" /> : (player.name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

export default function ProfileModal({ room, player, onClose, onVote }) {
  if (!player) return null;

  const me = room.players.find((p) => p.self);
  const runoffIds = room.runoffCandidates || null;
  const canVote =
    room.phase === "vote" &&
    me?.alive &&
    player.alive &&
    !player.self &&
    player.online &&
    (!runoffIds || runoffIds.includes(player.id));
  const myVote = room.myVote === player.id;

  const full = player.all || null;
  const placed = player.placed || [];
  const sections = [];

  if (player.self) {
    if (placed.length) sections.push({ title: "Stolga tashlagan kartalaringiz", cards: placed });
    if (player.hand?.length) sections.push({ title: "Qo'lingizdagi kartalar", cards: player.hand });
    if (!placed.length && !player.hand?.length) sections.push({ title: "Kartalar", cards: [] });
  } else if (full) {
    sections.push({ title: "Barcha kartalari", cards: full });
  } else {
    sections.push({ title: "Stolga tashlagan kartalari", cards: placed });
  }

  const vote = () => {
    haptic();
    onVote(player.id);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="dossier" role="dialog" aria-label={player.name} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-grip" />
        <div className="dossier-head">
          <Avatar player={player} size="lg" />
          <div className="dossier-who">
            <div className="dossier-name">{player.name}</div>
            <div className="chips">
              {player.isHost && (
                <span className="chip gold">
                  <Crown size={11} strokeWidth={2.6} /> egasi
                </span>
              )}
              {player.self && <span className="chip">siz</span>}
              {!player.online && (
                <span className="chip off">
                  <WifiOff size={11} strokeWidth={2.4} /> offline
                </span>
              )}
              {!player.alive && (
                <span className="chip dead-chip">
                  <Skull size={11} strokeWidth={2.4} /> chiqarilgan
                  {player.eliminatedRound ? ` · ${player.eliminatedRound}-tur` : ""}
                </span>
              )}
              {player.alive && room.phase === "play" && player.playedThisRound && (
                <span className="chip ok-chip">
                  <Check size={11} strokeWidth={3} /> karta tashladi
                </span>
              )}
              {room.phase === "vote" && player.alive && player.voted && (
                <span className="chip vote-chip">
                  <Vote size={11} strokeWidth={2.6} /> ovoz berdi
                </span>
              )}
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Yopish">
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>

        <div className="dossier-body">
          {sections.map((s) => (
            <section key={s.title} className="dossier-sec">
              <div className="sec-label">
                {s.title} {s.cards.length > 0 && <span>{s.cards.length}</span>}
              </div>
              {s.cards.length ? (
                <div className="cards-grid">
                  {s.cards.map((c) => (
                    <CardView key={c.id} card={c} size="sm" />
                  ))}
                </div>
              ) : (
                <div className="empty-note">
                  <Inbox size={16} />
                  {player.self ? "Hozircha hech narsa yo'q." : "Hali stolga karta tashlamagan."}
                </div>
              )}
            </section>
          ))}
        </div>

        {canVote && (
          <div className="dossier-foot">
            <button className={"btn big block " + (myVote ? "voted" : "danger")} onClick={vote}>
              {myVote ? (
                <>
                  <Check size={18} strokeWidth={2.8} /> Ovozingiz — o'zgartirish mumkin
                </>
              ) : (
                <>
                  <Vote size={18} strokeWidth={2.4} /> Ovoz berish
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
