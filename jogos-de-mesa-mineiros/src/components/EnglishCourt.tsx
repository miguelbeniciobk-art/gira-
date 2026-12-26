import { memo, useId, type ReactNode } from 'react';

const INK = '#141414';
const RED = '#a8321f';
const GOLD = '#f0cd63';
const BLUE = '#5ba7d6';
const ORANGE = '#e2793a';
const line = { stroke: INK, strokeWidth: 1.4, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
const thin = { fill: 'none', stroke: INK, strokeWidth: 0.9, strokeLinecap: 'round' } as const;

const Hand = ({ x, y, flip }: { x: number; y: number; flip?: boolean }) => (
  <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
    <path d="M-6 9C-8 2-6-5 0-6 6-6 8-2 7 3L4 10Z" fill="#fff" {...line} />
    <path d="M-5-1H5M-6 2H6M-5 5H5" {...thin} />
  </g>
);

/** Olhos, nariz e boca de frente, com o rosto centrado em (50, -66). */
const Front = () => (
  <>
    <path d="M41-71Q44-74 48-71M52-71Q56-74 59-71" {...thin} strokeWidth="1.3" />
    <path d="M41-67Q44.500-70 48-67 44.500-65 41-67ZM52-67Q55.500-70 59-67 55.500-65 52-67Z" {...thin} />
    <circle cx="44.500" cy="-67.300" r="1.300" fill={INK} /><circle cx="55.500" cy="-67.300" r="1.300" fill={INK} />
    <path d="M50-68 48-60H51.500" {...thin} />
  </>
);

const dots = (points: number[][], fill: string) => points.map(([x, y], i) => (
  i % 2 ? <path key={i} d={`M${x} ${y - 3}l2.200 3-2.200 3-2.200-3Z`} fill={fill} /> : <circle key={i} cx={x} cy={y} r="2.300" fill="none" stroke={fill} strokeWidth="1.500" />
));

function King() {
  return (
    <>
      <path d="M83-92 87-97 91-92V-38H83Z" fill="#fff" {...line} />
      <path d="M87-90V-40M83-86H87M83-80H87M83-74H87M83-68H87M83-62H87M83-56H87" {...thin} />
      <path d="M-4 4V-24C4-40 22-46 36-48H64C78-46 96-40 104-24V4Z" fill={INK} {...line} />
      {dots([[8, -20], [15, -29], [20, -14], [9, -7], [23, -34], [24, -4], [80, -18], [92, -16], [76, -32], [87, -6], [98, -24], [77, -5]], GOLD)}
      <path d="M24-47 38 0H62L76-47Z" fill={BLUE} {...line} />
      <path d="M29-47 41 0H59L71-47Z" fill={GOLD} {...line} />
      <path d="M33-34Q50-24 67-34M36-24Q50-16 64-24" {...thin} />
      <path d="M50-28 54-22 50-16 46-22Z" fill={INK} />
      <path d="M50-14 61 0 50 14 39 0Z" fill={RED} {...line} />
      <path d="M50-7 55 0 50 7 45 0Z" fill={GOLD} {...line} />
      <path d="M30-49C36-37 64-37 70-49L64-54H36Z" fill={RED} {...line} />
      <path d="M33-82C27-74 34-68 28-61 24-54 31-49 36-53H64C69-49 76-54 72-61 66-68 73-74 67-82Z" fill="#fff" {...line} />
      <path d="M34-78C31-71 36-65 32-57M66-78C69-71 64-65 68-57M37-78C35-70 38-63 35-55M63-78C65-70 62-63 65-55" {...thin} />
      <path d="M38-82V-66C38-54 43-47 50-45 57-47 62-54 62-66V-82Z" fill="#fff" {...line} />
      <Front />
      <path d="M42-58C46-61 49-59 50-58 51-59 54-61 58-58M46-55H54M43-55C44-50 47-47 50-46M57-55C56-50 53-47 50-46M50-53V-47" {...thin} strokeWidth="1.200" />
      <path d="M31-82 27-97H73L69-82Z" fill={GOLD} {...line} />
      <path d="M31-82 30-86H70L69-82Z" fill={INK} />
      {[36, 45, 55, 64].map((x) => <path key={x} d={`M${x}-95l3 3.500-3 3.500-3-3.500Z`} fill={RED} />)}
      <path d="M77-37H97" {...line} strokeWidth="4.600" /><path d="M77-37H97" stroke={GOLD} strokeWidth="2" strokeLinecap="round" />
      <Hand x={87} y={-27} flip />
    </>
  );
}

function Queen() {
  return (
    <>
      <path d="M27-94C16-76 18-56 27-42H73C82-56 84-76 73-94Z" fill={BLUE} {...line} />
      <path d="M31-90C22-74 24-58 32-44M69-90C78-74 76-58 68-44" {...thin} stroke="#fff" strokeWidth="2" />
      <path d="M-4 4V-22C4-36 20-42 34-45H66C80-42 96-36 104-22V4Z" fill={GOLD} {...line} />
      <path d="M-4 4V-20L8-31 18 4Z" fill={BLUE} {...line} />
      <path d="M20-40 30 4H42L34-45Z" fill={INK} {...line} />
      <path d="M80-40 70 4H58L66-45Z" fill={INK} {...line} />
      <path d="M104 4V-20L92-31 82 4Z" fill={ORANGE} {...line} />
      <path d="M34-45 42 4H58L66-45Z" fill={RED} {...line} />
      <path d="M42-30 50-24 58-30M42-21 50-15 58-21M43-12 50-6 57-12" fill="none" stroke="#fff" strokeWidth="3" />
      {dots([[27, -28], [31, -18], [33, -7]], '#fff')}{dots([[73, -28], [69, -18], [67, -7]], '#fff')}
      {dots([[5, -14], [14, -24], [8, -4]], INK)}{dots([[95, -14], [86, -24], [92, -4]], INK)}
      <path d="M36-88C30-78 32-62 37-56H63C68-62 70-78 64-88Z" fill={GOLD} {...line} />
      <path d="M44-60H56V-46H44Z" fill="#fff" {...line} />
      <path d="M38-80C38-60 43-54 50-52 57-54 62-60 62-80 57-85 43-85 38-80Z" fill="#fff" {...line} />
      <path d="M38-78C42-85 48-84 50-86 52-84 58-85 62-78" fill="none" {...line} stroke={GOLD} strokeWidth="3" />
      <Front />
      <path d="M46.500-57Q50-59.500 53.500-57 50-54.500 46.500-57Z" fill={RED} />
      {[-64, -48, -32, -16, 0, 16, 32, 48, 64].map((a) => <path key={a} d="M-3.600 14Q-5 24 0 25 5 24 3.600 14Z" transform={`translate(50 -60) rotate(${a})`} fill="#fff" {...line} />)}
      <path d="M36-54Q50-40 64-54" fill="none" stroke={INK} strokeWidth="5" /><path d="M36-54Q50-40 64-54" fill="none" stroke={RED} strokeWidth="2.800" />
      <path d="M34-84 30-97H70L66-84Q50-90 34-84Z" fill={GOLD} {...line} />
      {[39, 50, 61].map((x) => <circle key={x} cx={x} cy="-92" r="2.400" fill={RED} {...line} strokeWidth="1" />)}
      <path d="M12-28C12-38 13-42 14-46" fill="none" {...line} strokeWidth="2" />
      {[0, 90, 180, 270].map((a) => <circle key={a} cx="14" cy="-57" r="4" transform={`rotate(${a} 14 -52)`} fill={GOLD} {...line} />)}
      <circle cx="14" cy="-52" r="2.200" fill={RED} />
      <Hand x={12} y={-26} />
    </>
  );
}

function Jack() {
  return (
    <>
      <path d="M88-70V4" stroke={INK} strokeWidth="5" /><path d="M88-70V4" stroke={GOLD} strokeWidth="2.400" />
      <path d="M88-96C97-86 97-78 88-68 79-78 79-86 88-96Z" fill={GOLD} {...line} /><path d="M88-90V-70" {...thin} />
      <path d="M-4 4V-22C4-37 20-43 34-46H66C80-43 96-37 104-22V4Z" fill={INK} {...line} />
      {[8, 16].map((x) => <path key={x} d={`M${x}-28V2`} stroke={x === 8 ? GOLD : RED} strokeWidth="2.600" strokeDasharray={x === 8 ? '4 2' : undefined} />)}
      {[80, 97].map((x) => <path key={x} d={`M${x}-28V2`} stroke={x === 80 ? RED : GOLD} strokeWidth="2.600" strokeDasharray={x === 97 ? '4 2' : undefined} />)}
      <path d="M36-46 50-6 64-46Z" fill={RED} {...line} />
      <path d="M43-46 50-16 57-46Z" fill={GOLD} {...line} />
      <path d="M50-42V-22" {...thin} />
      <path d="M24-44 60 4M76-44 40 4" stroke={INK} strokeWidth="9" /><path d="M24-44 60 4M76-44 40 4" stroke="#fff" strokeWidth="6.600" />
      <path d="M24-44 60 4M76-44 40 4" stroke={RED} strokeWidth="6" strokeDasharray="3 3" />
      <path d="M32-48C38-38 62-38 68-48L62-54H40Z" fill={RED} {...line} />
      <path d="M50-84C66-88 76-78 74-64 73-54 64-48 58-53 54-60 58-70 52-76Z" fill={GOLD} {...line} />
      <path d="M57-81C67-79 71-70 68-59M55-78C63-74 65-66 63-56" {...thin} /><path d="M64-56A5 5 0 1 0 70-61" {...thin} strokeWidth="1.300" />
      <path d="M38-84C37-78 37-74 36-71L31-63 36-61 35-58 37-56 36-52C39-49 45-49 48-52L50-46H60C56-56 60-68 56-84Z" fill="#fff" {...line} />
      <path d="M38-73Q42-76 46-73M39-69Q42-72 45-69 42-67 39-69" {...thin} strokeWidth="1.200" /><circle cx="41.500" cy="-69.300" r="1.200" fill={INK} />
      <path d="M36-57 41-58" {...line} stroke={RED} strokeWidth="1.800" />
      <path d="M32-82 28-97H72L68-82Q50-87 32-82Z" fill={RED} {...line} />
      <path d="M32-82 31-86Q50-91 69-86L68-82Q50-87 32-82Z" fill={INK} />
      {[38, 50, 62].map((x) => <path key={x} d={`M${x}-96l2.600 3-2.600 3-2.600-3Z`} fill={INK} />)}
      <path d="M4-46C10-52 14-46 24-55 24-46 18-41 11-41Z" fill={GOLD} {...line} />
      <Hand x={12} y={-32} />
    </>
  );
}

/** Figuras no padrão inglês antigo, em desenho próprio: traço preto, rosto branco e roupa em quatro cores. */
export const EnglishCourt = memo(function EnglishCourt({ rank, w, h, suit }: { rank: number; w: number; h: number; suit: string }) {
  const id = useId();
  const box = { x: w * 0.21, y: h * 0.07, width: w * 0.58, height: h * 0.86 };
  const half: ReactNode = (
    <>
      {rank === 13 ? <King /> : rank === 12 ? <Queen /> : <Jack />}
      <path d={suit} fill="currentColor" stroke="#fff" strokeWidth="7" style={{ paintOrder: 'stroke' }} transform="translate(3 -95) scale(.23)" />
    </>
  );
  return (
    <g>
      <clipPath id={`${id}b`}><rect {...box} /></clipPath>
      <clipPath id={id}><rect x="-5" y="-110" width="110" height="110.300" /></clipPath>
      <rect {...box} fill="#fff" />
      <g clipPath={`url(#${id}b)`}>
        <g transform={`translate(${box.x} ${h / 2}) scale(${box.width / 100})`}>
          <g clipPath={`url(#${id})`}>{half}</g>
          <g transform="rotate(180 50 0)"><g clipPath={`url(#${id})`}>{half}</g></g>
        </g>
      </g>
      <rect {...box} fill="none" stroke={INK} strokeWidth=".45" />
    </g>
  );
});

/** Coringa do mesmo baralho, num quadro de 100 × 120. */
export const EnglishJoker = () => (
  <g>
    <path d="M30 52C18 30 8 34 4 44 2 22 26 12 42 34Z" fill={BLUE} {...line} />
    <path d="M70 52C82 30 92 34 96 44 98 22 74 12 58 34Z" fill={RED} {...line} />
    <path d="M32 52C32 30 40 16 50 6 60 16 68 30 68 52Z" fill={GOLD} {...line} />
    {[[4, 47], [96, 47], [50, 5]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4" fill={x === 50 ? RED : GOLD} {...line} />)}
    <path d="M16 92 24 82 34 78H66L76 82 84 92 78 106 68 98 60 114 50 100 40 114 32 98 22 106Z" fill={BLUE} {...line} />
    <path d="M27 88 32 97 38 88 44 98 50 88 56 98 62 88 68 97 73 88" fill="none" stroke={GOLD} strokeWidth="2.600" />
    <path d="M31 52C30 74 39 86 50 88 61 86 70 74 69 52Z" fill="#fff" {...line} />
    <path d="M29 52Q50 42 71 52L69 58Q50 49 31 58Z" fill={INK} />
    <path d="M36 61Q40 57 44 61M56 61Q60 57 64 61" {...thin} strokeWidth="1.500" />
    <circle cx="40" cy="65" r="2" fill={INK} /><circle cx="60" cy="65" r="2" fill={INK} />
    <circle cx="50" cy="70" r="3.400" fill={RED} {...line} />
    <path d="M38 74Q50 86 62 74 50 79 38 74Z" fill={RED} {...line} />
  </g>
);
