import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  KeyRound,
  Plus,
  Radar,
  ShieldAlert,
  User,
} from "lucide-react";
import logoFull from "../assets/logo-full.webp";

export default function Home({ config, showNameInput, guestName, setGuestName, onCreate, onJoin, busy, authWarning, initialCode }) {
  const [code, setCode] = useState(initialCode || "");
  const min = config?.minPlayers || 3;

  return (
    <div className="screen home">
      <div className="home-wrap">
        <div className="hero">
          <h1 className="hero-logo">
            <img src={logoFull} alt="Dunker" draggable={false} />
          </h1>
          <div className="hero-kicker">Bunker o'yini · {min}–{config?.maxPlayers || 12} kishi</div>
          <p className="hero-sub">Falokat sodir bo'ldi. Bunkerda joy cheklangan. Kim omon qolishga loyiq?</p>
        </div>

        {authWarning && (
          <div className="notice warn">
            <ShieldAlert size={17} />
            <span>{authWarning}</span>
          </div>
        )}

        <div className="panel home-panel">
          {showNameInput && (
            <label className="field">
              <span className="field-label">
                <User size={13} /> Ismingiz
              </span>
              <input
                className="input"
                name="playerName"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="Masalan: Bek"
                maxLength={20}
              />
            </label>
          )}

          <button className="btn big accent block" disabled={busy} onClick={onCreate}>
            <Plus size={20} strokeWidth={2.6} />
            Yangi xona yaratish
          </button>

          <div className="or">
            <span>yoki kod bilan kiring</span>
          </div>

          <div className="join-row">
            <div className="code-field">
              <KeyRound size={16} className="code-ico" />
              <input
                className="input code-input"
                name="roomCode"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
                placeholder="XONA KODI"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                aria-label="Xona kodi"
              />
            </div>
            <button className="btn join-btn" disabled={busy || code.length < 4} onClick={() => onJoin(code)}>
              Kirish
              <ArrowRight size={17} strokeWidth={2.4} />
            </button>
          </div>
        </div>

        <details className="brief panel">
          <summary>
            <span className="brief-title">
              <BookOpen size={17} strokeWidth={2.2} />
              Qanday o'ynaladi?
            </span>
            <ChevronDown size={17} className="chev" />
          </summary>
          <ol className="steps">
            <li>
              <b>Falokat.</b> Voqea e'lon qilinadi va bunker sig'imi ma'lum bo'ladi.
            </li>
            <li>
              <b>Kartalar.</b> Har bir o'yinchiga 8 ta karta beriladi: kasb, xarakter, biologiya, sog'liq, fobiya,
              faktlar, xobbi, bagaj.
            </li>
            <li>
              <b>Tanlov.</b> Har turda har bir o'yinchi bitta kartasini stolga tashlaydi.
            </li>
            <li>
              <b>Stol.</b> Tashlangan kartalar stolda yopiq ko'rinadi — ochish uchun o'yinchi avatarini bosing.
            </li>
            <li>
              <b>Muhokama va ovoz.</b> Chatda va ovozda kelishing, so'ng ovoz bering — ko'p ovoz olgan o'yinchi
              bunkerdan chiqariladi.
            </li>
            <li>
              <b>G'alaba.</b> Bu jarayon bunker sig'imi qolguncha davom etadi. Omon qolganlar yutadi!
            </li>
          </ol>
          <p className="hint">
            Do'stlarni taklif qilish uchun xonaga kirib «Ulashish» tugmasini bosing — havola orqali ular to'g'ridan-to'g'ri
            o'yinga qo'shiladi. Kamida {min} o'yinchi kerak.
          </p>
        </details>

        <div className="credit">
          <Radar size={12} /> Karta belgilari: game-icons.net (CC BY 3.0)
        </div>
      </div>
    </div>
  );
}
