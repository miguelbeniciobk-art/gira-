// Gera jogo/as-21-linhagens.html (arquivo único) e docs/cartas.md. Uso: node gerar.js [--conferir]
const fs = require('fs'), path = require('path'), R = require('./carrega.js');
const scripts = ['dados.js', 'regras.js', 'arte.js', 'tela.js'];
let html = R.le('index.html').replace('<link rel="stylesheet" href="estilo.css">', () => `<style>\n${R.le('estilo.css')}</style>`);
html = html.replace(/(<script src="[^"]+"><\/script>)+/, () => scripts.map(f => `<script>\n${R.le(f)}</script>`).join('\n'));
if (/(src|href)="(?!https:)[^"#]/.test(html.replace(/<script>[\s\S]*?<\/script>/g, ''))) throw Error('sobrou dependência local');
const m = s => s[0].toUpperCase() + s.slice(1);
const V = n => Object.keys(R.CLASSE).filter(x => R.vence(n, x)).join(', ');
let md = '# As 21 Linhagens – todas as cartas\n\nGerado por `jogo/ferramentas/gerar.js` a partir de `jogo/dados.js`. Não edite à mão.\n';
md += '\n## Palavras-chave\n\n' + Object.entries(R.CHAVES).map(([k, v]) => `- **${k}:** ${v}`).join('\n') + '\n';
for (const k of Object.values(R.CLASSE)) md += `\n## ${k.i + 1}. ${k.n}\n\n${k.estilo}. Família ${R.FAMILIAS[k.f].n}. Clima bom: ${k.fav}. Clima ruim: ${k.hos}.\n\n**${k.traco}:** ${k.tt}\n\n**Vence:** ${V(k.n)}\n\n| Carta | Tipo | Custo | Força | Texto |\n|---|---|---|---|---|\n` +
  k.deck.map(id => { const c = R.CARTA[id]; return `| ${id} | ${m(c.ty)} | ${c.cost} | ${c.magia ? '–' : c.p} | ${c.req ? `Precisa de ${c.req} em jogo. ` : ''}${c.txt || 'Sem efeito, só força.'} |`; }).join('\n') + '\n';
md += '\n## Locais\n\n| Local | Efeito |\n|---|---|\n' + Object.entries(R.CAMPOS).map(([n, t]) => { const f = R.FAMILIAS.find(f => f.campo === n); return `| ${n} | ${t}${f ? ` Família ${f.n}: +1 por carta. Com ${f.clima}, vira ${f.fen}: mais +3 no local para quem tiver uma carta da família ali.` : ''} |`; }).join('\n') + '\n';
md += '\n## Decks mistos\n' + R.ARQUETIPOS.map(a => `\n**${a.n}** (${a.cl} e ${a.al}). ${a.d}\n\n${a.deck.join(', ')}.\n`).join('');
const saidas = [[path.join(R.dir, 'as-21-linhagens.html'), html], [path.join(R.dir, '..', 'docs', 'cartas.md'), md]];
module.exports = saidas;
if (require.main === module) for (const [f, t] of saidas) { fs.writeFileSync(f, t); console.log(path.basename(f), (t.length / 1024).toFixed(0) + ' KB'); }
