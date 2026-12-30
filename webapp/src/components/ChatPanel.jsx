import { useEffect, useRef, useState } from "react";
import { MessagesSquare, Send, X } from "lucide-react";

export default function ChatPanel({ room, onSend, onClose }) {
  const [text, setText] = useState("");
  const listRef = useRef(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [room.chat.length]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    setText("");
    onSend(t);
  };

  return (
    <div className="chat-overlay" onClick={onClose}>
      <div className="chat-sheet" role="dialog" aria-label="Chat" onClick={(e) => e.stopPropagation()}>
        <div className="chat-head">
          <div className="chat-title">
            <MessagesSquare size={18} strokeWidth={2.2} />
            Chat
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Yopish">
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>
        <div className="chat-list" ref={listRef}>
          {room.chat.length === 0 && <div className="chat-empty">Hozircha xabar yo'q — birinchi bo'lib yozing.</div>}
          {room.chat.map((m) =>
            m.system ? (
              <div key={m.id} className="chat-sys">
                {m.text}
              </div>
            ) : (
              <div key={m.id} className={"chat-msg" + (m.playerId === room.viewerId ? " mine" : "")}>
                <div className="chat-name" style={{ color: m.color || "#e8b04b" }}>
                  {m.name}
                </div>
                <div className="chat-text">{m.text}</div>
              </div>
            )
          )}
        </div>
        <form
          className="chat-form"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <input
            name="chatMessage"
            aria-label="Xabar"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Xabar yozing..."
            maxLength={400}
            enterKeyHint="send"
          />
          <button type="submit" className="chat-send" aria-label="Yuborish" disabled={!text.trim()}>
            <Send size={18} strokeWidth={2.2} />
          </button>
        </form>
      </div>
    </div>
  );
}
