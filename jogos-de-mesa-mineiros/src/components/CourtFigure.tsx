import { memo, useId } from 'react';

const INK = '#1b2333';
const SKIN = '#f4cfa8';
const GOLD = '#ecab1e';

/**
 * Valete, dama e rei em desenho próprio. Cada metade é um busto sobre a linha
 * y = 0; a outra é a mesma, de cabeça para baixo, como nos baralhos de mesa.
 */
function Bust({ rank, red }: { rank: number; red: boolean }) {
  const robe = red ? '#c4161f' : '#1f3f8c';
  const lining = red ? '#1f3f8c' : '#c4161f';
  const line = { stroke: INK, strokeWidth: 2.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  const hair = rank === 13 ? '#6b4a2f' : rank === 12 ? '#3a2418' : '#d98f2b';
  return (
    <g>
      {rank === 13 && <><path d="M86-116 91-104V-30H81V-104Z" fill="#dfe6ee" {...line} /><path d="M73-38H99" {...line} strokeWidth="6" /></>}
      {rank === 11 && <><path d="M88-104V0" {...line} stroke="#8a5a2b" strokeWidth="5" /><path d="M88-124 99-100 88-90 77-100Z" fill="#dfe6ee" {...line} /></>}
      {rank === 12 && <path d="M27-90C14-60 18-40 24-30H76C82-40 86-60 73-90Z" fill={hair} {...line} />}
      {rank === 11 && <path d="M31-92C26-74 27-62 31-55H69C73-62 74-74 69-92Z" fill={hair} {...line} />}
      <path d="M-4 4V-26C2-44 20-50 36-54H64C80-50 98-44 104-26V4Z" fill={robe} {...line} />
      {[[10, -26], [24, -34], [12, -10], [27, -16], [90, -26], [76, -34], [88, -10], [73, -16]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y - 5}l4 5-4 5-4-5Z`} fill={GOLD} />)}
      <path d="M34-54 50-18 66-54Z" fill={rank === 12 ? SKIN : lining} {...line} />
      <path d="M22-49 42-2M78-49 58-2" {...line} stroke={GOLD} strokeWidth="6" />
      <path d="M43-62H57V-46L50-38 43-46Z" fill={SKIN} />
      <path d="M33-86C33-62 42-52 50-52S67-62 67-86C67-98 60-102 50-102S33-98 33-86Z" fill={SKIN} {...line} />
      {rank === 13 && (
        <>
          <path d="M32-82C31-52 41-36 50-34 59-36 69-52 68-82 63-70 58-68 50-68S37-70 32-82Z" fill={hair} {...line} />
          <path d="M43-62H57" {...line} stroke="#f0b9a0" strokeWidth="3" />
          <path d="M24-94 19-122 35-109 50-127 65-109 81-122 76-94Z" fill={GOLD} {...line} />
          <path d="M26-97H74" {...line} stroke={robe} strokeWidth="5" />
          <circle cx="50" cy="-110" r="4" fill={robe} />
        </>
      )}
      {rank === 12 && (
        <>
          <path d="M31-84C34-98 44-100 50-96 56-100 66-98 69-84 74-104 62-110 50-110S26-104 31-84Z" fill={hair} {...line} />
          <path d="M30-103 26-122 40-113 50-126 60-113 74-122 70-103C58-109 42-109 30-103Z" fill={GOLD} {...line} />
          <circle cx="50" cy="-113" r="3.5" fill={robe} />
          <path d="M44-62Q50-57 56-62 50-66 44-62Z" fill="#c4161f" />
          <path d="M39-46Q50-34 61-46" fill="none" {...line} stroke={GOLD} strokeWidth="4" />
          <path d="M88-48V-14" {...line} stroke="#2c7a4b" strokeWidth="4" />
          {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx="88" cy="-66" r="7" transform={`rotate(${a} 88 -58)`} fill="#f7f3ea" {...line} strokeWidth="1.6" />)}
          <circle cx="88" cy="-58" r="5" fill={GOLD} />
        </>
      )}
      {rank === 11 && (
        <>
          <path d="M27-91C22-108 38-120 58-116 76-114 79-100 73-91 58-97 42-97 27-91Z" fill={lining} {...line} />
          <path d="M31-101C14-108 10-122 20-128 22-116 32-112 40-109Z" fill={GOLD} {...line} />
          <path d="M45-62Q50-59 55-62" fill="none" {...line} strokeWidth="2.8" />
        </>
      )}
      <path d="M58-100C68-94 68-62 52-52 64-54 69-68 68-86Z" fill="#7a3b1c" opacity=".22" />
      <path d="M38-85Q42-88 46-85M54-85Q58-88 62-85" fill="none" {...line} />
      <circle cx="42.5" cy="-80" r="2.6" fill={INK} /><circle cx="57.5" cy="-80" r="2.6" fill={INK} />
      <path d="M50-80 47.5-71H51.5" fill="none" {...line} strokeWidth="1.8" />
    </g>
  );
}

export const CourtFigure = memo(function CourtFigure({ rank, red, w, h, suit }: { rank: number; red: boolean; w: number; h: number; suit: string }) {
  const id = useId();
  const box = { x: w * 0.275, y: h * 0.055, width: w * 0.45, height: h * 0.89 };
  const scale = box.width / 100;
  const bust = <Bust rank={rank} red={red} />;
  return (
    <g>
      <linearGradient id={`${id}s`}><stop offset="0" stopColor="#3a1c08" stopOpacity=".22" /><stop offset=".3" stopColor="#fff" stopOpacity=".1" /><stop offset=".7" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#3a1c08" stopOpacity=".26" /></linearGradient>
      <clipPath id={id}><rect {...box} rx="1.5" /></clipPath>
      <rect {...box} rx="1.5" fill="#fdf3d9" />
      <g clipPath={`url(#${id})`}>
        <g transform={`translate(${box.x} ${h / 2}) scale(${scale})`}>
          {bust}
          <g transform="rotate(180 50 0)">{bust}</g>
          <path d="M-4 0H104" stroke={GOLD} strokeWidth="9" /><path d="M-4-5H104M-4 5H104" stroke={INK} strokeWidth="1.8" />
        </g>
        <rect {...box} fill={`url(#${id}s)`} />
      </g>
      {[0, 180].map((a) => (
        <path key={a} d={suit} fill="currentColor" transform={`rotate(${a} ${w / 2} ${h / 2}) translate(${box.x + w * 0.025} ${box.y + w * 0.03}) scale(${w * 0.0013})`} />
      ))}
      <rect {...box} rx="1.5" fill="none" stroke={INK} strokeWidth=".7" />
    </g>
  );
});
