// 5 jogadores simulados de alto nível, cada um com o seu estilo, todos contra todos. uso: pro.js semente segundos
const fs=require('fs'),vm=require('vm'),dir=require('path').join(__dirname,'carrega.js');
let src=fs.readFileSync(dir,'utf8');const le0="le('regras.js')";
src=src.replace("${le('regras.js')}","${le('regras.js').replace('return chance(S, p) + c0','return (globalThis.ESTILO?.[p]?.(S, p, plano, u) || 0) + chance(S, p) + c0')}");
const M=new module.constructor(dir);M.filename=dir;M.paths=module.paths;M._compile(src,dir);const R=M.exports;
// o vm tem o próprio globalThis: descobrimos por uma função de lá
const g=R.novaPartida.constructor('return globalThis')();
const C=R.CARTA,ty=c=>C[c.id].ty,fr=(S,l,p)=>S.loc[l].lado[p].length;
const PRO={
 Agressor:{t:'ataque rápido: enche a mesa cedo e gasta toda a mana',cl:['Animalescos','Insetoides','Elfos','Humanos','Dragões'],e:(S,p,pl)=>S.turno<4?pl.length*.02-S.p[p].en*.02:0},
 Controle:{t:'remove, trava e reage: guarda mana e magias',cl:['Krakens','Demônios','Tritões','Cronomantes','Nagas'],e:(S,p)=>{let a=0;for(let l=0;l<S.loc.length;l++)for(const c of S.loc[l].lado[1-p])a+=c.b+c.m;return -a*.006+(S.p[p].mao.some(c=>ty(c)==='reação')?S.p[p].en*.012:0)}},
 Combo:{t:'segura cartas e explode nos turnos finais',cl:['Gênios','Mortos-Vivos','Elementais','Fadas','Alienígenas'],e:(S,p)=>S.turno<4?S.p[p].mao.length*.02:0},
 Matemático:{t:'só a conta: escolhe a jogada com mais chance de vencer',cl:['Anões','Gigantes','Anjos','Silvanos','Autômatos'],e:()=>0},
 Apostador:{t:'abandona locais perdidos e concentra tudo em três',cl:['Híbridos','Dragões','Gigantes','Demônios','Elementais'],e:(S,p)=>{const d=S.loc.map((_,l)=>R.total(S,l,p)-R.total(S,l,1-p)).sort((a,b)=>b-a);return (Math.max(-4,Math.min(4,d[0]))+Math.max(-4,Math.min(4,d[1])))*.008-Math.max(0,fr(S,0,p)-4)*.01}},
};
const N=Object.keys(PRO),t0=Date.now(),lim=+process.argv[3]*1000;let s=+process.argv[2]*1e6;
const O={n:0,W:{},P:{},duelo:{},carta:{},parada:{},sobra:Array(8).fill(0),sobraN:Array(8).fill(0),vira:0,des:0,lider4:0,lider4N:0,dif:[],perto:0,surra:0,semjogo:Array(8).fill(0),reag:0,prim:0,cheio:0,locW:{},cl:{}};
const inc=(o,k,v=1)=>o[k]=(o[k]||0)+v;
while(Date.now()-t0<lim)for(let i=0;i<5;i++)for(let j=0;j<5;j++){if(i===j)continue;
 const nm=[N[i],N[j]],cls=nm.map((n,k)=>PRO[n].cl[(O.n*(k?3:1)+k+Math.floor(s/7))%5]),dk=cls.map((c,k)=>((O.n>>k)+k)%2?R.CLASSE[c].alt:R.CLASSE[c].deck);
 const G=R.novaPartida(cls[0],cls[1],s+=7919,dk[0],dk[1]);g.ESTILO=nm.map(n=>PRO[n].e);const jog=[new Set,new Set],vistas=[new Set,new Set];let l4=null,lant=null,vir=0;
 while(G.fim===null){for(const p of[0,1])G.p[p].mao.forEach(c=>vistas[p].add(c.id));
  const pl=[R.planoIA(G,0,14),R.planoIA(G,1,14)];for(const p of[0,1]){if(!pl[p].length)O.semjogo[G.turno]++;for(const x of pl[p])jog[p].add(G.p[p].mao.find(c=>c.uid===x.uid).id)}
  R.revelar(G,pl);for(const p of[0,1]){O.sobra[G.turno]+=G.p[p].en;O.sobraN[G.turno]++;const x=R.reacaoIA(G,p);if(x){jog[p].add(G.p[p].mao.find(c=>c.uid===x.uid).id);if(R.reagir(G,p,x))O.reag++}}
  const tn=G.turno;R.encerrar(G);const L=R.placar(G).lider;if(lant!==null&&L!==2&&lant!==2&&L!==lant)vir++;if(L!==2)lant=L;if(tn===4)l4=L;}
 const f=G.fim,pc=R.placar(G);O.n++;if(vir)O.vira++;if(G.turno>6)O.des++;if(l4!==2&&f!==2){O.lider4N++;if(l4===f)O.lider4++}
 const dl=Math.abs(pc.v[0]-pc.v[1]),df=Math.abs(pc.t[0]-pc.t[1]);if(dl<=1)O.perto++;if(dl>=3)O.surra++;
 for(const p of[0,1]){const w=f===p?1:f===2?.5:0;inc(O.W,nm[p],w);inc(O.P,nm[p]);inc(O.duelo,nm[p]+'>'+nm[1-p],w);inc(O.cl,cls[p]+'|n');inc(O.cl,cls[p]+'|w',w);
  for(const id of vistas[p]){const c=O.carta[id]??=[0,0,0,C[id].cl||''];c[0]++;if(jog[p].has(id)){c[1]++;c[2]+=w}}}
}
console.log(JSON.stringify(O));
