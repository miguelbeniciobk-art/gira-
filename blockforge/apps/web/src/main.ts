import {
  blockInfo, BLOCKS, BUILDINGS, createMeta, encodeRLE, fullId, GROUP_NAMES, interpretPrompt, LIBRARY_CATEGORIES, mobNaturalHeight, mobParts, MOBS, POSE_NAMES, SHAPES, slugify, STYLES, toMaterialCount,
  type BuildMeta, type Category, type GenerateSpec, type LibraryItem, type MaterialCount, type PoseTweaks, type PaletteEntry, type PoseId, type ShapeId, type StructureFormat, type Vec3,
} from '@blockforge/voxel-core';
import { filesFromDrop, readPack, type NamedFile } from './pack.ts';
import { libraryBytes, library, thumbUrl } from './library.ts';
import { RemoteLink } from './remote.ts';
import { Viewer, type GhostMode, type GridMode } from './viewer.ts';
import { android, OFFLINE, saveFile } from './platform.ts';
import type { View, WorkerReply, WorkerRequest } from './worker.ts';
import BuildWorker from './worker.ts?worker&inline';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const input = (id: string) => $<HTMLInputElement>(id);
const fmt = new Intl.NumberFormat('pt-BR');

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}
let toastTimer = 0;
function toast(text: string): void {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { $('toast').hidden = true; }, 5000);
}
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

// ------------------------------------------------------------------ worker

const worker = new BuildWorker();
const waiting = new Map<number, (r: WorkerReply) => void>();
let serial = 0;
worker.onmessage = (e: MessageEvent<WorkerReply>) => { waiting.get(e.data.id)?.(e.data); waiting.delete(e.data.id); };
worker.onerror = () => toast('O processamento falhou. Recarregue a página.');
async function call(request: WorkerRequest): Promise<Extract<WorkerReply, { ok: true }>> {
  const id = ++serial;
  const r = await new Promise<WorkerReply>((ok) => { waiting.set(id, ok); worker.postMessage({ id, request }); });
  if (!r.ok) throw new Error(r.error);
  return r;
}

let running = false, pending: { request: WorkerRequest; done: (ok: boolean) => void } | undefined;
/** Executa pedidos de cena um a um; arrastar o slider de altura descarta os intermediários. */
function submit(request: WorkerRequest): Promise<boolean> {
  return new Promise((done) => {
    pending?.done(false);
    pending = { request, done };
    if (!running) void drain();
  });
}
async function drain(): Promise<void> {
  running = true;
  const busy = window.setTimeout(() => { $('busy').hidden = false; }, 180);
  while (pending) {
    const job = pending;
    pending = undefined;
    try { const { view } = await call(job.request); if (view) display(view); job.done(true); } catch (e) { toast(message(e)); job.done(false); }
  }
  clearTimeout(busy);
  $('busy').hidden = true;
  running = false;
}

// ------------------------------------------------------------------ estado

const viewer = new Viewer($<HTMLCanvasElement>('view'));
const state = { mob: 'iron_golem', pose: 'stand' as PoseId, times: 1, tweaks: {} as PoseTweaks, building: 'ravenwick', scale: 1, shape: 'sphere' as ShapeId, style: 'original' };
let current: View | undefined, meta: BuildMeta = createMeta({ name: 'Golem' }), selected: Vec3 | null = null, playing = 0;
const thumbs = new Map<string, string>();
const thumb = (id: string) => { let t = thumbs.get(id); if (!t) thumbs.set(id, (t = viewer.textures.thumbnail(id))); return t; };

function display(view: View): void {
  current = view;
  if (view.source) {
    stopPlay();
    meta = view.source.meta ? { ...view.source.meta } : createMeta({ name: view.source.name, category: view.source.category, editionTarget: meta.editionTarget, minecraftVersion: meta.minecraftVersion });
    input('name').value = meta.name;
    if (view.source.meta) {
      state.style = 'original';
      $<HTMLSelectElement>('edition').value = meta.editionTarget;
      const v = $<HTMLSelectElement>('version');
      if (![...v.options].some((o) => o.value === meta.minecraftVersion)) v.add(new Option(meta.minecraftVersion));
      v.value = meta.minecraftVersion;
    }
    selectBlock(null);
  }
  viewer.show(view, !!view.source);
  $('dims').textContent = view.size.join(' × ');
  verify(view);
  renderMaterials(view.materials);
  input('layer').max = String(view.size[1]);
  $<HTMLButtonElement>('undo').disabled = !view.canUndo;
  for (const b of $('styles').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.id === state.style));
  if (selected) { viewer.select(selected); selectBlock(selected); }
  showLayer(viewer.layer);
}

/** Critério de aceite 1: InstancedMesh e lista de materiais precisam bater bloco a bloco. */
function verify(view: View): void {
  const real = viewer.instanceCounts(), total = view.materials.reduce((s, m) => s + m.count, 0);
  const ok = real.size === view.materials.length && view.materials.every((m) => real.get(m.blockId) === m.count);
  const c = $('check');
  c.classList.toggle('bad', !ok);
  c.textContent = ok ? `✓ ${fmt.format(total)} blocos conferidos` : 'Contagem 3D divergente';
}

function materialRow(m: MaterialCount): HTMLLIElement {
  const info = blockInfo(m.blockId), li = el('li', {}, el('img', { src: thumb(m.blockId), alt: '' }));
  li.append(el('span', { title: info.name }, info.name, el('code', { textContent: m.blockId })));
  li.append(el('div', { className: 'mono' }, fmt.format(m.count), el('small', { textContent: stackText(m) })));
  return li;
}
const stackText = (m: MaterialCount) => (m.stacks ? `${m.stacks} × 64${m.remainder ? ` + ${m.remainder}` : ''}` : `${m.remainder} un.`);
function duration(blocks: number): string {
  const min = Math.max(1, Math.round((blocks * 2) / 60));
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`;
}
function renderMaterials(list: MaterialCount[]): void {
  const total = list.reduce((s, m) => s + m.count, 0);
  $('total').textContent = fmt.format(total);
  $('kinds').textContent = String(list.length);
  $('time').textContent = duration(total);
  $('materials').replaceChildren(...list.map(materialRow));
}

// ------------------------------------------------------------ guia por camada

const remote = new RemoteLink((cmd, layer) => {
  if (cmd === 'next') step(1); else if (cmd === 'prev') step(-1); else if (cmd === 'play') togglePlay(); else if (cmd === 'goto' && layer) { stopPlay(); showLayer(layer); }
});

function layerCells(y: number): Uint16Array {
  const [sx, , sz] = current!.size;
  return current!.data.subarray(y * sx * sz, (y + 1) * sx * sz);
}

function showLayer(layer: number): void {
  if (!current) return;
  const v = current, [sx, sy, sz] = v.size, n = Math.min(sy, Math.max(1, Math.round(layer)));
  if (n !== viewer.layer) viewer.setLayer(n);
  input('layer').value = String(n);
  $('layer-out').textContent = `${n} / ${sy}`;
  $<HTMLButtonElement>('prev').disabled = n <= 1;
  $<HTMLButtonElement>('next').disabled = n >= sy;
  const cells = layerCells(n - 1), per = new Map<string, number>();
  for (const c of cells) if (c) { const id = v.palette[c].blockId; per.set(id, (per.get(id) ?? 0) + 1); }
  const mats = [...per].map(([id, c]) => toMaterialCount(id, c)).sort((a, b) => b.count - a.count);
  if (!paneHidden('slice')) drawSlice(mats);
  remote.send({
    name: meta.name, layer: n, total: sy, playing: !!playing,
    materials: mats.slice(0, 12).map((m) => ({ name: blockInfo(m.blockId).name, count: m.count, color: blockInfo(m.blockId).color })),
    map: { w: sx, h: sz, colors: v.palette.map((e) => blockInfo(e.blockId).color), rle: encodeRLE(cells) },
  });
}

const paneHidden = (name: string) => (document.querySelector(`[data-pane=${name}]`) as HTMLElement).hidden;
const tiles = new Map<string, HTMLImageElement>();
function drawSlice(mats: MaterialCount[]): void {
  const v = current!, [sx, , sz] = v.size, y = viewer.layer - 1, k = Math.max(2, Math.min(24, Math.floor(1000 / Math.max(sx, sz)))), c = $<HTMLCanvasElement>('slice');
  c.width = sx * k; c.height = sz * k;
  const g = c.getContext('2d')!, cells = layerCells(y), below = y ? layerCells(y - 1) : undefined;
  g.imageSmoothingEnabled = false;
  const imgs = v.palette.map((e, i) => {
    if (!i) return undefined;
    let t = tiles.get(e.blockId);
    if (!t) { t = el('img', { src: thumb(e.blockId) }); t.onload = () => { if (!paneHidden('slice')) showLayer(viewer.layer); }; tiles.set(e.blockId, t); }
    return t;
  });
  for (let i = 0; i < cells.length; i++) {
    const x = (i % sx) * k, z = Math.floor(i / sx) * k, p = cells[i];
    if (!p) { if (below?.[i]) { g.fillStyle = 'rgb(255 255 255 / .07)'; g.fillRect(x, z, k, k); } continue; }
    const img = imgs[p]!;
    if (k >= 6 && img.complete && img.naturalWidth) g.drawImage(img, x, z, k, k); else { g.fillStyle = blockInfo(v.palette[p].blockId).color; g.fillRect(x, z, k, k); }
    if (k >= 8) { g.strokeStyle = 'rgb(0 0 0 / .35)'; g.strokeRect(x + 0.5, z + 0.5, k - 1, k - 1); }
  }
  $('slice-mats').replaceChildren(...mats.map(materialRow));
}

const step = (d: number) => { stopPlay(); showLayer(viewer.layer + d); };
function stopPlay(): void { if (playing) { clearInterval(playing); playing = 0; } $('play').textContent = 'Auto-Play'; }
function togglePlay(): void {
  if (playing) { stopPlay(); showLayer(viewer.layer); return; }
  if (!current) return;
  playing = window.setInterval(() => { if (viewer.layer >= current!.size[1]) { stopPlay(); showLayer(viewer.layer); } else showLayer(viewer.layer + 1); }, Number($<HTMLSelectElement>('speed').value));
  $('play').textContent = 'Pausar';
  showLayer(viewer.layer >= current.size[1] ? 1 : viewer.layer);
}
$('prev').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('play').onclick = togglePlay;
$('speed').onchange = () => { if (playing) { stopPlay(); togglePlay(); } };
input('layer').oninput = () => { stopPlay(); showLayer(Number(input('layer').value)); };
$('ghost').onchange = () => viewer.setGhost($<HTMLSelectElement>('ghost').value as GhostMode);
viewer.setGhost('glass');

// ----------------------------------------------------------------- abas

function openPane(name: string): void {
  for (const p of $('left').querySelectorAll<HTMLElement>('[data-pane]')) p.hidden = p.dataset.pane !== name;
}
function openTab(group: string, name: string): void {
  const nav = document.querySelector(`[data-tabs=${group}]`)!;
  for (const b of nav.querySelectorAll<HTMLElement>('[data-tab]')) {
    const on = b.dataset.tab === name;
    b.setAttribute('aria-selected', String(on));
    (document.querySelector(`[data-pane=${b.dataset.tab}]`) as HTMLElement).hidden = !on;
  }
  if (name === 'slice') showLayer(viewer.layer);
}
for (const nav of document.querySelectorAll<HTMLElement>('[data-tabs]')) nav.onclick = (e) => { const t = (e.target as HTMLElement).dataset.tab; if (t) openTab(nav.dataset.tabs!, t); };
function openPanel(id: string): void {
  for (const p of ['left', 'right']) $(p).classList.toggle('open', p === id);
  for (const b of document.querySelectorAll<HTMLElement>('.mobile button')) b.setAttribute('aria-pressed', String(b.dataset.open === id));
}
for (const b of document.querySelectorAll<HTMLElement>('.mobile button')) b.onclick = () => openPanel(b.dataset.open!);

// ------------------------------------------------------------------ criar

const run = (spec: GenerateSpec) => submit({ type: 'generate', spec, style: state.style });
const chip = (text: string, on: boolean, click: () => void) => { const b = el('button', { type: 'button', textContent: text, onclick: click }); b.setAttribute('aria-pressed', String(on)); return b; };
const makeMob = () => run({ kind: 'mob', mob: state.mob, height: Number(input('height').value), pose: state.pose, hollow: input('hollow').checked, tweaks: state.tweaks });

/** `times` ≥ 1 segue a proporção fiel (1 pixel = n blocos); 0 = altura escolhida à mão. */
function fitHeight(): void {
  if (state.times) input('height').value = String(Math.min(120, mobNaturalHeight(state.mob, state.pose, state.tweaks) * state.times));
}
function renderMob(): void {
  $('poses').replaceChildren(...MOBS.find((m) => m.id === state.mob)!.poses.map((p) => chip(POSE_NAMES[p], p === state.pose, () => { state.pose = p; fitHeight(); renderMob(); openPanel(''); void makeMob(); })));
  const h = Number(input('height').value), size = (label: string, on: boolean, set: () => void) => chip(label, on, () => { set(); renderMob(); void makeMob(); }), natural = mobNaturalHeight(state.mob, state.pose, state.tweaks);
  $('height-out').textContent = `${h} blocos`;
  $('height-presets').replaceChildren(
    ...[1, 2, 3].filter((k) => k === 1 || natural * k <= 120).map((k) => size(k === 1 ? 'Fiel' : `Fiel ${k}×`, state.times === k, () => { state.times = k; fitHeight(); })),
    ...[12, 24, 48, 96].map((p) => size(String(p), !state.times && p === h, () => { state.times = 0; input('height').value = String(p); })),
  );
  const part = $<HTMLSelectElement>('part'), keep = part.value, parts = mobParts(state.mob, state.pose);
  part.replaceChildren(...parts.map((p) => new Option(state.tweaks[p.id]?.some(Boolean) ? `${p.name} •` : p.name, p.id)));
  part.value = parts.some((p) => p.id === keep) ? keep : (parts.find((p) => p.id === 'armR') ?? parts.find((p) => p.id === 'head') ?? parts[0]).id;
  renderJoints();
}
const axes = [...document.querySelectorAll<HTMLInputElement>('#joints [data-axis]')];
function renderJoints(): void {
  const t = state.tweaks[$<HTMLSelectElement>('part').value] ?? [0, 0, 0];
  axes.forEach((a, i) => { a.value = String(t[i]); a.closest('label')!.querySelector('output')!.textContent = `${t[i]}°`; });
}
$('part').onchange = renderJoints;
for (const a of axes) a.oninput = () => { state.tweaks[$<HTMLSelectElement>('part').value] = axes.map((x) => Number(x.value)) as Vec3; fitHeight(); renderMob(); void makeMob(); };
$('part-reset').onclick = () => { delete state.tweaks[$<HTMLSelectElement>('part').value]; fitHeight(); renderMob(); void makeMob(); };
$('pose-reset').onclick = () => { state.tweaks = {}; fitHeight(); renderMob(); void makeMob(); };
input('height').oninput = () => { state.times = 0; renderMob(); void makeMob(); };
input('hollow').onchange = () => void makeMob();

const makeBuilding = () => run({ kind: 'building', id: state.building, scale: state.scale });
function renderScales(): void {
  $('scales').replaceChildren(...[1, 2, 3, 4].map((s) => chip(`${s}×`, s === state.scale, () => { state.scale = s; renderScales(); void makeBuilding(); })));
}

function renderShapes(): void {
  $('shape-list').replaceChildren(...(Object.keys(SHAPES) as ShapeId[]).map((s) => chip(SHAPES[s], s === state.shape, () => { state.shape = s; renderShapes(); })));
}
$<HTMLFormElement>('shape-form').onsubmit = (e) => {
  e.preventDefault();
  const f = new FormData(e.target as HTMLFormElement), block = resolveBlock(String(f.get('block')));
  if (block) void run({ kind: 'shape', shape: state.shape, size: ['x', 'y', 'z'].map((k) => Number(f.get(k))) as Vec3, block, hollow: f.has('hollow') });
};

/** Aceita o ID com ou sem prefixo, ou o nome em português. */
function resolveBlock(text: string): string | undefined {
  const t = text.trim(), id = fullId(t.toLowerCase());
  if (BLOCKS.has(id)) return id;
  const byName = [...BLOCKS.values()].find((b) => slugify(b.name) === slugify(t));
  if (byName) return byName.id;
  if (/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(t)) return t;
  toast(`Bloco desconhecido: "${t}". Escolha um da lista ou use o ID completo.`);
  return undefined;
}

async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, body === undefined ? undefined : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => { throw new Error('O servidor local não respondeu. Inicie com npm run dev.'); });
  if (!r.ok) throw new Error(j.error ?? 'Falha no servidor local.');
  return j as T;
}

// ------------------------------------------------------------ tela inicial

interface Card { id: string; name: string; sub: string; cat: string; style?: string; words: string; open: () => Promise<unknown> }
const OWN_STYLE = 'MundocraftBK';
const CATS: Record<string, string> = { all: 'Tudo', mob: 'Personagens', ...LIBRARY_CATEGORIES, modern: 'Modernas' };
const CAT_WORDS: Record<string, string> = { castle: 'castelo fortaleza palacio', house: 'casa', town: 'vila cidade', military: 'militar torre muralha', mystic: 'magia templo', ship: 'navio barco praca', modern: 'moderna futurista' };

function openMob(id: string, pose: PoseId, height?: number): Promise<boolean> {
  const m = MOBS.find((x) => x.id === id)!;
  Object.assign(state, { mob: id, pose: m.poses.includes(pose) ? pose : 'stand', tweaks: {} });
  // Mobs pequenos ganham definição em dobro.
  state.times = height ? 0 : mobNaturalHeight(id) < 24 ? 2 : 1;
  if (height) input('height').value = String(height);
  fitHeight(); renderMob(); openPane('mobs');
  return makeMob();
}
function openBuilding(id: string, scale = 1): Promise<boolean> {
  const b = BUILDINGS.find((x) => x.id === id)!;
  Object.assign(state, { building: id, scale });
  $('build-info').textContent = b.description;
  $('scale-field').hidden = false;
  renderScales(); renderSiblings(OWN_STYLE, id); openPane('builds');
  return makeBuilding();
}
const documentCategory = (m: LibraryItem): Category => (m.style === 'Futurista' ? 'modern' : m.cat === 'castle' || m.cat === 'military' ? 'castle' : m.cat === 'house' || m.cat === 'town' ? 'medieval' : 'custom');
function openLibrary(m: LibraryItem): Promise<boolean> {
  $('build-info').textContent = `${m.style}. Planta de ${library.authors[m.style]?.join(', ')} para o MineColonies, licença GPL-3.0.`;
  $('scale-field').hidden = true;
  renderSiblings(m.style, m.id); openPane('builds');
  return submit({ type: 'library', bytes: libraryBytes(m.id), name: `${m.name} · ${m.style}`, category: documentCategory(m), style: state.style });
}

const cards: Card[] = [
  ...MOBS.map((m): Card => ({ id: `mob-${m.id}`, name: m.name, sub: `${GROUP_NAMES[m.group]} · ${m.poses.length} movimentos`, cat: 'mob', words: `${m.id} mob personagem`, open: () => openMob(m.id, 'stand') })),
  ...library.items.map((m): Card => ({ id: m.id, name: m.name, sub: `${m.style} · ${fmt.format(m.count)} blocos`, cat: m.cat, style: m.style, words: `${CAT_WORDS[m.cat]} ${m.style === 'Futurista' ? CAT_WORDS.modern : ''}`, open: () => openLibrary(m) })),
  ...BUILDINGS.map((b): Card => ({ id: `own-${b.id}`, name: b.name, sub: b.description, cat: b.category === 'castle' ? 'castle' : 'house', style: OWN_STYLE, words: b.category === 'modern' ? CAT_WORDS.modern : CAT_WORDS.castle, open: () => openBuilding(b.id) })),
];
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const haystack = new Map(cards.map((c) => [c, plain(`${c.name} ${c.sub} ${c.words} ${CATS[c.cat]}`)]));

const filter = { cat: 'all', style: '', shown: 0 };
const PAGE = 48;
function cardView(c: Card): HTMLButtonElement {
  const src = thumbUrl(c.id);
  return el('button', { className: 'card', type: 'button', onclick: () => void enter(c.open) }, src ? el('img', { src, alt: '', loading: 'lazy', width: 240, height: 180 }) : el('i'), el('b', { textContent: c.name }), el('small', { textContent: c.sub }));
}
/** Alterna personagens e construções para que "Tudo" mostre a variedade logo de cara. */
function matching(): Card[] {
  const words = plain(input('search').value).split(/\s+/).filter((w) => w.length > 1 && !/^(de|do|da|com|um|uma|no|na|estilo)$/.test(w));
  const list = cards.filter((c) => (filter.cat === 'all' || c.cat === filter.cat || (filter.cat === 'modern' && /futurista|moderna/.test(haystack.get(c)!))) && (!filter.style || c.style === filter.style) && words.every((w) => haystack.get(c)!.includes(w.length > 4 ? w.replace(/s$/, '') : w)));
  if (filter.cat === 'mob' || words.length || filter.style) return list;
  const groups = new Map<string, Card[]>();
  for (const c of list) { const k = filter.cat === 'all' ? c.cat : c.style!; groups.set(k, [...(groups.get(k) ?? []), c]); }
  const mixed: Card[] = [], lanes = [...groups.values()];
  for (let i = 0; mixed.length < list.length; i++) for (const g of lanes) if (g[i]) mixed.push(g[i]);
  return mixed;
}
function renderHome(): void {
  const list = matching(), query = input('search').value.trim();
  filter.shown = Math.min(list.length, Math.max(PAGE, filter.shown));
  $('cats').replaceChildren(...Object.entries(CATS).map(([id, name]) => chip(name, id === filter.cat, () => { filter.cat = id; filter.shown = 0; renderHome(); })));
  $('style-filter').hidden = filter.cat === 'mob';
  const out: Node[] = list.slice(0, filter.shown).map(cardView);
  if (query.length > 2) {
    const made = interpretPrompt(query);
    if (!made.explanation.includes('não reconheci')) out.unshift(el('button', { className: 'card make', type: 'button', onclick: () => void enter(() => openPrompt(made)) }, el('b', { textContent: `Gerar “${query}”` }), el('small', { textContent: made.explanation })));
  }
  $('gallery').replaceChildren(...out);
  $('found').textContent = list.length ? `${fmt.format(list.length)} ${list.length === 1 ? 'modelo' : 'modelos'}` : out.length ? '' : 'Nada com esse nome. Tente outra palavra ou outra categoria.';
  $('more').hidden = filter.shown >= list.length;
}
function openPrompt(p: ReturnType<typeof interpretPrompt>): Promise<boolean> {
  if (p.style) state.style = p.style;
  const s = p.spec;
  if (s.kind === 'mob') return openMob(s.mob, s.pose ?? 'stand', /\d/.test(input('search').value) ? s.height : undefined);
  if (s.kind === 'building') return openBuilding(s.id, s.scale);
  openPane('shapes');
  return run(s);
}
function renderSiblings(style: string, id: string): void {
  $('siblings-title').textContent = `Mais de ${style}`;
  $('siblings').replaceChildren(...cards.filter((c) => c.style === style && c.id !== id && c.id !== `own-${id}`).map(cardView));
  $('left').querySelector<HTMLElement>('[data-pane=builds]')!.scrollTop = 0;
}
input('search').oninput = () => { filter.shown = 0; renderHome(); };
input('search').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) $('gallery').querySelector<HTMLButtonElement>('button')?.click(); };
$('lib-style').append(...[...new Set(cards.flatMap((c) => c.style ?? []))].sort().map((s) => new Option(s, s)));
$('lib-style').onchange = () => { filter.style = $<HTMLSelectElement>('lib-style').value; filter.shown = 0; renderHome(); };
$('more').onclick = () => { filter.shown += PAGE; renderHome(); };
new IntersectionObserver(([e]) => { if (e.isIntersecting && !$('more').hidden) $('more').click(); }, { root: $('home'), rootMargin: '600px' }).observe($('more'));
$('authors').append(...Object.entries(library.authors).map(([style, who]) => el('li', { textContent: `${style}: ${who.join(', ')}` })));
$('credits-open').onclick = () => $<HTMLDialogElement>('credits').showModal();

const atHome = () => document.body.classList.contains('at-home');
function showStudio(): void {
  document.body.classList.remove('at-home');
  openPanel('');
  viewer.resize();
}
function showHome(): void {
  stopPlay();
  if (viewer.player.active) viewer.player.exit();
  document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
  document.body.classList.add('at-home');
}
/** Abre algo no estúdio; o voltar do navegador e do Android retorna à tela inicial. */
async function enter(open: () => Promise<unknown>): Promise<void> {
  if (atHome()) { state.style = 'original'; history.pushState({ studio: true }, ''); showStudio(); } else openPanel('');
  await open();
}
const goHome = () => { if (history.state?.studio) history.back(); else showHome(); };
addEventListener('popstate', (e) => { if (e.state?.studio && current) showStudio(); else showHome(); });
$('back').onclick = goHome;
$('new-shape').onclick = () => void enter(async () => { openPane('shapes'); $<HTMLFormElement>('shape-form').requestSubmit(); });
$('new-file').onclick = () => input('file').click();

// ---------------------------------------------------------------- arquivos

async function openFiles(files: NamedFile[]): Promise<void> {
  const ext = (f: NamedFile) => f.path.split('.').pop()!.toLowerCase(), stem = (f: NamedFile) => f.path.split('/').pop()!.replace(/\.[^.]+$/, '');
  const height = Number(input('import-height').value), model = files.find((f) => ['json', 'bbmodel', 'obj'].includes(ext(f)));
  if (model && ext(model) === 'obj') {
    const mtl = files.find((f) => ext(f) === 'mtl');
    await submit({ type: 'obj', text: await model.data.text(), mtl: await mtl?.data.text(), height, name: stem(model), style: state.style });
  } else if (model) await submit({ type: 'load', text: await model.data.text(), height, style: state.style });
  else {
    const image = files.find((f) => /^(png|jpe?g|webp)$/.test(ext(f)));
    if (!image) { toast('Formato não suportado.'); return; }
    const bmp = await createImageBitmap(image.data).catch(() => { throw new Error('Não foi possível ler a imagem.'); });
    const h = Math.min(192, Math.max(1, Math.round(Math.min(height, (192 * bmp.height) / bmp.width)))), w = Math.max(1, Math.min(192, Math.round((h * bmp.width) / bmp.height)));
    const g = new OffscreenCanvas(w, h).getContext('2d')!;
    g.imageSmoothingQuality = 'high';
    g.drawImage(bmp, 0, 0, w, h);
    await submit({ type: 'image', rgba: g.getImageData(0, 0, w, h).data, w, h, flat: input('image-flat').checked, name: stem(image), style: state.style });
  }
}

function refreshTextures(): void {
  thumbs.clear(); tiles.clear();
  viewer.invalidate();
  renderStyles();
  if (current) { renderMaterials(current.materials); if (selected) selectBlock(selected); showLayer(viewer.layer); }
  const n = viewer.textures.packSize;
  $('pack-state').textContent = n ? `${n} texturas personalizadas em uso.` : 'Pixel Perfection e Mineclonia (16×16).';
  $('clear-pack').hidden = !n;
}
async function applyPack(files: NamedFile[], quiet = false): Promise<void> {
  const images = await readPack(files);
  if (!images.size) { if (!quiet) toast('Nenhuma textura de bloco encontrada nesses arquivos.'); return; }
  viewer.textures.applyPack(images);
  refreshTextures();
  if (!quiet) toast(`${images.size} texturas aplicadas.`);
}
const guard = (p: Promise<unknown>) => void p.catch((e) => toast(message(e)));
const picked = (i: HTMLInputElement): NamedFile[] => { const f = [...(i.files ?? [])].map((x) => ({ path: x.webkitRelativePath || x.name, data: x })); i.value = ''; return f; };
$('open-file').onclick = () => input('file').click();
const openPicked = (files: NamedFile[]) => { if (files.length) guard(enter(async () => { openPane('import'); await openFiles(files); })); };
input('file').onchange = () => openPicked(picked(input('file')));
$('open-pack').onclick = () => input('pack-file').click();
$('open-pack-dir').onclick = () => input('pack-dir').click();
for (const id of ['pack-file', 'pack-dir']) input(id).onchange = () => guard(applyPack(picked(input(id))));
$('clear-pack').onclick = () => { viewer.textures.clearPack(); refreshTextures(); };
input('import-height').oninput = () => { $('import-out').textContent = `${input('import-height').value} blocos`; };

let dragDepth = 0;
addEventListener('dragenter', (e) => { if (e.dataTransfer?.types.includes('Files')) { dragDepth++; $('drop-veil').hidden = false; } });
addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; $('drop-veil').hidden = true; } });
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault(); dragDepth = 0; $('drop-veil').hidden = true;
  if (!e.dataTransfer) return;
  guard(filesFromDrop(e.dataTransfer).then((files) => {
    if (!files.length) return undefined;
    // Um PNG com nome de textura de bloco é resource pack; qualquer outro vira relevo.
    const isModel = files.some((f) => /\.(json|bbmodel|obj)$/i.test(f.path)) && !files.some((f) => /pack\.mcmeta$|textures\//i.test(f.path));
    const photo = files.length === 1 && (/\.(jpe?g|webp)$/i.test(files[0].path) || (/\.png$/i.test(files[0].path) && !BLOCKS.has(fullId(files[0].path.toLowerCase().replace(/(_top|_side|_front|_bottom)?\.png$/, '')))));
    if (isModel || photo) openPicked(files); else return applyPack(files);
    return undefined;
  }));
});

/** Hot-reload de assets/packs. */
let localPack = false;
async function loadLocalPacks(): Promise<void> {
  const list = await api<string[]>('/api/packs').catch(() => []);
  // Arquivo removido ou trocado: recomeça das texturas padrão.
  if (localPack) { viewer.textures.clearPack(); refreshTextures(); }
  localPack = list.length > 0;
  if (!localPack) return;
  await applyPack(await Promise.all(list.map(async (path) => ({ path, data: await (await fetch(`/api/packs/${encodeURIComponent(path)}`)).blob() }))), true);
}
import.meta.hot?.on('blockforge:packs', () => guard(loadLocalPacks()));

// ------------------------------------------------------------ paleta e bloco

function renderStyles(): void {
  const all = [{ id: 'original', name: 'Original', ramp: ['spruce_log', 'dark_oak_planks', 'stone_bricks', 'oak_planks', 'white_terracotta', 'glass'] }, ...STYLES];
  $('styles').replaceChildren(...all.map((s) => {
    const b = chip('', s.id === state.style, () => { state.style = s.id; void submit({ type: 'style', style: s.id }); });
    b.dataset.id = s.id;
    b.append(el('span', { textContent: s.name }), el('i', {}, ...s.ramp.map((r) => el('img', { src: thumb(fullId(r)), alt: '' }))));
    return b;
  }));
}

function selectBlock(at: Vec3 | null): void {
  const [sx, , sz] = current?.size ?? [1, 1, 1], entry = at && current ? current.palette[current.data[(at[1] * sz + at[2]) * sx + at[0]]] : undefined;
  selected = entry && entry.blockId !== 'minecraft:air' ? at : null;
  $('block-form').hidden = !selected;
  $('block-empty').hidden = !!selected;
  if (!selected || !entry) { viewer.select(null); return; }
  const info = blockInfo(entry.blockId), props = Object.entries(entry.properties ?? {}).filter(([k]) => k !== 'waterlogged').map(([k, v]) => `${k}=${v}`).join(', ');
  $('block-info').replaceChildren(el('img', { src: thumb(entry.blockId), alt: '' }), el('b', { textContent: info.name }), el('code', { textContent: entry.blockId }), el('small', { textContent: `x ${selected[0]}, y ${selected[1]}, z ${selected[2]}${props ? ` · ${props}` : ''}` }));
}
viewer.onPick = (at) => { selectBlock(at); if (at) openTab('inspect', 'block'); };

$<HTMLFormElement>('block-form').onsubmit = (e) => {
  e.preventDefault();
  const id = resolveBlock(input('replace-id').value);
  if (!id || !selected || !current) return;
  const [sx, , sz] = current.size, old = current.palette[current.data[(selected[1] * sz + selected[2]) * sx + selected[0]]];
  // Mantém a orientação ao trocar por um bloco da mesma forma (escada por escada).
  const kind = (x: string) => /_(stairs|slab|door|trapdoor|fence|fence_gate|wall|bed|log|stem)$|pane$/.exec(x)?.[0];
  const entry: PaletteEntry = { blockId: id };
  if (old.properties && kind(id) && kind(id) === kind(old.blockId)) entry.properties = old.properties;
  void submit({ type: 'edit', at: selected, all: (e.submitter as HTMLButtonElement | null)?.name === 'all', entry });
};
$('remove').onclick = () => { if (selected) { const at = selected; selectBlock(null); void submit({ type: 'edit', at, all: false, entry: null }); } };
$('undo').onclick = () => void submit({ type: 'undo' });

// ------------------------------------------------------------------- cena

$('reframe').onclick = () => { if (viewer.player.active) viewer.player.exit(); else viewer.frame(); };
function playerUi(on: boolean): void { $('player').setAttribute('aria-pressed', String(on)); $('hint').hidden = !on || matchMedia('(pointer: coarse)').matches; document.body.classList.toggle('playing', on); $('pad').hidden = !on || !matchMedia('(pointer: coarse)').matches; }
$('player').onclick = () => { playerUi(viewer.togglePlayer()); $('player').blur(); };
const leave = viewer.player.onExit!;
viewer.player.onExit = () => { leave(); playerUi(false); };
for (const b of $('pad').querySelectorAll<HTMLElement>('button')) {
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); viewer.player.press(b.dataset.key!, true); };
  b.onpointerup = b.onpointercancel = () => viewer.player.press(b.dataset.key!, false);
}
function setTheme(sky: boolean): void { viewer.setTheme(sky); $('theme').setAttribute('aria-pressed', String(sky)); $('theme').textContent = sky ? 'Estúdio escuro' : 'Céu claro'; localStorage.setItem('blockforge:sky', sky ? '1' : ''); }
$('theme').onclick = () => setTheme($('theme').getAttribute('aria-pressed') !== 'true');
$('grid').onchange = () => viewer.setGrid($<HTMLSelectElement>('grid').value as GridMode);
addEventListener('keydown', (e) => {
  if (viewer.player.active || (e.target as HTMLElement).closest('input, textarea, select, dialog')) return;
  if (e.key === 'PageUp') step(1); else if (e.key === 'PageDown') step(-1); else if ((e.ctrlKey || e.metaKey) && e.key === 'z') $('undo').click(); else return;
  e.preventDefault();
});

// --------------------------------------------------------------- exportação

input('name').onchange = () => { meta.name = input('name').value.trim() || meta.name; input('name').value = meta.name; showLayer(viewer.layer); };
$('edition').onchange = () => { meta.editionTarget = $<HTMLSelectElement>('edition').value as BuildMeta['editionTarget']; };
$('version').onchange = () => { meta.minecraftVersion = $<HTMLSelectElement>('version').value; };

const FORMATS: [string, string][] = [['json', 'BuildDocument, reabre aqui'], ['mcfunction', 'Java 1.13+, /fill otimizado'], ['schem', 'WorldEdit, Sponge v3'], ['litematic', 'mod Litematica'], ['mcstructure', 'Bedrock'], ['md', 'guia de camadas para imprimir']];
$('formats').append(...FORMATS.map(([f, d]) => el('button', { type: 'button', onclick: () => void exportAs(f) }, el('b', { textContent: `.${f}` }), el('small', { textContent: d }))));

async function exportAs(format: string): Promise<void> {
  const out = $('export-state'), name = slugify(meta.name), buttons = $('formats').querySelectorAll('button');
  if (!current) return;
  buttons.forEach((b) => { b.disabled = true; });
  out.textContent = 'Preparando…';
  try {
    let data: BlobPart;
    if (format === 'md') data = layerGuide(current);
    else if (format === 'json' || format === 'mcfunction') data = (await call({ type: 'export', format, meta })).text!;
    else data = (await exportWithPython(format)) ?? (await call({ type: 'export', format: format as StructureFormat, meta })).bytes!;
    out.textContent = (await saveFile(data, `${name}.${format}`)) ? `${name}.${format} ${android ? 'salvo' : 'baixado'}.` : 'Exportação cancelada.';
  } catch (e) { out.textContent = message(e); } finally { buttons.forEach((b) => { b.disabled = false; }); }
}

/** Conversor Python do servidor local; sem ele (ou sem Python), o navegador gera o mesmo arquivo. */
async function exportWithPython(format: string): Promise<Blob | undefined> {
  if (OFFLINE) return undefined;
  const body = (await call({ type: 'export', format: 'json', meta })).text!;
  const r = await fetch(`/api/export/${format}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body }).catch(() => undefined);
  return r?.ok ? r.blob() : undefined;
}

/** Guia em texto: legenda, materiais e mapa de cada camada. */
function layerGuide(v: View): string {
  const [sx, sy, sz] = v.size, sym = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#@%&*+=?!$<>^~'], ids = v.materials.map((m) => m.blockId), at = new Map(ids.map((id, i) => [id, sym[i] ?? '¤']));
  const out = [`# ${meta.name}`, '', `Tamanho: ${sx} × ${sy} × ${sz} (largura × altura × profundidade). A frente é a última linha de cada mapa.`, '', '| Símbolo | Bloco | Quantidade | Stacks |', '|---|---|---|---|', ...v.materials.map((m) => `| ${at.get(m.blockId)} | ${blockInfo(m.blockId).name} (\`${m.blockId}\`) | ${m.count} | ${stackText(m)} |`)];
  for (let y = 0; y < sy; y++) {
    const c = layerCells(y);
    out.push('', `## Camada ${y + 1}`, '', '```');
    for (let z = 0; z < sz; z++) out.push(Array.from(c.subarray(z * sx, (z + 1) * sx), (p) => (p ? at.get(v.palette[p].blockId) : '·')).join(' '));
    out.push('```');
  }
  return out.join('\n');
}

$('copy').onclick = () => {
  if (!current) return;
  const text = [`${meta.name} (${current.size.join('×')})`, ...current.materials.map((m) => `${m.count}\t${blockInfo(m.blockId).name}\t${m.blockId}\t${stackText(m)}`)].join('\n');
  if (android) { android.copy(text); toast('Lista copiada.'); return; }
  navigator.clipboard.writeText(text).then(() => toast('Lista copiada.'), () => toast('O navegador bloqueou a cópia.'));
};
$('export-open').onclick = () => { $('export-state').textContent = ''; $<HTMLDialogElement>('export').showModal(); };
$('remote-open').hidden = OFFLINE;
$('remote-open').onclick = async () => {
  $<HTMLDialogElement>('remote').showModal();
  const s = $('remote-state');
  if (remote.connected) return;
  s.textContent = 'Iniciando…';
  try {
    const info = await api<{ port: number; code: string; urls: string[] }>('/api/remote/start', {});
    $('code').textContent = info.code;
    $('urls').replaceChildren(...info.urls.map((u) => el('div', { textContent: u.replace(/\/#.*/, '') })));
    const { toDataURL } = await import('qrcode');
    $<HTMLImageElement>('qr').src = await toDataURL(info.urls[0], { margin: 2, width: 416 });
    $('qr').hidden = false;
    remote.connect(info.port, (n) => { s.textContent = n ? `${n} celular${n > 1 ? 'es' : ''} conectado${n > 1 ? 's' : ''}.` : 'Aguardando o celular.'; });
    showLayer(viewer.layer);
  } catch (e) { s.textContent = message(e); }
};

// Botão voltar do Android: fecha o que estiver aberto; `false` deixa o app sair.
Object.assign(window, {
  blockforgeBack: (): boolean => {
    const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
    if (dialog) dialog.close();
    else if (viewer.player.active) viewer.player.exit();
    else if (document.querySelector('.panel.open')) openPanel('');
    else if (!atHome()) goHome();
    else return false;
    return true;
  },
});
if (android) $('open-pack-dir').hidden = true;

// ------------------------------------------------------------------ início

$('block-ids').append(...[...BLOCKS.values()].map((b) => el('option', { value: b.id, label: b.name })));
input('import-height').dispatchEvent(new Event('input'));
setTheme(!!localStorage.getItem('blockforge:sky'));
renderShapes(); renderHome(); openPanel('');
if (history.state?.studio) history.replaceState(null, '');
viewer.textures.loadDefaults().catch(() => toast('Texturas padrão indisponíveis; usando as desenhadas.')).then(refreshTextures);
if (!OFFLINE) void loadLocalPacks();
if (import.meta.env.DEV) Object.assign(window, { __blockforge: { viewer, view: () => current, cards, enter, openMob } });
