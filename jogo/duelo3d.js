// Cena de duelo em 3D: a carta cai, o personagem sai dela, vira de frente para o inimigo e golpeia do jeito da sua classe.
// Uso: const d = Duelo3D.cria(elemento, { calmo }); await d.poe(0, carta); await d.poe(1, carta); await d.golpe(0, { perda: 3 }); d.fim();
// Também: poe(l, c, { pronto }) põe já em pé; golpe(l, { perda, bloqueou, morreu }); pausa(true) para de desenhar; await pula(promessa) corre até o fim sem desenhar.
// carta: { n, cl, c, p, esc, voa, imp, alt, peso, m, art, fig, vol (Image), defende, asa, boca: [x, y], braco: -1 | 0 | 1 }
const GOLPES = { // t: tipo; c: cores (do miolo quente até o fim); n: nome do golpe
  Dragões: { t: 'sopro', n: 'Sopro de fogo', c: ['#fff3c0', '#ff9a1f', '#c42a08'] },
  Nagas: { t: 'sopro', n: 'Jato de veneno', c: ['#e9ffb0', '#6fd32a', '#1d5a18'] },
  Humanos: { t: 'corte', n: 'Golpe de espada', c: ['#ffffff', '#ffe2a6', '#c98a3a'] },
  'Rei Antigo': { t: 'corte', n: 'Sentença do Rei', c: ['#ffffff', '#c9a0ff', '#5a2a9a'] },
  Animalescos: { t: 'garras', n: 'Garras', c: ['#ffffff', '#ffb27a', '#b52b16'] },
  Híbridos: { t: 'garras', n: 'Bote selvagem', c: ['#f4ffd8', '#b4e04a', '#4b7a1c'] },
  Elfos: { t: 'flecha', n: 'Flecha dourada', c: ['#ffffff', '#ffe27a', '#5fb35a'], q: 1 },
  Autômatos: { t: 'flecha', n: 'Salva de foguetes', c: ['#ffffff', '#ffb35a', '#7a5b45'], q: 3 },
  Fadas: { t: 'almas', n: 'Chuva de pó estelar', c: ['#ffffff', '#ffc4ef', '#9a6bff'] },
  'Mortos-Vivos': { t: 'almas', n: 'Almas penadas', c: ['#eafff4', '#58e0a8', '#0d5a4a'] },
  Insetoides: { t: 'enxame', n: 'Enxame', c: ['#ffe07a', '#8a5a12', '#1d1206'] },
  Silvanos: { t: 'brota', n: 'Raízes vivas', c: ['#cfe8a0', '#7a5a34', '#4a3420'], f: 'raiz' },
  Krakens: { t: 'brota', n: 'Tentáculos do abismo', c: ['#bff4ff', '#5a3f86', '#2a1b4a'], f: 'raiz' },
  Gigantes: { t: 'brota', n: 'Terremoto', c: ['#ffe9c8', '#8b7a68', '#5a4c40'], f: 'pedra' },
  Anões: { t: 'soco', n: 'Martelo rúnico', c: ['#fff0c0', '#ff9c30', '#a8440c'] },
  Tritões: { t: 'onda', n: 'Muralha de água', c: ['#f0ffff', '#4fc3e8', '#0e4f86'] },
  Anjos: { t: 'pilar', n: 'Julgamento de luz', c: ['#ffffff', '#ffe9a0', '#e0a83a'], alto: true },
  Demônios: { t: 'pilar', n: 'Fogo do inferno', c: ['#ffd0a0', '#ff3a1a', '#5a0610'] },
  Alienígenas: { t: 'raio', n: 'Feixe de plasma', c: ['#ffffff', '#7affd0', '#1a8a7a'], reto: true },
  Elementais: { t: 'raio', n: 'Relâmpago', c: ['#ffffff', '#9ad0ff', '#4a5ae0'] },
  Gênios: { t: 'giro', n: 'Vórtice de areia', c: ['#fff0c0', '#e8b04a', '#8a5a1a'] },
  Cronomantes: { t: 'tempo', n: 'Tempo quebrado', c: ['#ffffff', '#8fd8ff', '#3a6ab0'] },
};
const Duelo3D = (() => {
  const T = window.THREE, lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = x => (x = lim(x), x * x * (3 - 2 * x)), rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
  const kf = (t, k) => { if (t <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (t < k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * sm((t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[k.length - 1][1]; };
  const tela = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
  const mancha = cor => tela(128, 128, g => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, cor); q.addColorStop(1, cor.slice(0, 7) + '00'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  const W = 1.5, H = 2.02;

  function cria(el, op = {}) {
    const calmo = !!op.calmo, R = new T.WebGLRenderer({ antialias: true, alpha: !!op.transparente }); R.outputEncoding = T.sRGBEncoding; R.setPixelRatio(Math.min(devicePixelRatio || 1, op.nitidez || 2)); el.prepend(R.domElement);
    const S = new T.Scene, cam = new T.PerspectiveCamera(34, 1, .1, 60), frente = new T.DirectionalLight('#fff4e4', .55); S.add(frente, frente.target); if (!op.transparente) { S.background = new T.Color('#170a0b'); S.fog = new T.Fog('#170a0b', 11, 24); }
    const ceu = new T.HemisphereLight('#ffe6cc', '#3a1a1c', .8); S.add(ceu); const sol = new T.DirectionalLight('#ffdcb4', .85); sol.position.set(-2, 5, 5); S.add(sol); const contra = new T.DirectionalLight('#ff6a3a', .5); contra.position.set(0, 3, -5); S.add(contra);
    const luz = new T.PointLight('#ff9a40', 0, 7); S.add(luz);
    const chao = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshStandardMaterial({ roughness: .95, map: tela(1024, 1024, g => { let s = 9; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.fillStyle = '#2c1a1b'; g.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const a = 40 + r() * 18; g.fillStyle = `rgb(${a + 14},${a * .82},${a * .8})`; g.fillRect(x * 128 + (y % 2) * 64 + 3, y * 128 + 3, 122, 122); } for (let i = 0; i < 9000; i++) { g.fillStyle = r() > .5 ? '#ffffff08' : '#00000022'; g.fillRect(r() * 1024, r() * 1024, 3, 3); } }) }));
    chao.material.map.wrapS = chao.material.map.wrapT = T.RepeatWrapping; chao.material.map.repeat.set(5, 5); chao.rotation.x = -Math.PI / 2; S.add(chao);
    // ---- campo de batalha: paisagem pintada em curva ao fundo e chão do lugar, que some aos poucos na pintura
    let lugar = null; const tiraLugar = () => { if (!lugar) return; S.remove(lugar); lugar.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); lugar = null; chao.visible = true; };
    const media = (im, y0, y1) => { const c = document.createElement('canvas'); c.width = c.height = 1; const g = c.getContext('2d'); g.drawImage(im, 0, im.height * y0, im.width, im.height * (y1 - y0), 0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return new T.Color(d[0] / 255, d[1] / 255, d[2] / 255); };
    function cenario(l) { // { fundo, chao, brilho } com imagens já carregadas; null volta ao piso de pedra
      tiraLugar(); const cor = new T.Color('#170a0b'); if (l?.fundo) {
        lugar = new T.Group; const mapa = (im, f) => { const t = new T.Texture(im); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.needsUpdate = true; f?.(t); return t; }, R0 = 15, A = 1.35, alt = R0 * A * l.fundo.height / l.fundo.width, g = new T.CylinderGeometry(R0, R0, alt * 1.8, 64, 1, true, Math.PI - A * 1.25, A * 2.5); // passa das bordas espelhando a pintura
        const f = new T.Mesh(g, new T.MeshBasicMaterial({ map: mapa(l.fundo, t => { t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(-2.5, 1.8); t.offset.x = 1.75; }), side: T.BackSide, fog: false, depthWrite: false })); f.material.color.setScalar(l.brilho || .82); f.position.set(0, alt * (.9 - .27), 3); f.renderOrder = -3; lugar.add(f);
        if (l.chao) { const c = new T.Mesh(new T.CircleGeometry(11, 64), new T.MeshStandardMaterial({ map: mapa(l.chao, t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(5, 5); }), roughness: .9, transparent: true, depthWrite: false, fog: false })); c.material.bumpMap = c.material.map; c.material.bumpScale = .03; c.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vCh;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvCh=position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vCh;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat rc=length(vCh);diffuseColor.a*=1.-smoothstep(4.2,9.5,rc);diffuseColor.rgb*=mix(1.05,.55,smoothstep(1.5,7.,rc));'); }; c.rotation.x = -Math.PI / 2; c.renderOrder = -2; lugar.add(c); }
        S.add(lugar); chao.visible = false; const alto = media(l.fundo, 0, .5), baixo = media(l.fundo, .6, 1); cor.copy(baixo).multiplyScalar(.6); const claro = c => { const m = Math.max(c.r, c.g, c.b, .01); return c.clone().multiplyScalar(1 / m).lerp(new T.Color(1, 1, 1), .45); }; ceu.color.copy(claro(alto)); ceu.groundColor.copy(baixo).multiplyScalar(.6); ceu.intensity = .95; contra.color.copy(claro(alto)); contra.intensity = .8;
      } else { ceu.color.set('#ffe6cc'); ceu.groundColor.set('#3a1a1c'); ceu.intensity = .8; contra.color.set('#ff6a3a'); contra.intensity = .5; }
      if (!op.transparente) { S.background = cor; S.fog.color.copy(cor); }
    }
    const plano = (w, h, map, add) => new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, blending: add ? T.AdditiveBlending : T.NormalBlending }));

    // ---- partículas: um só lote, posição e cor calculadas aqui e tamanho no sombreador
    const NP = 1100, P = [...Array(NP)].map(() => ({ v: 0, d: 0 })), gp = new T.BufferGeometry, ap = new Float32Array(NP * 3), ac = new Float32Array(NP * 4), as = new Float32Array(NP);
    gp.setAttribute('position', new T.BufferAttribute(ap, 3)); gp.setAttribute('cor', new T.BufferAttribute(ac, 4)); gp.setAttribute('tam', new T.BufferAttribute(as, 1));
    const mp = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { esc: { value: 500 } },
      vertexShader: 'attribute vec4 cor;attribute float tam;varying vec4 vC;varying float vS;uniform float esc;void main(){vC=cor;vS=fract(position.x*7.+position.y*3.);vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=tam*esc/-p.z;}',
      fragmentShader: 'varying vec4 vC;varying float vS;void main(){vec2 q=gl_PointCoord-.5;float r=length(q),a=atan(q.y,q.x);float b=smoothstep(.5,.08,r+.055*sin(a*3.+vS*20.)+.03*sin(a*7.+vS*50.));gl_FragColor=vec4(vC.rgb*b*abs(vC.a),b*max(vC.a,0.)*.55);}' }); // alfa negativo = só luz
    const pts = new T.Points(gp, mp); pts.frustumCulled = false; pts.renderOrder = 5; S.add(pts); let ip = 0; const _c = new T.Color, _d = new T.Color;
    const solta = (x, y, z, vx, vy, vz, dur, t0, t1, cores, o = {}) => Object.assign(P[ip = (ip + 1) % NP], { x, y, z, vx, vy, vz, v: dur, d: dur, t0, t1, k: cores.map(c => new T.Color(c)), g: 0, at: 0, op: 1, luz: true, fn: null }, o);
    const estoura = (x, y, z, n, f, cores, o = {}) => { for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), b = rnd(-1, 1), r = Math.sqrt(1 - b * b), q = f * rnd(.3, 1); solta(x, y, z, Math.cos(a) * r * q, b * q + f * .25, Math.sin(a) * r * q, rnd(.35, .8), rnd(.05, .14), .01, cores, { g: 3, at: 1.5, ...o }); } };

    // ---- clarão, golpe em arco e número
    const clarao = plano(1, 1, mancha('#ffffff'), true); clarao.visible = false; S.add(clarao);
    const matArco = () => new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { p: { value: 0 }, a: { value: 1 }, c0: { value: new T.Color }, c1: { value: new T.Color }, g: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float p,a,g;uniform vec3 c0,c1;void main(){float r=length(u),t,w,i;
        if(g<.5){float n=(atan(u.y,u.x)+2.6)/5.2;t=n-(1.-p*1.5);t=(1.-n)-(p*1.5-.55);t=1.-t/.55;i=step(0.,t)*step(t,1.)*t;w=.16*sin(min(t,1.)*2.6)+.01;float d=abs(r-.78+.1*(1.-t))/w;float m=smoothstep(1.,.0,d)*i;gl_FragColor=vec4(mix(c1,c0,smoothstep(.35,.9,m))*m*1.6*a,m*a);}
        else{float m=0.;for(int k=-1;k<=1;k++){float y=u.y*.5-u.x*.86-float(k)*.36,x=u.x*.5+u.y*.86;x=-x;float n=(x+.95)/1.9;float v=smoothstep(p*1.7,p*1.7-.12,n)*smoothstep(p*1.7-1.1,p*1.7-.5,n);m+=smoothstep(.07*sin(clamp(n,0.,1.)*3.14)+.004,0.,abs(y+.1*x*x))*v;}gl_FragColor=vec4(mix(c1*.8,c0,smoothstep(.55,1.,m))*m*a,m*a);}}` });
    const arco = new T.Mesh(new T.PlaneGeometry(2.4, 2.4), matArco()); arco.visible = false; arco.renderOrder = 6; S.add(arco);
    const num = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false, fog: false })); num.visible = false; num.renderOrder = 9; S.add(num);
    const rotulo = (txt, cor) => { num.material.map?.dispose(); num.material.map = tela(640, 160, g => { g.textAlign = 'center'; let z = 132; do g.font = `800 ${z -= 4}px "Alegreya Sans",sans-serif`; while (g.measureText(txt).width > 600); g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#1c0406'; g.strokeText(txt, 320, 122); g.fillStyle = cor; g.fillText(txt, 320, 122); }); num.material.needsUpdate = true; num.scale.set(2.3, .575, 1); };
    // ---- escudo dos defensores
    const matEsc = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { t: { value: 0 }, a: { value: 0 }, h: { value: 0 }, c: { value: new T.Color } }, vertexShader: 'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 u;uniform float t,a,h;uniform vec3 c;float hx(vec2 p){p=abs(p);return max(p.x*.866+p.y*.5,p.y);}void main(){float r=hx(u);vec2 q=u*5.;vec2 s=vec2(1.1547,1.);vec2 g1=mod(q,s*1.)-s*.5,g2=mod(q+s*.5,s)-s*.5;vec2 g=dot(g1,g1)<dot(g2,g2)?g1:g2;float l=smoothstep(.40,.5,hx(g.yx));float b=smoothstep(.93,.88,r);float e=smoothstep(.76,.88,r)*b;float an=atan(u.y,u.x);float ru=step(.55,fract(an*3.82+t*.3))*smoothstep(.62,.64,r)*smoothstep(.72,.70,r);float w=exp(-abs(length(u)-(1.-h)*1.3)*9.)*h;gl_FragColor=vec4(c*(b*.13+l*b*.3+e*1.1+ru*.7+w*.7*b)*a,1.);}' });
    const esc = new T.Mesh(new T.PlaneGeometry(2.2, 2.2, 1, 1), matEsc); esc.visible = false; esc.renderOrder = 7; S.add(esc);

    // ---- personagem: relevo com ossos simples no sombreador (tronco, braço da arma, asas, passos, pano)
    const OSSO = `uniform float uT,uH,uW,uB,uG,uA,uL,uF,uP,uR,uV;
      vec3 osso(vec3 p){float k=clamp(p.y/uH+.5,0.,1.),lado=sign(p.x),b=uW*.17,f=max(0.,abs(p.x)-b);
       if(uV>.5){float q=f*smoothstep(.28,.55,k);float g=uF;p.z+=-sin(g)*q*.95;p.y+=(cos(g*1.0)-1.)*q*.4+sin(g)*q*.34;p.x-=lado*(1.-cos(g))*q*.55;}
       else{p.x+=sin(uT*2.3+p.y*3.4)*f*.05*(1.-k);p.z+=sin(uT*1.9+p.y*4.+p.x*2.)*f*.22*(1.-k*.6);}
       if(uL!=0.){float w=smoothstep(b*.55,b*1.5,p.x*uL)*smoothstep(.22,.42,k);vec2 c=vec2(uL*b*.8,uH*.24);float g=-uA*uL*w;vec2 d=p.xy-c;p.xy=c+mat2(cos(g),sin(g),-sin(g),cos(g))*d;p.z+=abs(uA)*w*.22*uH;}
       float per=smoothstep(.46,.0,k);p.z+=lado*sin(uP)*per*uR*uH;p.y+=max(0.,lado*cos(uP))*per*uR*uH*.35;
       p.z*=1.+.05*sin(uT*2.1)*smoothstep(.45,.75,k)*smoothstep(1.,.75,k);p.x*=1.+.012*sin(uT*2.1)*smoothstep(.4,.75,k);
       float tw=uG*smoothstep(.2,.95,k);p.xz=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*p.xz;
       float an=uB*smoothstep(.12,1.,k),y=p.y+uH*.5;p.z+=sin(an)*y*.8;p.y-=(1.-cos(an))*y*.8;p.x+=sin(uT*1.1)*.012*k*k*uH;return p;}`;
    function figura(c) {
      const nx = 96, ny = Math.round(nx * c.fig.height / c.fig.width), k = document.createElement('canvas'); k.width = nx + 1; k.height = ny + 1; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(c.vol, 0, 0, nx + 1, ny + 1); const d = g.getImageData(0, 0, nx + 1, ny + 1).data;
      const e = Math.min(1.5 * c.esc / c.fig.height, 3 / c.fig.width), w = c.fig.width * e, h = c.fig.height * e, tx = new T.Texture(c.fig); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4; tx.needsUpdate = true;
      const u = { uT: { value: Math.random() * 9 }, uH: { value: h }, uW: { value: w }, uB: { value: 0 }, uG: { value: 0 }, uA: { value: 0 }, uL: { value: c.braco || 0 }, uF: { value: 0 }, uP: { value: 0 }, uR: { value: 0 }, uV: { value: c.asa ? 1 : 0 } }, G = new T.Group;
      for (const s of [1, -1]) {
        const q = new T.PlaneGeometry(w, h, nx, ny), p = q.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, s * d[i * 4] / 255 * .16 * h * (s > 0 ? 1 : .15)); q.computeVertexNormals();
        const m = new T.MeshStandardMaterial({ map: tx, alphaTest: .5, roughness: .6, metalness: .1, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: s > 0 ? .4 : .06, side: T.DoubleSide, color: s > 0 ? '#ffffff' : '#4a3c3a' });
        m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + OSSO).replace('#include <begin_vertex>', 'vec3 transformed=osso(position);'); }; m.customProgramCacheKey = () => 'osso';
        const M = new T.Mesh(q, m); M.position.y = h / 2; M.frustumCulled = false; G.add(M);
      }
      return { G, u, w, h };
    }
    // ---- personagem 3D com esqueleto (Boneco3D), quando a carta traz `corpo`
    const ARMA = { Humanos: 'espada', Demônios: 'espada', Anjos: 'espada', Anões: 'martelo', Tritões: 'tridente', Cronomantes: 'cajado', Elfos: 'arco', 'Rei Antigo': 'espada' }, LAM = { 'Rei Antigo': '#b98aff', Demônios: '#ff5a30', Anjos: '#ffe9a0' };
    async function corpo3d(c) {
      const bo = await Boneco3D.cria(c.corpo, { aro: (GOLPES[c.cl] || GOLPES.Humanos).c[1], arma: ARMA[c.cl], corArma: LAM[c.cl], parte: { Nagas: 'cauda', Krakens: 'tentaculos', Alienígenas: 'olhos', Elementais: 'orbes' }[c.cl], asas: { Anjos: 'penas', Fadas: 'borboleta', Insetoides: 'inseto' }[c.cl] }), G = new T.Group, dr = bo.tipo === 'dragao', h = dr ? Math.min(2.0, 1.2 * c.esc) : Math.min(2.3, 1.5 * c.esc); bo.g.scale.setScalar(h); G.add(bo.g); bo.repouso = dr ? '' : ARMA[c.cl] && ARMA[c.cl] !== 'arco' ? 'guarda' : 'punhos'; if (!dr) { bo.toca(bo.repouso, { ini: Math.random() }); } for (let i = 0; i < 6; i++) bo.passo(.03);
      bo.G = G; bo.h = h; bo.w = h * (dr ? 1.3 : .55); G.traverse(m => { if (m.material && !bo.mats.includes(m.material)) bo.mats.push(m.material); }); bo.corte = new T.Plane(new T.Vector3(0, 1, 0), -.075); for (const m of bo.mats) m.clippingPlanes = [bo.corte]; return bo;
    }
    const RAS = 14, matRas = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }), rasto = [0, 1].map(() => { const g = new T.BufferGeometry, ix = []; g.setAttribute('position', new T.BufferAttribute(new Float32Array(RAS * 6), 3)); g.setAttribute('color', new T.BufferAttribute(new Float32Array(RAS * 6), 3)); for (let i = 0; i < RAS - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); const m = new T.Mesh(g, matRas); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; S.add(m); return { m, L: [], a: 0 }; });
    function risca(a, dt) { const r = rasto[a.l], b = a.bo; r.a += ((a.risca ? 1 : 0) - r.a) * (1 - Math.exp(-dt * 18)); r.L.unshift(b.base.x, b.base.y, b.base.z, b.ponta.x, b.ponta.y, b.ponta.z); r.L.length = Math.min(r.L.length, RAS * 6); r.m.visible = r.a > .02; if (!r.m.visible) return; const p = r.m.geometry.attributes.position, c = r.m.geometry.attributes.color, K = (GOLPES[a.c.cl] || GOLPES.Humanos).c; _c.set(K[1]); for (let i = 0; i < RAS; i++) { const j = Math.min(i * 6, r.L.length - 6), q = r.a * (1 - i / (RAS - 1)) ** 1.6 * .8; for (let k = 0; k < 6; k++) { p.array[i * 6 + k] = r.L[j + k]; c.array[i * 6 + k] = [_c.r, _c.g, _c.b][k % 3] * q * (k < 3 ? .1 : 1); } } p.needsUpdate = c.needsUpdate = true; }
    R.localClippingEnabled = true;
    const volta = (a, fade = .3) => { if (a.bo && a.bo.repouso) a.bo.toca(a.bo.repouso, { fade }); };
    const EIXO = ['spine', 'chest', 'neck', 'head', 'clavR', 'upR', 'foreR', 'handR', 'clavL', 'upL', 'foreL', 'handL'];
    function face(c, vazia) {
      return tela(615, 825, g => { g.fillStyle = '#1a0d0e'; g.fillRect(0, 0, 615, 825); g.drawImage(c.art, 18, 18, 579, 693); const cor = (GOLPES[c.cl] || GOLPES.Humanos).c[1];
        if (vazia) { g.fillStyle = '#0d0405cc'; g.fillRect(18, 18, 579, 693); g.strokeStyle = cor; for (const [r, l] of [[215, 7], [185, 3], [90, 3]]) { g.lineWidth = l; g.beginPath(); g.arc(307, 370, r, 0, 7); g.stroke(); } g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 7; i++) { const q = i * 3 * Math.PI * 2 / 7 - 1.57; g.lineTo(307 + 185 * Math.cos(q), 370 + 185 * Math.sin(q)); } g.stroke(); }
        if (c.mold) g.drawImage(c.mold, 0, 0, 615, 825); else { g.strokeStyle = '#c8953c'; g.lineWidth = 16; g.strokeRect(8, 8, 599, 809); } g.fillStyle = '#f8ece0'; g.textAlign = 'center'; let z = 46; do g.font = `700 ${z--}px Cormorant,Georgia,serif`; while (g.measureText(c.n).width > (c.mold ? 470 : 560)); g.fillText(c.n, 307, c.mold ? 769 : 775);
        for (const [x, k, n] of [[62, '#1f5fb5', c.c], [553, '#ef8420', c.p]]) { g.fillStyle = k; g.beginPath(); g.arc(x, 62, 46, 0, 7); g.fill(); g.fillStyle = k === '#ef8420' ? '#1c0d04' : '#fff'; g.font = '800 62px "Alegreya Sans",sans-serif'; g.fillText(n, x, 83); } });
    }
    const A = [null, null], velhos = []; let geracao = 0;
    // Quem sai de cena só é apagado da memória duas saídas depois: assim os shaders prontos servem para a cena seguinte.
    const some = o => { if (!o) return; if (o.bo) { rasto[o.l].L.length = 0; rasto[o.l].a = 0; rasto[o.l].m.visible = false; } S.remove(o.g); velhos.push(o); while (velhos.length > 2) apaga(velhos.shift()); };
    const apaga = o => { o.bo?.fim(); o.g.traverse(m => { m.geometry?.dispose(); if (m.material) { m.material.map?.dispose(); m.material.dispose(); } }); };
    function ator(l, c, bo) {
      const f = bo ? { G: bo.G, h: bo.h, w: bo.w, u: null, bo } : figura(c), g = new T.Group, s = l ? -1 : 1, deita = (m, y) => (m.rotation.x = -Math.PI / 2, m.position.y = y, m), carta = new T.Group;
      const pl = t => new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshStandardMaterial({ map: t, roughness: .55, transparent: true, emissive: '#fff', emissiveMap: t, emissiveIntensity: .28 }));
      const cx = new T.Mesh(new T.BoxGeometry(W, .05, H), new T.MeshStandardMaterial({ color: '#6b4a22', roughness: .5, metalness: .5 })), cheia = deita(pl(face(c)), .072), vaz = deita(pl(face(c, true)), .069), som = deita(plano(1.5, .8, mancha('#000000')), .078), aura = deita(plano(3.6, 3.6, mancha((GOLPES[c.cl] || GOLPES.Humanos).c[1]), true), .012); cx.position.y = .042;
      carta.add(cx, vaz, cheia); const pivo = new T.Group; pivo.add(f.G); g.add(aura, carta, som, pivo); som.scale.setScalar(lim(f.w / 1.5, .5, 1.5)); S.add(g);
      return { l, s, c, eb: 0, eg: 0, gv: 0, g, carta, cheia, som, aura, pivo, ...f, x0: 0, t: 0, nasce: 0, passo: 0, pose: { x: 0, y: 0, z: 0, gira: 0, b: 0, g: 0, a: 0, r: 0, f: 0, tom: 0, tz: 0 } };
    }
    const arruma = () => { const lg = A.map(a => a ? Math.max(W, a.w * .55) : W), meio = Math.max(.92, (lg[0] + lg[1]) / 4 + .22); for (const a of A) if (a) a.x0 = A[0] && A[1] ? -a.s * meio : 0; };
    // ---- visão do campo: os seus de costas para a câmera, os inimigos de frente, em duas fileiras de cada lado
    let tropa = []; const LUG = [[-.62, 1.15], [.62, 1.15], [-.98, 2.6], [.98, 2.6]];
    const placa = c => { const m = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false, fog: false, map: tela(512, 150, g => { let z = 46; do g.font = `700 ${z -= 2}px "Alegreya Sans",sans-serif`; while (g.measureText(c.n.split(',')[0]).width > 380); const w = g.measureText(c.n.split(',')[0]).width + 104, x = 256 - w / 2; g.fillStyle = '#0c0908d8'; g.beginPath(); g.rect(x, 44, w, 64); g.fill(); g.fillStyle = '#ef8420'; g.beginPath(); g.arc(x + 36, 76, 42, 0, 7); g.fill(); g.textAlign = 'center'; g.fillStyle = '#1c0d04'; g.font = '800 58px "Alegreya Sans",sans-serif'; g.fillText(c.p, x + 36, 95); g.fillStyle = '#fff'; g.textAlign = 'left'; g.font = `700 ${z}px "Alegreya Sans",sans-serif`; g.fillText(c.n.split(',')[0], x + 88, 91); }) })); m.scale.set(1.3, .38, 1); m.renderOrder = 9; return m; };
    const tiraCampo = () => { for (const a of tropa) { S.remove(a.g); apaga(a); } tropa = []; };
    async function campo(L) { // L: [{ l, c }], l = 0 seu, 1 inimigo
      tiraCampo(); const ger = geracao, n = [0, 0], tot = [0, 1].map(l => L.filter(x => x.l === l).length); if (!calmo) pit = 1.1;
      for (const { l, c } of L) {
        const bo = c.corpo ? await corpo3d(c) : null; if (ger !== geracao) { bo?.fim(); return; }
        const f = bo ? { G: bo.G, h: bo.h, w: bo.w, u: null, bo } : figura(c), g = new T.Group, pivo = new T.Group, k = n[l]++, s = l ? -1 : 1, e = Math.min(.8, 1.35 / f.w, 1.35 / f.h), [x, z] = tot[l] === 1 ? [0, 1.5] : LUG[k];
        const cx = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshStandardMaterial({ map: face(c), roughness: .55, transparent: true, emissive: '#fff', emissiveMap: null, emissiveIntensity: 0 })); cx.rotation.x = -Math.PI / 2; cx.rotation.z = l ? Math.PI : 0; cx.position.y = .03;
        const som = plano(1.2, .7, mancha('#000000')); som.rotation.x = -Math.PI / 2; som.position.y = .05; pivo.add(f.G); const pl = placa(c); g.add(cx, som, pivo, pl); g.scale.setScalar(e); g.position.set(x, 0, s * z * (l ? 1.05 : 1)); S.add(g);
        if (bo) { bo.g.rotation.y = (l ? 0 : Math.PI) + (bo.tipo === 'dragao' ? .75 * (x < 0 ? 1 : -1) * s : 0); bo.g.scale.setScalar(bo.h); } else f.G.rotation.y = l ? 0 : Math.PI;
        tropa.push({ l, c, g, pivo, pl, t: 0, i: tropa.length, ...f }); await new Promise(r => setTimeout(r, 0)); if (ger !== geracao) return;
      }
    }
    function moveCampo(dt) {
      for (const a of tropa) {
        a.t += dt; const n = calmo ? 1 : lim((a.t - .1) / .8), q = sm(n), vo = a.c.voa ? .4 + (calmo ? 0 : .06 * Math.sin(agora * 1.9 + a.i)) : 0;
        if (a.bo) { a.bo.corte.constant = n < 1 ? -.04 : 1e3; a.pivo.position.y = .05 + vo * q - (1 - q) * a.h * 1.02; a.bo.passo(calmo ? 0 : dt); } else { a.u.uT.value += dt; a.pivo.position.y = .05 + vo * q; a.pivo.rotation.x = -(1 - q) * 1.5 * (a.l ? 1 : -1); }
        a.pl.position.set(0, a.h + vo + .3, 0); a.pl.material.opacity = q;
      }
    }
    const boca = a => { if (a.bo) return (a.bo.tipo === 'dragao' || a.c.cl === 'Nagas' ? a.bo.bocaP : a.bo.maoP).clone().applyMatrix4(a.bo.g.matrixWorld); const [bx, by] = a.c.boca || [.5, .82]; const lx = (bx - .5) * a.w, v = new T.Vector3(lx, by * a.h, .14 * a.h); a.pivo.updateWorldMatrix(true, true); return v.applyMatrix4(a.G.matrixWorld); };
    const peito = a => new T.Vector3(a.g.position.x + a.pivo.position.x, a.pivo.position.y + a.h * .52, .15);

    // ---- relógio e filas
    let agora = 0, vivo = true, manual = false, ult = 0; const fila = []; const roda = (dur, fn, fim) => new Promise(r => fila.push({ t: 0, dur, fn, r: () => { fim?.(); r(); } })); const espera = s => roda(s, () => { });
    let yaw = 0, pit = .44, yA = 0, pA = .44, // câmera aérea: olha do alto e desce de cima quando a cena abre
       mx = 0, my = 0, foco = 0, zoom = 1, focoA = 0, zoomA = 1, larg = 3, largA = 3, alt = .9, altA = .9, treme = 0, vira = 0, viraA = 0;

    function quadro(dt, cego) {
      agora += dt; for (let i = fila.length - 1; i >= 0; i--) { const f = fila[i]; f.t += dt; f.fn(Math.min(f.t, f.dur), dt); if (f.t >= f.dur) { fila.splice(i, 1); f.r(); } }
      for (const a of A) if (a) {
        a.t += dt; const p = a.pose, k = 1 - Math.exp(-dt * 16), vo = a.c.voa ? sm((a.nasce - .55) / .45) : 0, u = a.u; a.g.position.x += (a.x0 - a.g.position.x) * (1 - Math.exp(-dt * 7));
        if (a.bo) { // corpo com esqueleto: sobe por dentro da carta, vira para o inimigo e se move por captura
          const b = a.bo, n = a.nasce, q = sm(n / .8); a.pivo.visible = n > 0; b.corte.constant = n < 1 ? -.075 : 1e3; // em pé, o corte vai para longe: tirar o plano obrigaria a recompilar o shader
          a.pivo.position.set(p.x, .08 + p.y - (1 - q) * a.h * 1.02 + vo * (.42 + (calmo ? 0 : .07 * Math.sin(agora * 1.9 + a.l))), p.z + .1); a.pivo.rotation.set(0, 0, 0); b.g.rotation.y = a.s * ((b.tipo === 'dragao' ? 1.42 : .92) * sm((n - .55) / .45) + (a.gv += (p.gira - a.gv) * (1 - Math.exp(-dt * 9)))); b.g.scale.set(a.s * a.h, a.h, a.h);
          a.eb += (p.b - a.eb) * k; a.eg += (p.g - a.eg) * k; for (const o of b.tipo === 'dragao' ? ['hips'] : EIXO) { const e = b.extra[o] || (b.extra[o] = new T.Euler); e.set(a.eb * .75, a.eg * .5 * a.s, 0); } b.tom.value = p.tom * .7; b.asa = p.f; b.passo(calmo ? 0 : dt); if (b.arma) risca(a, dt);
          a.som.position.x = p.x; a.som.position.z = p.z + .15; a.som.material.opacity = n * (a.c.voa ? .55 : .85); a.aura.material.opacity = .13 + .5 * Math.sin(Math.PI * n); continue;
        }
        u.uT.value += dt; for (const [n, v] of [['uB', p.b], ['uG', p.g], ['uA', p.a], ['uR', p.r]]) u[n].value += (v - u[n].value) * k; u.uP.value += dt * 11;
        const bate = calmo ? 0 : Math.sin(agora * (a.c.esc > 1.5 ? 3.1 : 4.2) + a.l * 2); u.uF.value = a.c.asa ? .12 + bate * .42 + p.f : 0;
        const n = a.nasce, em = 1 + 2.0 * (n - 1) ** 3 + 1.0 * (n - 1) ** 2; a.pivo.visible = n > 0; a.pivo.rotation.set(-Math.PI / 2 * (1 - em), 0, p.tz); a.G.rotation.y = a.s * (.62 * sm((n - .6) / .4) + p.gira); a.G.scale.set(a.s * (.55 + .45 * n), .55 + .45 * n, .02 + .98 * sm(n * 1.3));
        a.pivo.position.set(p.x, .08 + p.y + vo * (.42 + (calmo ? 0 : .07 * Math.sin(agora * 1.9 + a.l) - bate * .025 * a.c.esc)), p.z + .15); a.som.position.x = p.x; a.som.position.z = p.z + .15; a.som.material.opacity = n * (a.c.voa ? .55 : .85); a.aura.material.opacity = .13 + .5 * Math.sin(Math.PI * n);
        a.G.children.forEach((m, i) => { m.material.emissive.setRGB(1, 1 - p.tom * .8, 1 - p.tom * .85); m.material.emissiveIntensity = (i ? .06 : .4) + p.tom * .8; });
      }
      if (tropa.length) moveCampo(dt);
      for (let i = 0; i < NP; i++) { const q = P[i]; if (q.v <= 0) { as[i] = 0; continue; } q.v -= dt; const k = 1 - lim(q.v / q.d), f = Math.exp(-q.at * dt); if (q.fn) q.fn(q, k, dt); else { q.vx *= f; q.vy = q.vy * f - q.g * dt; q.vz *= f; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < .03 && q.g > 0) { q.y = .03; q.vy *= -.3; } }
        ap[i * 3] = q.x; ap[i * 3 + 1] = q.y; ap[i * 3 + 2] = q.z; as[i] = q.t0 + (q.t1 - q.t0) * k; const j = Math.min(q.k.length - 2, Math.floor(k * (q.k.length - 1))); _c.copy(q.k[j]).lerp(q.k[j + 1], k * (q.k.length - 1) - j); const o = q.op * Math.min(1, k * 12) * (1 - k * k); ac[i * 4] = _c.r; ac[i * 4 + 1] = _c.g; ac[i * 4 + 2] = _c.b; ac[i * 4 + 3] = q.luz ? -o : o; }
      for (const n of ['position', 'cor', 'tam']) gp.attributes[n].needsUpdate = true;
      // câmera: acompanha quem age e abre para caber os dois
      const e = 1 - Math.exp(-dt * 4.2); foco += (focoA - foco) * e; zoom += (zoomA - zoom) * e; larg += (largA - larg) * e; alt += (altA - alt) * e; yaw += (yA + mx * .5 - yaw) * e * 1.6; pit += (pA + my * .22 - pit) * e * 1.6; vira += (viraA - vira) * e * 1.7; treme *= Math.exp(-dt * 6);
      const w = el.clientWidth || 300, h = el.clientHeight || 300; if (R.domElement.clientWidth !== w || R.domElement.clientHeight !== h) { R.setSize(w, h, true); cam.aspect = w / h; cam.updateProjectionMatrix(); mp.uniforms.esc.value = h * R.getPixelRatio() * 1.6; }
      const tg = Math.tan(cam.fov * Math.PI / 360), r = Math.max(larg / (2 * tg * cam.aspect), alt * 2.75 / (2 * tg)) / zoom + .8, Y = yaw * (1 - vira), Q = pit * (1 - vira), tr = calmo ? 0 : treme * Math.sin(agora * 62); cam.position.set(foco + Math.sin(Y) * Math.cos(Q) * r, alt * .95 + Math.sin(Q) * r + tr, Math.cos(Y) * Math.cos(Q) * r); cam.lookAt(foco, alt * .8 + tr * .5, 0);
      if (tropa.length) { const d = Math.max(3.1 / (2 * tg * cam.aspect), 3.9 / (2 * tg)) + (tropa.every(a => Math.abs(a.g.position.z) < 2) ? .7 : 2.2), Yc = yaw * .9, Qc = Math.max(.12, pit + (cam.aspect < 1 ? .08 : 0)); cam.position.set(Math.sin(Yc) * Math.cos(Qc) * d, .6 + Math.sin(Qc) * d, Math.cos(Yc) * Math.cos(Qc) * d); cam.lookAt(0, .8, -.4); } clarao.quaternion.copy(cam.quaternion); frente.position.copy(cam.position); frente.target.position.set(foco, .6, 0);
      if (!cego) { R.render(S, cam); feitos++; }
    }
    let feitos = 0, parado = false, pedido = 0; const ritmo = op.ritmo || 1, laco = n => { if (!vivo || parado) return; pedido = requestAnimationFrame(laco); const dt = Math.min(.05, (n - ult) / 1000 || .016) * ritmo; ult = n; if (!manual) quadro(dt); }; pedido = requestAnimationFrame(laco);
    const pausa = p => { if (p === parado) return; parado = p; cancelAnimationFrame(pedido); if (!p) { ult = performance.now(); pedido = requestAnimationFrame(laco); } };
    // Corre o tempo sem desenhar até a promessa terminar (ou até 20 s de cena, por segurança).
    const pula = async pr => { let ok = false; pr.then(() => { ok = true; }, () => { ok = true; }); for (let i = 0; i < 400 && !ok; i++) { quadro(.05, true); for (let j = 0; j < 6; j++) await null; } };
    const zera = () => { geracao++; for (const f of fila.splice(0)) { f.fn(f.dur === 1e9 ? 0 : f.dur, 0); f.r(); } for (const q of P) q.v = 0; num.visible = clarao.visible = arco.visible = esc.visible = false; luz.intensity = treme = 0; }; // nada sobra para a próxima cena
    const larga = m => { S.remove(m); m.traverse(x => { x.geometry?.dispose(); if (x.material) { x.material.map?.dispose(); x.material.dispose(); } }); };
    R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); op.aoCair?.(); });
    const enquadra = () => { const v = A.filter(Boolean); if (!v.length) return; altA = Math.max(...v.map(a => a.h * .56 + (a.c.voa ? .42 : 0))); altA = Math.max(altA, .9); largA = v.length > 1 ? Math.abs(v[0].x0 - v[1].x0) + Math.max(W, v[0].w * .72) / 2 + Math.max(W, v[1].w * .72) / 2 + .1 : Math.max(2.3, v[0].w * 1.05); focoA = v.length > 1 ? (v[0].x0 - Math.max(W, v[0].w * .72) / 2 + v[1].x0 + Math.max(W, v[1].w * .72) / 2) / 2 : 0; zoomA = 1; };

    async function poe(l, c, o = {}) {
      if (!calmo && !A[0] && !A[1]) pit = 1.2; // cena vazia: a câmera começa no alto e desce
      const ger = geracao, bo = c.corpo && window.Boneco3D !== null && typeof Boneco3D === 'object' ? await corpo3d(c) : null; if (ger !== geracao) { bo?.fim(); return; } // a cena já foi pulada
      some(A[l]); const a = A[l] = ator(l, c, bo); arruma(); a.g.position.x = a.x0; enquadra(); const cor = (GOLPES[c.cl] || GOLPES.Humanos).c, pesa = c.imp || .02;
      if (calmo || o.pronto) { a.nasce = 1; a.cheia.visible = false; return; }
      let caiu = false; await roda(.5, t => { const q = 1 - (1 - t / .5) ** 3; a.carta.position.set(0, (1 - q) * 2.6, (1 - q) * 2.4); a.carta.rotation.set((1 - q) * 1.1, 0, (1 - q) * a.s * .7); if (q > .97 && !caiu) { caiu = true; toca('toca', 'queda'); treme = pesa * 1.3; for (let i = 0; i < 18; i++) { const z = rnd(0, 6.28); solta(a.g.position.x + Math.cos(z) * .7, .06, Math.sin(z) * .9, Math.cos(z) * rnd(.6, 1.8), rnd(.1, .5), Math.sin(z) * rnd(.6, 1.8), rnd(.5, .9), .15, .5, ['#8a7468', '#5a4a44'], { luz: false, op: .35, at: 3 }); } } });
      a.carta.position.set(0, 0, 0); a.carta.rotation.set(0, 0, 0); await roda(1.15, (t, dt) => { a.cheia.material.opacity = 1 - lim(t / .3); a.cheia.visible = t < .3; a.nasce = lim((t - .1) / 1.0); a.pose.f = -.5 * Math.sin(Math.PI * a.nasce); luz.color.set(cor[1]); luz.position.set(a.g.position.x, .7, .6); luz.intensity = 2.2 * Math.sin(Math.PI * a.nasce); if (Math.random() < dt * 90 && t < .8) { const z = rnd(0, 6.28), r = rnd(.2, .65); solta(a.g.position.x + Math.cos(z) * r, .1, Math.sin(z) * r, 0, rnd(.8, 2.2), 0, rnd(.5, 1), rnd(.05, .12), .01, cor); } });
      a.nasce = 1; luz.intensity = 0; a.pose.f = 0; treme = pesa * (c.voa ? .3 : 1);
    }

    // ---- golpes. Cada um devolve o instante do impacto; `acerta` cuida do alvo
    function brilha(v, cor, tam, dur = .35) { clarao.material.color.set(cor); clarao.position.copy(v); clarao.visible = true; luz.color.set(cor); luz.position.set(v.x, v.y, v.z + .9); roda(dur, t => { const k = 1 - t / dur; clarao.material.opacity = k * .55; clarao.scale.setScalar(tam * (1.3 - k * .5)); luz.intensity = 1.5 * k; }, () => { clarao.visible = false; luz.intensity = 0; }); }
    const investe = (a, x, dur, t) => { a.pose.x = x; a.pose.r = .1 * Math.sin(Math.PI * lim(t / dur)); };
    // Corre até o inimigo e bate de verdade: o impacto cai no quadro em que a lâmina (ou a garra) desce.
    async function avanca3d(a, b, garra, acerta, cor) {
      const bo = a.bo, alcance = garra ? .42 : .74, alvo = b.x0 - a.x0 - a.s * (alcance * a.h * .72 + b.w * .22), p = a.pose; focoA = b.x0 * .5; zoomA = 1.2; const passo = Math.max(.42, Math.abs(alvo) / 3.4);
      bo.toca('corre', { fade: .14, vel: 1.25 }); p.gira = .3; await roda(passo, t => { p.x = alvo * kf(t, [[0, 0], [passo * .3, .2], [passo, 1]]); });
      const G = garra ? [['garra2', .25, .66, 1.15], ['garra', .8, 1.52, 1.2]] : [['corte1', .62, 1.14, 1.05], ['corte2', .42, .95, 1]];
      for (let i = 0; i < 2; i++) { const [n, ini, bate, vel] = G[i], tb = (bate - ini) / vel; bo.toca(n, { fade: i ? .2 : .16, vel, ini }); await roda(tb * .45, () => { }); a.risca = true; await roda(tb * .55, () => { }); const v = peito(b); v.x -= a.s * .18; v.z = .35;
        if (garra) { arco.position.copy(v); arco.position.z = .8; arco.scale.set(a.s * .85, .85, 1); arco.rotation.z = i ? 0 : .5; const m = arco.material.uniforms; m.g.value = 1; m.c0.value.set(cor[0]); m.c1.value.set(cor[1]); arco.visible = true; roda(.36, q => { m.p.value = 1 - (1 - q / .36) ** 2; m.a.value = 1 - sm((q - .2) / .16); }, () => { arco.visible = false; }); }
        estoura(v.x, v.y, v.z, i ? 30 : 16, 3.4, cor); acerta(i, !i); await roda(i ? .32 : .16, () => { }); a.risca = false; }
      bo.toca('corre', { fade: .25, vel: -1.1 }); focoA = 0; zoomA = 1; await roda(.6, t => { p.x = alvo * (1 - sm(t / .6)); }); p.gira = 0; volta(a);
    }
    async function corpoACorpo(a, b, garra, acerta, cor) {
      if (a.bo) return avanca3d(a, b, garra, acerta, cor);
      const alvo = (b.x0 - a.x0) * 1 - a.s * (.42 + (b.w * .16 + a.w * .16)), L = a.c.braco || a.s; let deu = false; focoA = b.x0 * .55; zoomA = 1.16;
      await roda(1.75, t => {
        const p = a.pose; p.x = kf(t, [[.0, 0], [.22, -a.s * .16], [.62, alvo], [.95, alvo + a.s * .05], [1.65, 0]]); p.y = garra ? .55 * Math.sin(Math.PI * lim((t - .3) / .36)) : .05 * Math.abs(Math.sin(t * 13)) * (t > .22 && t < 1.6 ? 1 : 0); p.r = garra ? kf(t, [[.2, 0], [.35, .16], [.6, .02], [1, 0], [1.2, .08], [1.6, 0]]) : kf(t, [[.2, 0], [.3, .13], [.55, .1], [.68, .02], [.95, 0], [1.1, .1], [1.6, 0]]);
        p.b = kf(t, [[0, 0], [.25, -.25], [.52, -.3], [.68, .5], [.9, .42], [1.3, 0]]); p.g = kf(t, [[0, 0], [.25, .5 * L], [.54, .75 * L], [.7, -.65 * L], [.92, -.5 * L], [1.35, 0]]); p.a = kf(t, [[0, 0], [.28, 1.1], [.54, 1.55], [.69, -.75], [.95, -.6], [1.4, 0]]);
        if (t > .58 && !deu) { deu = true; const v = peito(b); v.x -= a.s * .15; v.z = .75; arco.position.copy(v); arco.scale.set(a.s, 1, 1); arco.rotation.z = garra ? 0 : -.35 * a.s; const m = arco.material.uniforms; m.g.value = garra ? 1 : 0; m.c0.value.set(cor[0]); m.c1.value.set(cor[1]); arco.visible = true; roda(.42, q => { m.p.value = 1 - (1 - q / .42) ** 2; m.a.value = 1 - sm((q - .24) / .18); }, () => { arco.visible = false; }); espera(.09).then(() => { estoura(v.x, v.y, v.z - .3, 26, 3.4, cor); acerta(1); }); }
      });
    }
    const conjura = (a, dur, solta1, fim = .5) => a.bo ? conjura3d(a, dur, solta1, fim) : roda(dur + fim, t => { const p = a.pose; p.b = kf(t, [[0, 0], [solta1 * .8, -.3], [solta1 + .12, .34], [dur, .28], [dur + fim, 0]]); p.g = kf(t, [[0, 0], [solta1 * .8, -.25 * a.s], [solta1 + .1, .2 * a.s], [dur + fim, 0]]); p.a = kf(t, [[0, 0], [solta1 * .8, 1.2], [solta1 + .15, .5], [dur, .5], [dur + fim, 0]]); p.x = kf(t, [[0, 0], [solta1 * .8, -a.s * .12], [solta1 + .12, a.s * .12], [dur + fim, 0]]); p.f = kf(t, [[0, 0], [solta1 * .8, -.55], [solta1 + .15, .3], [dur + fim, 0]]); });
    function conjura3d(a, dur, s, fim) { // o gesto chega ao auge no instante em que o poder sai
      const b = a.bo, p = a.pose, dr = b.tipo === 'dragao', flecha = ARMA[a.c.cl] === 'arco', G = b.arma && !flecha ? ['corte1', .3, 1.0] : ['conjura', .2, .85]; if (flecha) b.extra.upL = b.extra.upL || new T.Euler; else if (!dr) b.toca(G[0], { fade: .2, ini: G[1], vel: (G[2] - G[1]) / Math.max(.3, s) }); let v = false; if (b.arma && !flecha) a.risca = true;
      return roda(dur + fim, t => { if (flecha) { b.puxa = kf(t, [[0, 0], [s * .92, 1], [s, 0]]); } if (dr) { b.recuo = kf(t, [[0, 0], [s * .85, 1], [s + .1, 0]]); b.sopro = kf(t, [[s * .8, 0], [s + .12, 1], [dur, 1], [dur + fim, 0]]); p.x = a.s * kf(t, [[0, 0], [s * .85, -.14], [s + .12, .12], [dur, .06], [dur + fim, 0]]); } p.f = kf(t, [[0, 0], [s * .8, -.7], [s + .15, .5], [dur + fim, 0]]); if (t > dur * .8 && !v) { v = true; a.risca = false; if (!dr && !flecha) volta(a, .4); } }, () => { a.risca = false; });
    }
    const EF = {
      async sopro(a, b, cor, acerta) { // a cabeça recua, enche o peito e solta um jato contínuo pela boca
        let ac = 0, ult = -9; const corpo = conjura(a, 1.75, .55); zoomA = 1.06;
        await roda(1.95, (t, dt) => { const o = boca(a); if (t < .55) { if (Math.random() < dt * 70) { const z = rnd(0, 6.28), r = rnd(.25, .5); solta(o.x + Math.cos(z) * r, o.y + Math.sin(z) * r, o.z, -Math.cos(z) * r * 3, -Math.sin(z) * r * 3, 0, .3, .05, .02, cor); } return; }
          if (t < 1.6) { ac += dt * 210; const v = peito(b), d = v.sub(o), L = d.length(), V = L / .34; d.normalize(); while (ac > 1) { ac--; const e = .17; solta(o.x + rnd(-.03, .03), o.y + rnd(-.03, .03), o.z, (d.x + rnd(-e, e)) * V, (d.y + rnd(-e, e)) * V, (d.z + rnd(-e, e)) * V, rnd(.36, .6), rnd(.1, .18), rnd(.6, 1), cor, { at: 1.1, g: -.9, op: .5 }); if (Math.random() < .14) solta(o.x + d.x * L * .8, o.y + d.y * L * .8, o.z, d.x * 1.5, rnd(.8, 1.7), rnd(-.4, .4), rnd(.7, 1.2), .3, 1.1, ['#4a3a36', '#1c1413'], { luz: false, op: .4, at: 1 }); }
            luz.color.set(cor[1]); luz.position.set((o.x + b.g.position.x) / 2, o.y * .8, 1); luz.intensity = 2.6 + Math.sin(agora * 40) * .6; if (t > .86 && t - ult > .2) { ult = t; acerta(ult < .9 ? 1 : 0, t < 1.05); } } else luz.intensity *= .86; });
        luz.intensity = 0; await corpo;
      },
      corte: (a, b, cor, ac) => corpoACorpo(a, b, false, ac, cor), garras: (a, b, cor, ac) => corpoACorpo(a, b, true, ac, cor),
      async flecha(a, b, cor, acerta, G) {
        const corpo = conjura(a, .7 + G.q * .18, .45); await espera(.45);
        await Promise.all([...Array(G.q)].map(async (_, i) => { await espera(i * .17); const m = new T.Group, h = new T.Mesh(new T.CylinderGeometry(.018, .018, .7, 6), new T.MeshBasicMaterial({ color: cor[1] })), po = new T.Mesh(new T.ConeGeometry(.06, .2, 6), new T.MeshBasicMaterial({ color: cor[0] })); h.rotation.z = -Math.PI / 2; po.rotation.z = -Math.PI / 2; po.position.x = .42; m.add(h, po); S.add(m); const o = boca(a), v = peito(b), ar = G.q > 1 ? .55 + i * .15 : .12; o.y = Math.min(o.y, a.pivo.position.y + a.h * .66); let ax = o.x, ay = o.y;
          await roda(G.q > 1 ? .5 : .3, t => { const k = t / (G.q > 1 ? .5 : .3), x = o.x + (v.x - o.x) * k, y = o.y + (v.y - o.y) * k + Math.sin(Math.PI * k) * ar; m.position.set(x, y, .5 + (G.q > 1 ? Math.sin(k * 9 + i * 2) * .15 : 0)); m.rotation.z = Math.atan2(y - ay, x - ax); ax = x; ay = y; for (let j = 0; j < 3; j++) solta(x + rnd(-.05, .05), y + rnd(-.03, .03), .5, 0, rnd(-.1, .2), 0, rnd(.25, .5), .11, .02, cor); });
          larga(m); brilha(new T.Vector3(v.x, v.y, .6), cor[1], 2.2); estoura(v.x, v.y, .5, 26, 3, cor); acerta(i === G.q - 1 ? 1 : 0, i === 0); })); await corpo;
      },
      async almas(a, b, cor, acerta) {
        const corpo = conjura(a, 1.15, .4); await espera(.35); let prim = true; await Promise.all([...Array(6)].map(async (_, i) => { await espera(i * .1); const o = boca(a), v = peito(b), q = i / 6 * 6.28; v.y += Math.sin(q) * .25; await roda(.72, t => { const k = sm(t / .72), s = Math.sin(Math.PI * k), x = o.x + (v.x - o.x) * k, y = o.y + (v.y - o.y) * k + s * Math.sin(q) * .9 + s * .35, z = .35 + s * Math.cos(q) * .9; for (let j = 0; j < 3; j++) solta(x + rnd(-.03, .03), y + rnd(-.03, .03), z, rnd(-.15, .15), rnd(-.1, .3), 0, rnd(.3, .6), j ? .13 : .28, .02, cor); }); estoura(v.x, v.y, .45, 12, 2, cor); acerta(i === 5 ? 1 : 0, prim); prim = false; })); await corpo;
      },
      async enxame(a, b, cor, acerta) {
        const corpo = conjura(a, 1.5, .35); await espera(.3); const o = boca(a), v = peito(b); for (let i = 0; i < 130; i++) { const f = rnd(0, 6.28), w = rnd(7, 15), r = rnd(.15, .75), at = rnd(0, .45); solta(o.x, o.y, .4, 0, 0, 0, 1.75, .07, .05, [cor[2], cor[1], cor[2]], { luz: i % 5 === 0, op: 1, fn: (q, k) => { const g = sm((k * 1.75 - at) / .7); q.x = o.x + (v.x - o.x) * g + Math.cos(f + k * w) * r * (.35 + g * .65); q.y = o.y + (v.y - o.y) * g + Math.sin(f * 2 + k * w * 1.3) * r; q.z = .4 + Math.sin(f + k * w) * r; } }); }
        await espera(.75); for (let i = 0; i < 4; i++) { acerta(i === 3 ? 1 : 0, i === 0); estoura(v.x + rnd(-.2, .2), v.y + rnd(-.3, .3), .5, 6, 1.8, cor); await espera(.18); } await corpo;
      },
      async brota(a, b, cor, acerta, G) {
        const corpo = a.bo ? conjura3d(a, 1.2, .5, .5) : roda(1.7, t => { const p = a.pose; p.y = kf(t, [[0, 0], [.35, .32], [.5, 0], [1.7, 0]]); p.b = kf(t, [[0, 0], [.35, -.3], [.55, .5], [1.1, .3], [1.7, 0]]); p.a = kf(t, [[0, 0], [.35, 1.3], [.55, -.6], [1.7, 0]]); }); await espera(.5); treme = .1; const v = peito(b), g = new T.Group, n = 9, pedra = G.f === 'pedra'; S.add(g);
        const mt = new T.MeshStandardMaterial({ color: new T.Color(cor[1]).convertSRGBToLinear(), roughness: .85, flatShading: pedra, emissive: new T.Color(cor[2]).convertSRGBToLinear(), emissiveIntensity: .6 }), I = []; for (let i = 0; i < n; i++) { const an = i / n * 6.28 + rnd(-.2, .2), r = rnd(.28, .62), h = rnd(.7, 1.35) * Math.max(.8, b.h * .62); let m; if (pedra) m = new T.Mesh(new T.ConeGeometry(rnd(.14, .24), h, 5), mt); else { const cv = new T.CatmullRomCurve3([0, .3, .6, 1].map((k, j) => new T.Vector3(-Math.cos(an) * k * k * .55 + (j % 2 ? .06 : -.06), k * h - h / 2, -Math.sin(an) * k * k * .4))); m = new T.Mesh(new T.TubeGeometry(cv, 18, .075, 7), mt); const p = m.geometry.attributes.position, N = 8; for (let k = 0; k < p.count; k++) { const s = Math.floor(k / N) / 18, c = cv.getPoint(Math.min(1, s)), e = 1 - s * .85; p.setXYZ(k, c.x + (p.getX(k) - c.x) * e, c.y + (p.getY(k) - c.y) * e, c.z + (p.getZ(k) - c.z) * e); } m.geometry.computeVertexNormals(); } m.position.set(v.x + Math.cos(an) * r, -h, .15 + Math.sin(an) * r * .8); if (pedra) m.rotation.z = -Math.cos(an) * .3; g.add(m); I.push({ m, h, d: rnd(0, .16), f: rnd(0, 6) }); }
        const x0 = a.g.position.x; for (let i = 0; i < 26; i++) solta(x0 + (v.x - x0) * i / 26, .06, .2 + rnd(-.1, .1), rnd(-.3, .3), rnd(.8, 2.2), rnd(-.3, .3), rnd(.4, .8), .22, .5, ['#8a7468', '#3a2c28'], { luz: false, op: .5, g: 2 });
        let ok = false; await roda(1.25, t => { for (const i of I) { const k = t < .9 ? 1 - Math.exp(-Math.max(0, t - i.d) * 13) : 1 - sm((t - .9) / .35); i.m.position.y = -i.h * .55 + k * i.h; if (!pedra) i.m.rotation.set(Math.sin(agora * 7 + i.f) * .1, 0, Math.cos(agora * 6 + i.f) * .12); } if (t > .12 && !ok) { ok = true; treme = .12; estoura(v.x, .2, .4, 24, 3, [cor[0], cor[1], cor[2]]); acerta(1); } }); larga(g); g.children.forEach(m => m.geometry.dispose()); mt.dispose(); await corpo;
      },
      async soco(a, b, cor, acerta) { // salta, soca o chão e a runa corre até o alvo
        if (a.bo) a.bo.toca('corte1', { ini: .52, vel: 1.05, fade: .15 }); if (a.bo) { a.risca = true; espera(.8).then(() => { a.risca = false; }); espera(1.1).then(() => volta(a, .4)); }
        const corpo = a.bo ? roda(1.6, t => { a.pose.x = a.s * kf(t, [[0, 0], [.6, .3], [1.1, .3], [1.6, 0]]); }) : roda(1.8, t => { const p = a.pose; p.y = kf(t, [[0, 0], [.18, -.04], [.45, .75], [.62, 0], [1.8, 0]]); p.x = kf(t, [[.18, 0], [.6, a.s * .35], [1.1, a.s * .35], [1.7, 0]]); p.b = kf(t, [[0, 0], [.18, .3], [.42, -.45], [.62, .75], [1.05, .6], [1.6, 0]]); p.a = kf(t, [[0, 0], [.42, 1.6], [.62, -.9], [1.05, -.7], [1.6, 0]]); p.r = kf(t, [[0, 0], [.4, .1], [.6, 0]]); }); await espera(.61); treme = .16; const x0 = a.g.position.x + a.pose.x + a.s * .3, v = peito(b), an = plano(1, 1, tela(256, 256, g => { g.strokeStyle = '#fff'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.stroke(); g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 88, 0, 7); g.stroke(); for (let i = 0; i < 14; i++) { g.save(); g.translate(128, 128); g.rotate(i * .4488); g.beginPath(); g.moveTo(-5, -108); g.lineTo(6, -100); g.lineTo(-5, -92); g.stroke(); g.restore(); } }), true); an.material.color.set(cor[1]); an.rotation.x = -Math.PI / 2; an.position.set(x0, .1, .2); S.add(an); brilha(new T.Vector3(x0, .25, .4), cor[1], 2.6);
        let ok = false; await roda(.75, t => { const k = 1 - (1 - t / .75) ** 2; an.scale.setScalar(.4 + k * 5.4); an.material.opacity = 1 - k; an.rotation.z = k * 1.2; const x = x0 + (v.x - x0) * lim(t / .26); if (t < .3) for (let j = 0; j < 5; j++) solta(x + rnd(-.12, .12), .08, .2 + rnd(-.2, .2), rnd(-.3, .3), rnd(1.4, 3.6), rnd(-.3, .3), rnd(.3, .6), .16, .03, cor); if (t > .26 && !ok) { ok = true; estoura(v.x, .4, .4, 46, 3.6, cor); acerta(1); } }); larga(an); await corpo;
      },
      async onda(a, b, cor, acerta) {
        const corpo = conjura(a, 1.2, .4); await espera(.4); const x0 = a.g.position.x + a.s * .45, v = peito(b); let ok = false; await roda(1.0, (t, dt) => { const k = lim(t / .62), x = x0 + (v.x - x0 + a.s * .3) * k, h = 1.55 * Math.sin(Math.PI * (.15 + k * .75)); if (t < .72) for (let i = 0; i < 15; i++) { const q = Math.random(); solta(x + a.s * (q * q * .5 - .1), .05 + q * h, rnd(-.6, .85), a.s * rnd(1, 2.6), rnd(-.5, 1.2) + (q > .85 ? 1.2 : 0), rnd(-.3, .3), rnd(.35, .65), rnd(.18, .34), .08, q > .8 ? [cor[0], cor[0], cor[1]] : cor, { g: 4.5, op: .5, luz: q > .8 }); } if (t > .46 && !ok) { ok = true; estoura(v.x, .5, .5, 60, 4.2, cor, { g: 6 }); acerta(1); } }); await corpo;
      },
      async pilar(a, b, cor, acerta, G) {
        const corpo = conjura(a, 1.55, .5); await espera(.35); const v = peito(b), m = new T.Mesh(new T.CylinderGeometry(.62, .62, 7, 28, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, a: { value: 0 }, c0: { value: new T.Color(cor[0]) }, c1: { value: new T.Color(cor[1]) }, d: { value: G.alto ? 1 : -1 } }, vertexShader: 'varying vec2 u;varying float n;void main(){u=uv;n=abs(normalize(normalMatrix*normal).z);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying float n;uniform float t,a,d;uniform vec3 c0,c1;void main(){float y=u.y*9.+t*d*7.;float s=.55+.25*sin(u.x*37.+y*.6)+.2*sin(u.x*83.-y);float f=d>0.?smoothstep(1.,.75,u.y):smoothstep(.62,.0,u.y);gl_FragColor=vec4(mix(c1,c0,n*s)*pow(n,1.6)*s*f*a*1.25,1.);}' })); m.position.set(v.x, 3.5, .15); m.renderOrder = 4; S.add(m); const an = plano(2.2, 2.2, mancha(cor[1]), true); an.rotation.x = -Math.PI / 2; an.position.set(v.x, .09, .15); S.add(an); let ok = false, n = 0;
        await roda(1.5, (t, dt) => { m.material.uniforms.t.value += dt; const k = kf(t, [[0, 0], [.22, .12], [.32, 1], [1.05, .9], [1.5, 0]]); m.material.uniforms.a.value = k; m.scale.set(.25 + k * .85, 1, .25 + k * .85); an.material.opacity = Math.min(1, t * 4) * lim((1.5 - t) * 3); if (t > .24 && t < 1.1) for (let i = 0; i < 5; i++) { const z = rnd(0, 6.28), r = rnd(.1, .6); solta(v.x + Math.cos(z) * r, G.alto ? rnd(.1, 3) : .08, .15 + Math.sin(z) * r, 0, G.alto ? rnd(-1.6, -.3) : rnd(1.8, 4.4), 0, rnd(.4, .8), G.alto ? .09 : rnd(.25, .5), .03, cor, { op: .7 }); } luz.color.set(cor[1]); luz.position.set(v.x, 1.3, 1.3); luz.intensity = k * 2.4; if (t > .32 && !ok) { ok = true; treme = .08; acerta(0, true); } if (t > .8 && !n) { n = 1; acerta(1, false); } }); luz.intensity = 0; (larga(m), larga(an)); m.geometry.dispose(); m.material.dispose(); await corpo;
      },
      async raio(a, b, cor, acerta, G) {
        const corpo = conjura(a, 1.2, .5); await espera(.5); const N = 24, geo = new T.BufferGeometry, ps = new Float32Array((N + 1) * 6), ix = []; for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); geo.setAttribute('position', new T.BufferAttribute(ps, 3)); geo.setIndex(ix); const mk = c => new T.MeshBasicMaterial({ color: c, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }), m = new T.Mesh(geo, mk(cor[0])), h = new T.Mesh(geo.clone(), mk(cor[1])); m.frustumCulled = h.frustumCulled = false; m.renderOrder = h.renderOrder = 6; S.add(m, h); let tq = 0, cnt = 0, jit = []; 
        await roda(.8, (t, dt) => { const o = boca(a), v = peito(b); tq -= dt; if (tq <= 0) { tq = .05; jit = [...Array(N + 1)].map((_, i) => G.reto ? 0 : rnd(-.17, .17) * Math.sin(Math.PI * i / N) + .22 * Math.sin(i * .9 + cnt) * Math.sin(Math.PI * i / N)); cnt++; estoura(v.x, v.y, .5, 5, 2.4, cor); if (cnt === 2 || cnt === 7 || cnt === 13) acerta(cnt === 13 ? 1 : 0, cnt === 2); } const k = lim((.8 - t) * 6) * (G.reto ? 1 : rnd(.55, 1)); for (const [M, l] of [[m, G.reto ? .035 : .016], [h, G.reto ? .12 : .06]]) { const p = M.geometry.attributes.position.array; for (let i = 0; i <= N; i++) { const q = i / N, x = o.x + (v.x - o.x) * q, y = o.y + (v.y - o.y) * q + jit[i]; p.set([x, y - l * k, .55, x, y + l * k, .55], i * 6); } M.geometry.attributes.position.needsUpdate = true; M.material.opacity = M === h ? .55 : 1; } luz.color.set(cor[1]); luz.position.set(v.x, v.y, 1.2); luz.intensity = 2.8 * k; }); luz.intensity = 0; (larga(m), larga(h)); m.geometry.dispose(); h.geometry.dispose(); await corpo;
      },
      async giro(a, b, cor, acerta) {
        const corpo = conjura(a, 1.5, .4); await espera(.35); const v = peito(b); let n = 0; await roda(1.3, t => { if (t < 1.05) for (let i = 0; i < 10; i++) { const f = rnd(0, 6.28), w = rnd(9, 13), y0 = rnd(0, .3), u = rnd(1.2, 2.4); solta(v.x, .1, .2, 0, 0, 0, .8, .2, .1, cor, { op: .6, luz: i % 3 > 0, fn: (q, k) => { q.y = y0 + k * u; const r = .22 + q.y * .32; q.x = v.x + Math.cos(f + k * w) * r; q.z = .2 + Math.sin(f + k * w) * r; } }); } if (t > .35 + n * .3 && n < 3) { n++; acerta(n === 3 ? 1 : 0, n === 1); } }); await corpo;
      },
      async tempo(a, b, cor, acerta) {
        const corpo = conjura(a, 1.5, .4); await espera(.35); const v = peito(b), g = new T.Group, d = plano(2.3, 2.3, tela(512, 512, c => { c.strokeStyle = c.fillStyle = '#fff'; c.lineWidth = 12; c.beginPath(); c.arc(256, 256, 236, 0, 7); c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(256, 256, 186, 0, 7); c.stroke(); for (let i = 0; i < 60; i++) { c.save(); c.translate(256, 256); c.rotate(i * Math.PI / 30); c.fillRect(-(i % 5 ? 2 : 5), -230, i % 5 ? 4 : 10, i % 5 ? 16 : 38); c.restore(); } }), true); d.material.color.set(cor[1]); const po = [.95, .65].map((l, i) => { const p = new T.Mesh(new T.PlaneGeometry(i ? .07 : .045, l).translate(0, l / 2 - .06, 0), new T.MeshBasicMaterial({ color: cor[0], transparent: true, blending: T.AdditiveBlending, depthTest: false })); p.renderOrder = 6; g.add(p); return p; }); g.add(d); g.position.set(v.x, v.y, .75); S.add(g); let ok = 0;
        await roda(1.4, t => { const k = kf(t, [[0, 0], [.25, 1], [1.05, 1], [1.4, 0]]); g.scale.setScalar(.5 + k * .5); d.material.opacity = k * .8; po[0].rotation.z = -t * t * 16; po[1].rotation.z = -t * t * 3; po.forEach(p => p.material.opacity = k); if (t > 1.02 && !ok) { ok = 1; brilha(new T.Vector3(v.x, v.y, .7), cor[1], 3.2); estoura(v.x, v.y, .6, 50, 3.8, cor); acerta(1); } }); larga(g); await corpo;
      },
    };

    const toca = (f, ...x) => { if (typeof Som === 'object') Som[f](...x); }; // o duelo também roda sozinho, sem o módulo de som
    async function golpe(l, o = {}) {
      const a = A[l], b = A[1 - l]; if (!a || !b) return; const G = GOLPES[a.c.cl] || GOLPES.Humanos, bloq = o.bloqueou ?? !!b.c.defende, perda = o.perda || 0; let ergueu = null;
      const mostra = () => { const y = Math.min(b.pivo.position.y + b.h + .3, altA * 1.62); rotulo(bloq ? 'Bloqueou!' : perda ? `−${perda}` : G.n, bloq ? '#8fd8ff' : '#ff5548'); num.position.set(b.g.position.x * (bloq ? .55 : .9), y, .8); num.material.opacity = 1; num.visible = true; return roda(1.25, t => { num.position.set(b.g.position.x * (bloq ? .55 : .9), y + sm(t / .5) * .22, .8); num.material.opacity = 1 - sm((t - .85) / .4); }, () => { num.visible = false; }); };
      if (calmo) { toca('impacto', a.c.cl, 1, bloq); await mostra(); return; }
      if (bloq) { // o defensor firma os pés e ergue o escudo antes do impacto
        matEsc.uniforms.c.value.set((GOLPES[b.c.cl] || GOLPES.Anões).c[1]); if (b.bo && b.bo.repouso) b.bo.toca('escudo', { fade: .16, vel: 1.6 }); esc.visible = true; esc.scale.setScalar(Math.max(.8, b.h * .72)); ergueu = roda(.35, t => { const k = sm(t / .35); matEsc.uniforms.a.value = k; b.pose.b = .22 * k; b.pose.a = 1.2 * k; b.pose.r = .03 * k; b.pose.y = -.03 * k; });
        fila.push({ t: 0, dur: 1e9, esc: true, r() { }, fn: (t, dt) => { matEsc.uniforms.t.value += dt; matEsc.uniforms.h.value *= Math.exp(-dt * 4.5); const v = peito(b); esc.position.set(v.x - b.s * -1 * (.52 + b.w * .12) + b.pose.x * 0, v.y, .5); esc.rotation.y = b.s * .85; } });
      }
      let ultimo = Promise.resolve(); const acerta = (final = 1, primeiro = true) => {
        toca('impacto', a.c.cl, final, bloq);
        treme = Math.max(treme, .035 + (a.c.imp || .02) * (final ? 1.1 : .5)); const s = a.s, f = bloq ? .22 : final ? 1 : .45; if (bloq) { matEsc.uniforms.h.value = 1; const v = esc.position; estoura(v.x - s * .1, v.y + rnd(-.3, .3), .7, 14, 3, [GOLPES.Humanos.c[0], matEsc.uniforms.c.value.getStyle(), '#401808']); } if (final || primeiro) { const v = peito(b); if (final) brilha(new T.Vector3(bloq ? esc.position.x : v.x, v.y, .8), G.c[1], bloq ? 1.6 : 2.4); }
        ultimo = roda(final ? .95 : .3, t => { const p = b.pose, d = final ? .95 : .3, k = kf(t, [[0, 0], [.07, 1], [d * .45, .55], [d, 0]]) * f; p.x = s * .34 * k; p.b = (bloq ? .22 : 0) - .75 * k; p.g = -.35 * s * k * Math.cos(t * 9); p.tz = -s * .13 * k; p.r = .07 * k; p.tom = bloq ? 0 : kf(t, [[0, 0], [.04, 1], [.34, 0]]) * (final ? 1 : .5); p.f = -.4 * k; }); if (final) mostra();
      };
      if (ergueu) await ergueu; toca('golpe', a.c.cl); await EF[G.t](a, b, G.c, acerta, G); await ultimo;
      if (bloq) { volta(b, .35); await roda(.35, t => { const k = 1 - sm(t / .35); matEsc.uniforms.a.value = k; b.pose.b = .22 * k; b.pose.a = 1.2 * k; b.pose.r = .03 * k; b.pose.y = -.03 * k; }); esc.visible = false; for (let i = fila.length - 1; i >= 0; i--) if (fila[i].esc) fila.splice(i, 1); }
      if (o.morreu) { toca('toca', 'morre'); const cor = (GOLPES[b.c.cl] || GOLPES.Humanos).c, v = peito(b); estoura(v.x, v.y, .3, 40, 2.4, cor); await roda(.45, t => { b.nasce = 1 - sm(t / .45); }); }
      for (const x of [a, b]) Object.assign(x.pose, { x: 0, y: 0, z: 0, gira: 0, b: 0, g: 0, a: 0, r: 0, f: 0, tom: 0, tz: 0 }); enquadra();
    }
    return { poe, golpe, campo, tiraCampo, olha: (y, p) => { yA = y; pA = p; }, cenario, pausa, pula, zera, quadros: () => feitos, nitidez: n => { R.setPixelRatio(Math.min(devicePixelRatio || 1, n)); mp.uniforms.esc.value = el.clientHeight * R.getPixelRatio() * 1.6; }, info: () => ({ ...R.info.memory, programas: R.info.programs.length, fila: fila.length }), el: R.domElement, gira: (dx, dy) => { yA = lim(yA + dx, -1.2, 1.2); pA = lim(pA + dy, .04, .8); }, mira: m => { mx = m.x || 0; my = m.y || 0; }, tira: l => { if (!A[l]) return; some(A[l]); A[l] = null; arruma(); enquadra(); },
      avanca: (s, cego) => { manual = true; for (let i = 0; i < Math.round(s * 60); i++) quadro(1 / 60, cego); if (!s) R.render(S, cam); }, atores: A, fim: () => { vivo = false; tiraLugar(); tiraCampo(); A.forEach(some); cancelAnimationFrame(pedido); R.dispose(); R.forceContextLoss(); R.domElement.remove(); } };
  }
  return { cria, GOLPES };
})();
