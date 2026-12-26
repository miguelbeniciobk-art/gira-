import { memo, useId } from 'react';
import { CARD_SIZE, presetById, type BackPattern } from '../data/copagPresets';
import { CourtFigure } from './CourtFigure';
import { EnglishCourt, EnglishJoker } from './EnglishCourt';
import { cardLabel, isRed, rankLabel } from '../engine/deck';
import type { Card } from '../engine/types';

const SUIT_PATH = {
  S: 'M50 6C38 30 10 42 10 66c0 14 10 23 22 23 6 0 11-2 14-6-1 7-4 12-9 16h26c-5-4-8-9-9-16 3 4 8 6 14 6 12 0 22-9 22-23C90 42 62 30 50 6z',
  H: 'M50 94C28 72 6 56 6 33 6 18 17 8 29 8c10 0 17 6 21 14 4-8 11-14 21-14 12 0 23 10 23 25 0 23-22 39-44 61z',
  D: 'M50 4c10 18 22 33 36 46-14 13-26 28-36 46C40 78 28 63 14 50 28 37 40 22 50 4z',
  C: 'M50 6c-13 0-22 9-22 21 0 6 2 11 6 15-3-1-6-2-9-2C13 40 5 49 5 60s9 21 21 21c8 0 15-4 19-11 0 12-4 21-10 27h30c-6-6-10-15-10-27 4 7 11 11 19 11 12 0 21-10 21-21s-8-20-20-20c-3 0-6 1-9 2 4-4 6-9 6-15 0-12-9-21-22-21z',
} as const;

/** Pontos do baralho inglês, em fração da carta. Os da metade de baixo ficam de cabeça para baixo. */
const L = 0.34;
const R = 0.66;
const FOUR = [[L, 0.18], [R, 0.18], [L, 0.82], [R, 0.82]];
const SIX = [...FOUR, [L, 0.5], [R, 0.5]];
const EIGHT = [...FOUR, [L, 0.393], [R, 0.393], [L, 0.607], [R, 0.607]];
const PIPS: number[][][] = [
  [], [[0.5, 0.5]], [[0.5, 0.18], [0.5, 0.82]], [[0.5, 0.18], [0.5, 0.5], [0.5, 0.82]], FOUR, [...FOUR, [0.5, 0.5]],
  SIX, [...SIX, [0.5, 0.34]], [...SIX, [0.5, 0.34], [0.5, 0.66]], [...EIGHT, [0.5, 0.5]], [...EIGHT, [0.5, 0.287], [0.5, 0.713]],
];

function PatternArt({ kind, ink }: { kind: BackPattern; ink: string }) {
  const line = { fill: 'none', stroke: ink, strokeWidth: 1.4 };
  switch (kind) {
    case 'trelica':
      return <><path d="M0 6 6 0 12 6 6 12Z" {...line} /><circle cx="6" cy="6" r="1.5" fill={ink} /><circle cx="0" cy="0" r="1" fill={ink} /><circle cx="12" cy="12" r="1" fill={ink} /></>;
    case 'losango':
      return <><path d="M6 0 12 6 6 12 0 6Z" fill={ink} opacity=".9" /><path d="M6 3 9 6 6 9 3 6Z" fill="#c9302c" /></>;
    case 'folhas':
      return <><path d="M0 12C0 5 5 0 12 0c0 7-5 12-12 12Z" fill={ink} opacity=".85" /><path d="M0 12 12 0" {...line} stroke="#0f6a5b" strokeWidth="1" /></>;
    case 'listras':
      return <path d="M0 12 12 0M-3 3 3-3M9 15l6-6" {...line} strokeWidth="2.4" />;
    case 'ondas':
      return <><path d="M0 4c3-4 9 4 12 0M0 10c3-4 9 4 12 0" {...line} strokeWidth="1.8" /></>;
    case 'ladrilho':
      return <><path d="M6 0a6 6 0 0 0 6 6 6 6 0 0 0-6 6 6 6 0 0 0-6-6 6 6 0 0 0 6-6Z" fill={ink} /><circle cx="6" cy="6" r="1.7" fill="#fff3d6" /><circle cx="0" cy="0" r="1.8" fill="#1f6d5b" /><circle cx="12" cy="0" r="1.8" fill="#1f6d5b" /><circle cx="0" cy="12" r="1.8" fill="#1f6d5b" /><circle cx="12" cy="12" r="1.8" fill="#1f6d5b" /></>;
  }
}

export const CardBack = memo(function CardBack({ styleId, className = '' }: { styleId: string | undefined; className?: string }) {
  const p = presetById(styleId);
  const id = useId();
  const { w, h } = CARD_SIZE;
  return (
    <div className={`card back ${className}`} style={{ background: p.back.edge }} aria-hidden="true">
      <svg viewBox={`0 0 ${w} ${h}`}>
        <defs>
          <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse" x={(w % 12) / 2} y={(h % 12) / 2} patternTransform="scale(.8)">
            <PatternArt kind={p.back.pattern} ink={p.back.ink} />
          </pattern>
        </defs>
        <rect x="3.5" y="3.5" width={w - 7} height={h - 7} rx="2.5" fill={p.back.base} />
        <rect x="6" y="6" width={w - 12} height={h - 12} fill={`url(#${id})`} />
        <rect x="6" y="6" width={w - 12} height={h - 12} rx="1" fill="none" stroke={p.back.ink} strokeWidth=".9" />
      </svg>
    </div>
  );
});

/** Tudo em SVG, sem unidades modernas de CSS: a carta sai igual também em WebView antigo. */
export const CardFace = memo(function CardFace({ card, styleId, className = '' }: { card: Card; styleId: string | undefined; className?: string }) {
  const { w, h } = CARD_SIZE;
  const f = presetById(styleId).face;
  const court = card.rank > 10;
  const size = f.index * w * (card.rank === 10 ? 0.8 : court ? 0.78 : 0.92);
  const mid = (f.english ? (card.rank === 10 ? 0.13 : 0.115) : card.rank === 10 ? 0.2 : court ? 0.14 : 0.17) * w;
  const base = 0.045 * w + 0.72 * size;
  /** Naipe centrado em (x, y). */
  const mark = (x: number, y: number, side: number) =>
    card.suit !== 'JOKER' && <path d={SUIT_PATH[card.suit]} transform={`translate(${x} ${y}) scale(${side / 100}) translate(-50 -50)`} fill="currentColor" />;
  const corner = (
    <>
      <text x={mid} y={base} textAnchor="middle" fill="currentColor" style={{ fontFamily: f.font, fontWeight: f.weight, fontSize: `${size}px`, letterSpacing: card.rank === 10 ? '-.09em' : '-.05em' }}>{rankLabel(card.rank)}</text>
      {mark(mid, base + w * (f.english ? 0.1 : 0.135), w * (f.english ? 0.13 : 0.18))}
    </>
  );
  /** Só o Ás de copas tem o naipe grande no centro; do Ás ao 10, um naipe no canto de baixo. */
  const bigAce = card.rank === 1 && card.suit === 'H';
  return (
    <div className={`card face ${f.finish} ${className}`} style={{ backgroundColor: f.paper, color: isRed(card) ? f.red : f.black }} role="img" aria-label={cardLabel(card)}>
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        {card.suit === 'JOKER' && f.english ? (
          <>
            <g transform={`translate(${w * 0.14} ${h * 0.16}) scale(${(w * 0.72) / 100})`}><EnglishJoker /></g>
            <text x={w / 2} y={h - 8} textAnchor="middle" fill="currentColor" style={{ fontFamily: f.font, fontWeight: 700, fontSize: `${w * 0.17}px` }}>Coringa</text>
          </>
        ) : card.suit === 'JOKER' ? (
          <>
            <g transform={`translate(${w * 0.12} ${h * 0.2}) scale(${(w * 0.76) / 100})`}>
              <path d="M18 70C14 40 6 32 8 22c10 2 18 10 24 22C36 26 42 12 50 6c8 6 14 20 18 38 6-12 14-20 24-22 2 10-6 18-10 48Z" fill={f.red} />
              <path d="M50 6c8 6 14 20 18 38 6-12 14-20 24-22 2 10-6 18-10 48H50Z" fill={f.black} />
              <rect x="16" y="72" width="68" height="13" rx="4" fill="#e6a417" />
            </g>
            <text x={w / 2} y={h - 7} textAnchor="middle" fill="currentColor" style={{ font: `700 ${w * 0.22}px 'Barlow Condensed', sans-serif` }}>Coringa</text>
          </>
        ) : (
          <>
            {corner}
            {(court || bigAce || f.english) && <g transform={`rotate(180 ${w / 2} ${h / 2})`}>{corner}</g>}
            {f.english ? (
              court ? <EnglishCourt rank={card.rank} w={w} h={h} suit={SUIT_PATH[card.suit]} /> : PIPS[card.rank].map(([x, y]) => (
                <g key={`${x} ${y}`} transform={y > 0.5 ? `rotate(180 ${x * w} ${y * h})` : undefined}>{mark(x * w, y * h, w * (card.rank === 1 ? 0.4 : 0.185))}</g>
              ))
            ) : bigAce ? mark(w / 2, h / 2, w * 0.7)
              : court ? <CourtFigure rank={card.rank} red={isRed(card)} w={w} h={h} suit={SUIT_PATH[card.suit]} />
              : mark(w * 0.69, h - w * 0.33, w * 0.46)}
          </>
        )}
      </svg>
    </div>
  );
});
