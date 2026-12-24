// Junta tudo em aventura/a-queda-da-coroa.html (arquivo único). Uso: node aventura/montar.js
const fs = require('fs'), path = require('path'), A = __dirname, J = path.join(A, '..', 'jogo'), le = f => fs.readFileSync(f, 'utf8'), b64 = f => fs.readFileSync(f).toString('base64');
const CORPOS = ['rainha', 'elfo', 'serafim', 'rei', 'lobo', 'cavaleiro', 'gigante'], CHAOS = [...Array(14)].map((_, i) => String(i).padStart(2, '0')), TERRAS = [...Array(21)].map((_, i) => String(i).padStart(2, '0'));
const js = s => s.replace(/<\/script/gi, '<\\/script'), dado = (id, t) => `<script type="text/plain" id="${id}">${t.replace(/</g, '\\u003c')}</script>`;
const fontes = le(path.join(J, 'fontes/fontes.css')).split('\n.fc0{')[0].replace(/url\(([\w-]+\.woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(path.join(J, 'fontes', f))})`);
const partes = [
  `<style>${fontes}</style>`,
  ...CORPOS.map(k => dado('corpo-' + k, le(path.join(J, 'corpos', k + '.json')))),
  dado('corpo-dragao', le(path.join(A, 'dragao.json'))),
  dado('corpo-movimentos', le(path.join(A, 'movimentos.json'))),
  ...fs.readdirSync(path.join(A, 'sons')).filter(f => f.endsWith('.mp3')).sort().map(f => dado('som-' + f.slice(0, -4), b64(path.join(A, 'sons', f)))),
  ...CHAOS.map(k => dado('chao-' + k, b64(path.join(J, 'cenarios', `chao${k}.webp`)))), dado('capa', b64(path.join(J, 'cenarios/capa.webp'))),
  ...['helena', 'vermithrax', 'ilyra', 'serafiel'].map(k => dado('ret-' + k, b64(path.join(A, 'arte', k + '.webp')))),
  ...TERRAS.map(k => dado('terra-' + k, b64(path.join(J, 'cenarios', `terra${k}.webp`)))),
  dado('licencas', le(path.join(J, 'lib/LICENCA-three.txt')) + '\n\n' + le(path.join(J, 'fontes/LICENCA-OFL.txt')) + '\n\n' + le(path.join(A, 'CREDITOS.txt'))),
  ...[path.join(J, 'lib/three.min.js'), ...['boneco', 'fera', 'som', 'efeitos', 'terrenos', 'jogo'].map(k => path.join(A, k + '.js'))].map(f => `<script>\n${js(le(f))}</script>`)];
const h = le(path.join(A, 'pagina.html')).replace('<!--PARTES-->', () => partes.join('\n')); fs.writeFileSync(path.join(A, 'a-queda-da-coroa.html'), h); console.log((h.length / 1048576).toFixed(1) + ' MB');
