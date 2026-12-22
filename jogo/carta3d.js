// Carta em 3D: o mapa de profundidade desloca a figura em relação ao fundo (WebGL) e a moldura inclina (CSS).
// Entrada: dedo, mouse ou giroscópio. Sem WebGL, a imagem continua visível e só a moldura inclina.
const Carta3D = (() => {
  const alvo = { x: 0, y: 0 }, pos = { x: 0, y: 0 }, vivas = new Set(); let rodando = false, base = null, gyro = false, ultimo = 0;
  const lim = (v, m = 1) => Math.max(-m, Math.min(m, v));
  const FS = `precision mediump float;varying vec2 v;uniform sampler2D c,d;uniform vec2 t;
  void main(){vec2 u=(v-.5)*.9+.5,p=t*.075;float h=1.;vec2 q=u;
    for(int i=0;i<28;i++){q=u-p*(h-.45);if(texture2D(d,q).r>=h)break;h-=1./28.;}
    vec3 k=texture2D(c,q).rgb;float g=texture2D(d,q+vec2(.012,0.)).r-texture2D(d,q-vec2(.012,0.)).r,e=texture2D(d,q+vec2(0.,.012)).r-texture2D(d,q-vec2(0.,.012)).r;
    k*=1.+clamp(dot(vec2(g,e),t)*2.2,-.3,.45);gl_FragColor=vec4(k,1.);}`;
  function gl(cv, img, prof) {
    const g = cv.getContext('webgl', { alpha: false }); if (!g) return null;
    const s = (ty, src) => { const o = g.createShader(ty); g.shaderSource(o, src); g.compileShader(o); return o; }, P = g.createProgram();
    g.attachShader(P, s(g.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,-a.y)*.5+.5;gl_Position=vec4(a,0.,1.);}')); g.attachShader(P, s(g.FRAGMENT_SHADER, FS)); g.linkProgram(P);
    if (!g.getProgramParameter(P, g.LINK_STATUS)) return null; g.useProgram(P);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(P, 0, 'a');
    const a = g.getAttribLocation(P, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    [img, prof].forEach((im, i) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v); });
    g.uniform1i(g.getUniformLocation(P, 'c'), 0); g.uniform1i(g.getUniformLocation(P, 'd'), 1); const T = g.getUniformLocation(P, 't');
    return { des: (x, y) => { g.uniform2f(T, x, y); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }, fim: () => g.getExtension('WEBGL_lose_context')?.loseContext() };
  }
  function quadro() {
    let mexe = false;
    for (const k of ['x', 'y']) { const d = alvo[k] - pos[k]; pos[k] += d * .14; if (Math.abs(d) > .002) mexe = true; }
    for (const o of vivas) { if (!o.el.isConnected || o.el.closest('dialog:not([open])')) { o.g?.fim(); vivas.delete(o); continue; } o.g?.des(pos.x, pos.y); const s = o.el.style; s.setProperty('--rx', -pos.y * 14 + 'deg'); s.setProperty('--ry', pos.x * 18 + 'deg'); s.setProperty('--bx', 50 + pos.x * 45 + '%'); s.setProperty('--by', 50 + pos.y * 45 + '%'); }
    rodando = vivas.size && mexe; if (rodando) requestAnimationFrame(quadro);
  }
  const acorda = () => { if (!rodando) { rodando = true; requestAnimationFrame(quadro); } };
  // el: elemento .c3d; img e prof: imagens já carregadas (ou canvas)
  function monta(el, img, prof) {
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth || img.width; cv.height = img.naturalHeight || img.height; const o = { el, g: gl(cv, img, prof) }, lugar = el.querySelector('.c3d-im'), reserva = [...lugar.childNodes];
    if (o.g) { lugar.replaceChildren(cv); cv.addEventListener('webglcontextlost', () => { o.g = null; lugar.replaceChildren(...reserva); }); } // sem contexto, volta a imagem comum
    vivas.add(o);
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); ultimo = Date.now(); alvo.x = lim((e.clientX - r.left) / r.width * 2 - 1); alvo.y = lim((e.clientY - r.top) / r.height * 2 - 1); acorda(); });
    const solta = () => { ultimo = 0; if (!gyro) { alvo.x = alvo.y = 0; acorda(); } }; el.addEventListener('pointerleave', solta); el.addEventListener('pointerup', e => e.pointerType !== 'mouse' && solta()); el.addEventListener('pointercancel', solta);
    acorda();
  }
  function gira(e) {
    if (e.beta === null || e.gamma === null) return; gyro = true; if (Date.now() - ultimo < 600) return;
    const a = (screen.orientation?.angle ?? 0) * Math.PI / 180, b = e.beta, c = e.gamma, x = c * Math.cos(a) + b * Math.sin(a), y = b * Math.cos(a) - c * Math.sin(a);
    if (!base) base = { x, y }; base.x += (x - base.x) * .004; base.y += (y - base.y) * .004; // recentra aos poucos
    alvo.x = lim((x - base.x) / 22); alvo.y = lim((y - base.y) / 22); acorda();
  }
  // Chamar a partir de um toque. Devolve true se o aparelho realmente enviar movimento.
  async function liga() {
    if (gyro) return true;
    try {
      const pm = window.claude?.use ? await Promise.race([claude.use('permissions'), new Promise(r => setTimeout(r, 4000, null))]) : null;
      if (pm) { const r = await pm.request(['motion']); if (r && r.motion && r.motion !== 'granted') return false; }
      await window.DeviceOrientationEvent?.requestPermission?.(); await window.DeviceMotionEvent?.requestPermission?.();
    } catch { } // quem decide é a chegada (ou não) de eventos, logo abaixo
    base = null; addEventListener('deviceorientation', gira);
    await new Promise(r => setTimeout(r, 1200)); if (!gyro) removeEventListener('deviceorientation', gira); return gyro;
  }
  const desliga = () => { gyro = false; base = null; removeEventListener('deviceorientation', gira); alvo.x = alvo.y = 0; acorda(); };
  return { monta, liga, desliga, ligado: () => gyro, mira: () => ({ ...alvo }) };
})();
