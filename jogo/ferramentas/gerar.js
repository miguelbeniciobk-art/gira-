// Gera jogo/as-21-linhagens.html (arquivo único) e docs/cartas.md. Uso: node gerar.js [--privado]
const fs = require('fs'), path = require('path'), R = require('./carrega.js');
// Motor da cena de duelo. Vazio: o jogo segue só com a mesa.
const DUELO = ['lib/three.min.js', 'boneco3d.js', 'duelo3d.js'];
const scripts = ['arte/indice.js', 'dados.js', 'novas.js', 'simbolos.js', 'regras.js', 'fichas.js', 'lendas.js', 'reiantigo.js', 'historia.js', 'jornada.js', 'finais.js', 'filme.js', 'arte.js', 'vivo.js', 'moldura.js', 'carta3d.js', ...DUELO, 'som.js', 'cena.js', 'nativo.js', 'dicas.js', 'rede.js', 'tela.js'].filter(f => fs.existsSync(path.join(R.dir, f))), TIPO = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
const dado = (f, tipo) => `data:${tipo};base64,${fs.readFileSync(f).toString('base64')}`;
const fontes = R.le('fontes/fontes.css').replace(/url\(([\w-]+\.woff2)\)/g, (_, f) => `url(${dado(path.join(R.dir, 'fontes', f), 'font/woff2')})`);
// Folhas e pacotes de arte vão como texto em base64, depois dos scripts: o jogo já aparece enquanto o resto chega.
const ARTE = path.join(R.dir, 'arte'), dados = () => !fs.existsSync(ARTE) ? '' : fs.readdirSync(ARTE).sort().map(f => f.match(/^((?:mini|pac)-\w+)\.(?:webp|bin)$/)).filter(Boolean).map(m => `<script type="text/plain" class="arte-dado" id="${m[1]}">${fs.readFileSync(path.join(ARTE, m[0])).toString('base64')}</script>`).join('\n');
const corpos = () => { const d = path.join(R.dir, 'corpos'); return !fs.existsSync(d) ? '' : fs.readdirSync(d).filter(f => f.endsWith('.json')).sort().map(f => `<script type="text/plain" id="corpo-${f.slice(0, -5)}">${fs.readFileSync(path.join(d, f), 'utf8').replace(/</g, '\\u003c')}</script>`).join('\n'); };
const cenarios = () => { const d = path.join(R.dir, 'cenarios'); return !fs.existsSync(d) ? '' : fs.readdirSync(d).filter(f => /^((fundo|chao|terra)\d\d|arena|capa|fim-[a-z0-9-]+)\.webp$/.test(f)).sort().map(f => `<script type="text/plain" id="cen-${f.slice(0, -5)}">${fs.readFileSync(path.join(d, f)).toString('base64')}</script>`).join('\n'); };
const audios = (pasta, id) => { const d = path.join(R.dir, pasta); return !fs.existsSync(d) ? '' : fs.readdirSync(d).filter(f => /^[a-z0-9-]+\.mp3$/.test(f)).sort().map(f => `<script type="text/plain" id="${id}-${f.slice(0, -4)}">${fs.readFileSync(path.join(d, f)).toString('base64')}</script>`).join('\n'); };
// extra: script posto antes dos demais (só a versão privada usa)
function pagina(extra = '') {
  let h = R.le('index.html').replace('<link rel="stylesheet" href="fontes/fontes.css">', () => `<style>\n${fontes}</style>`).replace('<link rel="stylesheet" href="estilo.css">', () => `<style>\n${R.le('estilo.css')}</style>`);
  h = h.replace(/(<script src="[^"]+"><\/script>)+/, () => extra + scripts.map(f => `<script>\n${R.le(f)}</script>`).join('\n') + '\n' + dados() + '\n' + corpos() + '\n' + cenarios() + '\n' + audios('vozes', 'voz') + '\n' + audios('musicas', 'mus') + `\n<script type="text/plain" id="licencas">${['lib/LICENCA-three.txt', 'fontes/LICENCA-OFL.txt'].map(R.le).join('\n\n').replace(/<(?=\/?script|!--)/gi, '&lt;')}</script>`);
  if (/(src|href)="(?!https:)[^"#]/.test(h.replace(/<script[ >][\s\S]*?<\/script>/g, ''))) throw Error('sobrou dependência local'); return h;
}
const html = pagina();
// Versão com arte privada: jogo/privado/mapa.json diz { carta: "arquivo.jpg" } ou { carta: { img, prof, fig, vol } }. A saída fica na mesma pasta, fora do git.
function privada() {
  const dir = path.join(R.dir, 'privado'), mapa = JSON.parse(fs.readFileSync(path.join(dir, 'mapa.json'), 'utf8')), arte = {};
  const le = f => { if (typeof f !== 'string' || f !== path.basename(f) || !TIPO[path.extname(f).slice(1).toLowerCase()]) throw Error('arquivo inválido no mapa: ' + f); return dado(path.join(dir, f), TIPO[path.extname(f).slice(1).toLowerCase()]); };
  for (const [id, v] of Object.entries(mapa)) { if (!R.CARTA[id]) throw Error('carta desconhecida no mapa: ' + id); const o = typeof v === 'string' ? { img: v } : v; arte[id] = {}; for (const t of ['img', 'prof', 'fig', 'vol']) if (o[t]) arte[id][t] = le(o[t]); if (!arte[id].img) throw Error('falta img no mapa: ' + id); }
  const f = path.join(dir, 'as-21-linhagens.html'); fs.writeFileSync(f, pagina(`<script>const ARTE_PRIVADA = ${JSON.stringify(arte)};</script>\n`)); return f;
}
const m = s => s[0].toUpperCase() + s.slice(1);
const V = n => Object.keys(R.CLASSE).filter(x => R.vence(n, x)).join(', ');
let md = '# O Reino da Conquista – todas as cartas\n\nGerado por `jogo/ferramentas/gerar.js` a partir de `jogo/dados.js`. Não edite à mão.\n';
md += '\n## Palavras-chave\n\n' + Object.entries(R.CHAVES).map(([k, v]) => `- **${k}:** ${v}`).join('\n') + '\n';
for (const k of Object.values(R.CLASSE)) md += `\n## ${k.i + 1}. ${k.n}\n\n${k.estilo}. Família ${R.FAMILIAS[k.f].n}. Clima bom: ${k.fav}. Clima ruim: ${k.hos}.\n\n**${k.traco}:** ${k.tt}\n\n**Vence:** ${V(k.n)}\n\n| Carta | Tipo | Custo | Força | Texto |\n|---|---|---|---|---|\n` +
  k.todas.map(id => { const c = R.CARTA[id]; return `| ${id} | ${m(c.ty)}${c.sim === undefined ? '' : ', ' + R.SIMBOLOS[c.sim].n}${k.novas.includes(id) ? ' (extra)' : ''} | ${c.cost} | ${c.magia ? '–' : c.p} | ${c.txt || 'Sem efeito, só força.'} |`; }).join('\n') + '\n';
md += '\n## Locais\n\n| Local | Efeito |\n|---|---|\n' + Object.entries(R.CAMPOS).map(([n, t]) => { const f = R.FAMILIAS.find(f => f.campo === n); return `| ${n} | ${t}${f ? ` Família ${f.n}: +1 por carta. Com ${f.clima}, vira ${f.fen}: mais +3 no local para quem tiver uma carta da família ali.` : ''} |`; }).join('\n') + '\n';
md += '\n## Terrenos de classe\n\nCada deck traz o terreno da própria classe. Ele entra no lugar de um local.\n\n| Classe | Terreno | Efeito |\n|---|---|---|\n' + Object.entries(R.TERRENO).map(([n, t]) => `| ${t.cl} | ${n} | ${t.txt} |`).join('\n') + '\n';
md += '\n## Decks mistos\n' + R.ARQUETIPOS.map(a => `\n**${a.n}** (${a.cl} e ${a.al}). ${a.d}\n\n${a.deck.join(', ')}.\n`).join('');
const H = new Function(R.le('historia.js') + ';return HISTORIA')();
const hist = '# História\n\nGerado por `jogo/ferramentas/gerar.js` a partir de `jogo/historia.js`. É só contexto: não muda as regras.\n\n' + H.abre.join('\n\n') + '\n' + H.reinos.map(r => `\n## ${r.n}\n\n*“${r.lema}”*\n\n${r.t}\n` + Object.entries(r.classes).map(([k, t]) => `\n### ${k}\n\nLíder: ${R.CLASSE[k].deck[13]}. Terreno: ${R.TERRENOS[k][0]}.\n\n${t}\n`).join('')).join('') + `\n${H.fecha}\n`;
const saidas = [[path.join(R.dir, '..', 'docs', 'historia.md'), hist], [path.join(R.dir, 'as-21-linhagens.html'), html], [path.join(R.dir, '..', 'docs', 'cartas.md'), md]];
module.exports = saidas;
if (require.main === module) if (process.argv.includes('--privado')) console.log('gerado', privada()); else for (const [f, t] of saidas) { fs.writeFileSync(f, t); console.log(path.basename(f), (Buffer.byteLength(t) / 1024).toFixed(0) + ' KB'); }
