import Glyph, { cardGlyph, catGlyph } from "./Glyph.jsx";

function lenClass(value) {
  const n = String(value || "").length;
  if (n <= 8) return "v-s";
  if (n <= 11) return "v-m";
  if (n <= 17) return "v-l";
  return "v-xl";
}

export default function CardView({ card, size = "md", selected = false, onClick, disabled = false }) {
  const mini = size === "mini";
  const Tag = onClick ? "button" : "div";
  const glyphName = cardGlyph(card);
  const catName = card.label;
  const className =
    "gcard cat-" +
    card.cat +
    " size-" +
    size +
    (selected ? " selected" : "") +
    (onClick ? " tappable" : "");

  return (
    <Tag
      type={onClick ? "button" : undefined}
      className={className}
      onClick={onClick}
      disabled={onClick ? disabled : undefined}
      aria-label={mini ? `${catName}: ${card.value}` : undefined}
      aria-pressed={onClick ? selected : undefined}
    >
      <span className="gcard-frame">
        <span className={"gcard-art" + (mini ? " mini-art" : "")}>
          {!mini && <span className="gcard-blob" />}
          <Glyph name={glyphName} className="gcard-glyph" />
          {!mini && (
            <span className="gcard-tag">
              <Glyph name={catGlyph(card.cat)} className="gcard-tag-ico" />
              {catName}
            </span>
          )}
          {!mini && <Glyph name={catGlyph(card.cat)} className="gcard-mark" />}
          {!mini && <span className="gcard-shine" />}
        </span>
        {!mini && <span className={"gcard-value " + lenClass(card.value)}>{card.value}</span>}
      </span>
    </Tag>
  );
}
