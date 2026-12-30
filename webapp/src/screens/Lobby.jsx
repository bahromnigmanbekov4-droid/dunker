import { useState } from "react";
import {
  Check,
  Copy,
  Crown,
  Hourglass,
  Link2,
  Mic,
  MicOff,
  Play,
  Share2,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from "lucide-react";
import TopBar from "../components/TopBar.jsx";
import { share, haptic } from "../telegram.js";

export function inviteLink(roomId, config) {
  if (config?.botUsername) {
    if (config.appName) return `https://t.me/${config.botUsername}/${config.appName}?startapp=${roomId}`;
    return `https://t.me/${config.botUsername}?start=room_${roomId}`;
  }
  return `${location.origin}${location.pathname}?room=${roomId}`;
}

export default function Lobby({ room, config, onStart, onLeave, onOpenChat, unread, voice, onToggleVoice, onToggleMute, onCopied }) {
  const [copied, setCopied] = useState(false);
  const isHost = room.hostId === room.viewerId;
  const count = room.players.length;
  const canStart = isHost && count >= room.minPlayers;
  const need = Math.max(0, room.minPlayers - count);
  const link = inviteLink(room.id, config);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(room.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
      onCopied?.("Kod nusxalandi");
    } catch {
      onCopied?.("Nusxalab bo'lmadi");
    }
  };

  const doShare = () => {
    haptic();
    share("Dunker o'ynaymiz! Qo'shilish uchun havolani bosing:", link);
  };

  return (
    <div className="screen lobby">
      <TopBar
        room={room}
        label="Lobbi"
        unread={unread}
        onOpenChat={onOpenChat}
        voice={voice}
        onToggleVoice={onToggleVoice}
        onLeave={onLeave}
      />

      <div className="lobby-wrap">
        <section className="panel room-card">
          <div className="room-head">
            <div>
              <div className="field-label">Xona kodi</div>
              <div className="room-code-big" onClick={copyCode}>
                {room.id}
              </div>
            </div>
            <div className="room-actions">
              <button className="btn small" onClick={copyCode}>
                {copied ? <Check size={15} strokeWidth={2.6} /> : <Copy size={15} strokeWidth={2.2} />}
                {copied ? "Nusxalandi" : "Nusxalash"}
              </button>
              <button className="btn small accent" onClick={doShare}>
                <Share2 size={15} strokeWidth={2.2} />
                Ulashish
              </button>
            </div>
          </div>
          <div className="hint-line">
            <Link2 size={14} strokeWidth={2.2} />
            <span>
              «Ulashish» orqali yuborilgan havola bosilganda do'st to'g'ridan-to'g'ri shu xonaga qo'shiladi. Yoki kodni
              ayting.
            </span>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>
              <Users size={16} strokeWidth={2.2} /> O'yinchilar
            </h3>
            <span className="counter">
              {count}/{room.maxPlayers}
            </span>
          </div>
          <div className="lobby-grid">
            {room.players.map((p) => (
              <div key={p.id} className={"lobby-seat" + (p.self ? " self" : "")}>
                <span className="avatar" style={{ background: p.color }}>
                  {p.photo ? <img src={p.photo} alt="" /> : (p.name || "?").slice(0, 1).toUpperCase()}
                </span>
                <span className="lp-main">
                  <span className="lp-name">{p.name}</span>
                  <span className="lp-chips">
                    {p.isHost && (
                      <span className="chip gold">
                        <Crown size={11} strokeWidth={2.6} /> egasi
                      </span>
                    )}
                    {p.self && <span className="chip">siz</span>}
                    {!p.online && (
                      <span className="chip off">
                        <WifiOff size={11} strokeWidth={2.4} /> offline
                      </span>
                    )}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="panel voice-panel">
          <div className="panel-head">
            <h3>
              <Mic size={16} strokeWidth={2.2} /> Ovozli chat
            </h3>
            {voice.joined && <span className="counter live">{room.voice?.length || 1} kishi</span>}
          </div>
          {voice.joined ? (
            <div className="voice-actions">
              <button className="btn small" onClick={onToggleMute}>
                {voice.muted ? <MicOff size={15} strokeWidth={2.2} /> : <Volume2 size={15} strokeWidth={2.2} />}
                {voice.muted ? "Mikrofonni yoqish" : "Mikrofonni o'chirish"}
              </button>
              <button className="btn small danger" onClick={onToggleVoice}>
                <VolumeX size={15} strokeWidth={2.2} />
                Chiqish
              </button>
            </div>
          ) : (
            <>
              <p className="hint-line plain">O'yin davomida bir-biringiz bilan ovozli gaplashing.</p>
              <button className="btn small" disabled={voice.busy} onClick={onToggleVoice}>
                <Mic size={15} strokeWidth={2.2} />
                {voice.busy ? "Ulanmoqda..." : "Ovozli chatga qo'shilish"}
              </button>
            </>
          )}
        </section>

        <div className="lobby-foot">
          {isHost ? (
            <>
              <button className="btn big accent block" disabled={!canStart} onClick={onStart}>
                <Play size={19} strokeWidth={2.4} />
                O'yinni boshlash
              </button>
              {need > 0 && (
                <div className="waiting">
                  <Hourglass size={15} strokeWidth={2.2} />
                  Yana {need} o'yinchi kerak
                </div>
              )}
            </>
          ) : (
            <div className="waiting">
              <Hourglass size={15} strokeWidth={2.2} />
              Xona egasi o'yinni boshlashini kuting...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
