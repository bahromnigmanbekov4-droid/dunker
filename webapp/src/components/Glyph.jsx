import { GLYPHS, CARD_ART, EVENT_ART, CAT_ART, BIO_RULES, EMBLEM } from "../art/glyphs.js";

export default function Glyph({ name, className = "", style }) {
  const g = GLYPHS[name];
  if (!g) return null;
  return (
    <svg
      className={"glyph " + className}
      style={style}
      viewBox={`${g.l || 0} ${g.t || 0} ${g.w} ${g.h}`}
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: g.b }}
    />
  );
}

// Picks the illustration for a dealt card (biology cards use custom portraits).
export function cardGlyph(card) {
  if (card.cat === "biology") {
    const v = String(card.value || "");
    const isF = /ayol/i.test(v);
    const m = v.match(/(\d+)/);
    const age = m ? Number(m[1]) : 30;
    const band = age < BIO_RULES.bands[0] ? 0 : age < BIO_RULES.bands[1] ? 1 : 2;
    return BIO_RULES.ids[isF ? "f" : "m"][band];
  }
  return CARD_ART[card.cat]?.[card.value] || CAT_ART[card.cat] || EMBLEM;
}

export function eventGlyph(event) {
  return EVENT_ART[event?.id] || EMBLEM;
}

export function catGlyph(cat) {
  return CAT_ART[cat] || EMBLEM;
}

export { EMBLEM };
