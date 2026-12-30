import { MessageCircle, Mic, MicOff, X } from "lucide-react";
import { haptic } from "../telegram.js";

export default function TopBar({ room, label, unread, onOpenChat, voice, onToggleVoice, onLeave }) {
  const voiceLabel = voice.joined ? "Ovozli chatdan chiqish" : "Ovozli chatga qo'shilish";
  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className="phase-pill">
          <i className="phase-dot" />
          {label}
        </span>
        <span className="room-mini">#{room.id}</span>
      </div>
      <div className="topbar-actions">
        <button className="icon-btn" onClick={onOpenChat} aria-label="Chat">
          <MessageCircle size={19} strokeWidth={2.2} />
          {unread > 0 && <span className="badge">{unread > 99 ? "99+" : unread}</span>}
        </button>
        <button
          className={"icon-btn" + (voice.joined ? " on" : "")}
          onClick={() => {
            haptic();
            onToggleVoice();
          }}
          aria-label={voiceLabel}
          disabled={voice.busy}
        >
          {voice.joined && !voice.muted ? (
            <Mic size={19} strokeWidth={2.2} />
          ) : (
            <MicOff size={19} strokeWidth={2.2} />
          )}
        </button>
        <button className="icon-btn danger" onClick={onLeave} aria-label="Xonadan chiqish">
          <X size={19} strokeWidth={2.4} />
        </button>
      </div>
    </header>
  );
}
