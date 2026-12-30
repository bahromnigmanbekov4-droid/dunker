import { useCallback, useEffect, useRef, useState } from "react";
import { socket, emitAck } from "./socket.js";
import { initTelegram, initData, startParam } from "./telegram.js";
import { VoiceChat } from "./voice.js";
import { errorText } from "./attributes.js";
import Home from "./screens/Home.jsx";
import Lobby from "./screens/Lobby.jsx";
import Game from "./screens/Game.jsx";
import ChatPanel from "./components/ChatPanel.jsx";
import logoMark from "./assets/logo-mark.webp";

const GUEST_ID_KEY = "bunker.guestId";
const GUEST_NAME_KEY = "bunker.guestName";
const ROOM_KEY = "bunker.roomId";

function getGuestId() {
  let id = localStorage.getItem(GUEST_ID_KEY);
  if (!id || !/^[a-z0-9-]{6,64}$/i.test(id)) {
    id = (crypto.randomUUID?.() || `g-${Date.now()}-${Math.random().toString(16).slice(2)}`).replace(/[^a-zA-Z0-9-]/g, "").slice(0, 40);
    localStorage.setItem(GUEST_ID_KEY, id);
  }
  return id;
}

function buildPayload() {
  const tg = window.Telegram?.WebApp;
  const u = tg?.initDataUnsafe?.user || null;
  const stored = (localStorage.getItem(GUEST_NAME_KEY) || "").trim();
  return {
    initData: tg?.initData || "",
    guestId: getGuestId(),
    name: (stored || u?.first_name || "Mehmon").slice(0, 20),
    photo: u?.photo_url || null,
  };
}

function cleanCode(raw) {
  return String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

export default function App() {
  const [config, setConfig] = useState(null);
  const [room, setRoom] = useState(null);
  const [toast, setToast] = useState("");
  const [guestName, setGuestNameState] = useState(() => localStorage.getItem(GUEST_NAME_KEY) || "");
  const [busy, setBusy] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [voice, setVoice] = useState({ joined: false, muted: false, busy: false });
  const [hasInitData, setHasInitData] = useState(false);

  const voiceRef = useRef(null);
  const roomIdRef = useRef(null);
  const roomRef = useRef(null);
  const chatOpenRef = useRef(false);
  const configRef = useRef(null);
  const autojoinDoneRef = useRef(false);
  const toastTimer = useRef(null);
  const joinRef = useRef(null);

  roomRef.current = room;
  chatOpenRef.current = chatOpen;
  configRef.current = config;

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);

  const setGuestName = (v) => {
    setGuestNameState(v);
    localStorage.setItem(GUEST_NAME_KEY, v);
  };

  useEffect(() => {
    initTelegram();
    setHasInitData(Boolean(initData()));
    let cancelled = false;
    fetch("/config")
      .then((r) => r.json())
      .then((cfg) => {
        if (!cancelled) setConfig(cfg);
      })
      .catch(() => {
        if (!cancelled) {
          setConfig({ authRequired: false, botUsername: "", appName: "", iceServers: [], minPlayers: 3, maxPlayers: 12 });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Socket event wiring once
  useEffect(() => {
    const onState = (state) => {
      setRoom(state);
      if (state?.id) {
        roomIdRef.current = state.id;
        sessionStorage.setItem(ROOM_KEY, state.id);
      }
    };
    const onChat = (msg) => {
      if (!msg) return;
      setRoom((r) => {
        if (!r) return r;
        if (r.chat.some((m) => m.id === msg.id)) return r;
        return { ...r, chat: [...r.chat, msg] };
      });
      if (!msg.system && msg.playerId !== roomRef.current?.viewerId && !chatOpenRef.current) {
        setUnread((u) => u + 1);
      }
    };
    const onVoiceState = ({ participants } = {}) => {
      const list = Array.isArray(participants) ? participants : [];
      setRoom((r) => (r ? { ...r, voice: list } : r));
      const ids = list.map((p) => (typeof p === "string" ? p : p.id));
      voiceRef.current?.sync?.(ids);
    };
    socket.on("room:state", onState);
    socket.on("chat:message", onChat);
    socket.on("voice:state", onVoiceState);
    return () => {
      socket.off("room:state", onState);
      socket.off("chat:message", onChat);
      socket.off("voice:state", onVoiceState);
    };
  }, []);

  const joinRoom = useCallback(
    async (rawCode, opts = {}) => {
      const code = cleanCode(rawCode);
      if (code.length < 4) {
        if (!opts.silent) showToast("Xona kodini kiriting (4-6 belgi).");
        return false;
      }
      const res = await emitAck("room:join", { ...buildPayload(), roomId: code });
      if (!res.ok) {
        if (res.error === "ROOM_NOT_FOUND") {
          if (sessionStorage.getItem(ROOM_KEY) === code) sessionStorage.removeItem(ROOM_KEY);
          if (roomIdRef.current === code) roomIdRef.current = null;
        }
        if (!opts.silent) showToast(errorText(res.error));
        return false;
      }
      roomIdRef.current = res.roomId;
      sessionStorage.setItem(ROOM_KEY, res.roomId);
      return true;
    },
    [showToast]
  );
  joinRef.current = joinRoom;

  // Reconnect handling
  useEffect(() => {
    const onConnect = () => {
      const id = roomIdRef.current;
      if (id) joinRef.current?.(id, { silent: true });
    };
    const onDisconnect = () => {
      if (voiceRef.current?.joined) {
        voiceRef.current.leave(false);
        setVoice({ joined: false, muted: false, busy: false });
      }
    };
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    if (socket.connected) onConnect();
    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, []);

  // Auto-join from Telegram start_param / URL ?room= / saved session
  useEffect(() => {
    if (!config || autojoinDoneRef.current) return;
    autojoinDoneRef.current = true;
    const saved = sessionStorage.getItem(ROOM_KEY);
    if (saved && !roomIdRef.current) roomIdRef.current = saved;

    const sp = cleanCode(startParam());
    const urlRoom = cleanCode(new URLSearchParams(location.search).get("room"));
    const wanted = (sp.length >= 4 && sp) || (urlRoom.length >= 4 && urlRoom) || "";
    if (wanted) {
      joinRef.current?.(wanted, { silent: false });
    } else if (saved) {
      joinRef.current?.(saved, { silent: true });
    }
  }, [config]);

  const createRoom = async () => {
    if (busy) return;
    setBusy(true);
    const res = await emitAck("room:create", { ...buildPayload(), maxPlayers: configRef.current?.maxPlayers || 12 });
    setBusy(false);
    if (!res.ok) return showToast(errorText(res.error));
    roomIdRef.current = res.roomId;
    sessionStorage.setItem(ROOM_KEY, res.roomId);
  };

  const leaveRoom = async () => {
    if (voiceRef.current?.joined) {
      voiceRef.current.leave();
      setVoice({ joined: false, muted: false, busy: false });
    }
    await emitAck("room:leave", {});
    roomIdRef.current = null;
    sessionStorage.removeItem(ROOM_KEY);
    setRoom(null);
    setChatOpen(false);
    setUnread(0);
  };

  const act = useCallback(
    async (event, payload) => {
      const res = await emitAck(event, payload);
      if (!res.ok) showToast(errorText(res.error));
      return res;
    },
    [showToast]
  );

  const openChat = () => {
    setChatOpen(true);
    setUnread(0);
  };

  const sendChat = async (text) => {
    const res = await emitAck("chat:send", { text });
    if (!res.ok) showToast(errorText(res.error));
  };

  const toggleVoice = async () => {
    if (!room) return;
    if (voice.joined) {
      voiceRef.current?.leave();
      setVoice({ joined: false, muted: false, busy: false });
      return;
    }
    if (voice.busy) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast("Bu qurilmada mikrofon ochib bo'lmaydi.");
      return;
    }
    setVoice((v) => ({ ...v, busy: true }));
    try {
      if (!voiceRef.current) voiceRef.current = new VoiceChat(socket, config?.iceServers || []);
      await voiceRef.current.join();
      setVoice({ joined: true, muted: false, busy: false });
      showToast("Ovozli chatga ulandingiz.");
    } catch (err) {
      setVoice({ joined: false, muted: false, busy: false });
      const name = err?.name || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        showToast("Mikrofon ruxsati berilmadi. Telegram ruxsatini yoqing.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        showToast("Mikrofon topilmadi.");
      } else if (name === "NotReadableError") {
        showToast("Mikrofon boshqa ilovada band.");
      } else {
        showToast("Ovozli chatga ulanib bo'lmadi. Qayta urinib ko'ring.");
      }
    }
  };

  const toggleMute = () => {
    const v = voiceRef.current;
    if (!v?.joined) return;
    const next = !voice.muted;
    v.setMuted(next);
    setVoice((s) => ({ ...s, muted: next }));
  };

  if (!config) {
    return (
      <div className="center-screen">
        <img src={logoMark} alt="" className="loader-logo" draggable={false} />
        <span>Yuklanmoqda...</span>
      </div>
    );
  }

  const authWarning =
    config.authRequired && !hasInitData
      ? "Diqqat: bu Mini App Telegram ichida ochilishi kerak. Hozir sinov (mehmon) rejimida ko'rinishi mumkin, lekin server sizni qabul qilmasligi mumkin."
      : "";

  return (
    <>
      {!room ? (
        <Home
          config={config}
          showNameInput={!config.authRequired}
          guestName={guestName}
          setGuestName={setGuestName}
          onCreate={createRoom}
          onJoin={(code) => joinRoom(code, { silent: false })}
          busy={busy}
          authWarning={authWarning}
        />
      ) : room.phase === "lobby" ? (
        <Lobby
          room={room}
          config={config}
          onStart={() => act("room:start")}
          onLeave={leaveRoom}
          onOpenChat={openChat}
          unread={unread}
          voice={voice}
          onToggleVoice={toggleVoice}
          onToggleMute={toggleMute}
          onCopied={showToast}
        />
      ) : (
        <Game
          room={room}
          onPlay={(cardId) => act("game:play", { cardId })}
          onToVote={() => act("game:toVote")}
          onVote={(targetId) => act("vote:cast", { targetId })}
          onForceVoteEnd={() => act("vote:forceEnd")}
          onRematch={() => act("room:rematch")}
          onOpenChat={openChat}
          unread={unread}
          onLeave={leaveRoom}
          voice={voice}
          onToggleVoice={toggleVoice}
          onToggleMute={toggleMute}
        />
      )}

      {room && chatOpen && <ChatPanel room={room} onSend={sendChat} onClose={() => setChatOpen(false)} />}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
