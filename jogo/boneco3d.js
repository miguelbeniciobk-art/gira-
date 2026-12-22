// Personagem 3D com esqueleto, movido por captura de movimento real.
// Movimentos: The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
const Boneco3D = (() => {
  const T = window.THREE, X = Math.max, sm = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x));
  const bin = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
  let MOV = null;
  function movimentos(j) { MOV = { ossos: j.ossos, dir: j.dir, c: {} }; for (const [k, c] of Object.entries(j.clipes)) MOV.c[k] = { n: c.n, laco: c.laco, q: bin(c.q, Int16Array), p: bin(c.p, Int16Array) }; }
  const q0 = new T.Quaternion, q1 = new T.Quaternion, q2 = new T.Quaternion, v0 = new T.Vector3, v1 = new T.Vector3, v2 = new T.Vector3;
  function espada(cor = '#cfd6de', comp = .62) {
    const g = new T.Group, aco = new T.MeshStandardMaterial({ color: new T.Color(cor).convertSRGBToLinear(), roughness: .22, metalness: .65, emissive: '#9fb0c4', emissiveIntensity: .16 }), ouro = new T.MeshStandardMaterial({ color: new T.Color('#b98a34').convertSRGBToLinear(), roughness: .35, metalness: .6 }), couro = new T.MeshStandardMaterial({ color: '#1c0d08', roughness: .9 });
    const s = new T.Shape; s.moveTo(-.021, 0); s.lineTo(-.017, comp * .86); s.lineTo(0, comp); s.lineTo(.017, comp * .86); s.lineTo(.021, 0); const geo = new T.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelThickness: .005, bevelSize: .006, bevelSegments: 1 }); geo.translate(0, .06, -.002);
    const guarda = new T.Mesh(new T.BoxGeometry(.15, .018, .026), ouro); guarda.position.y = .055; const cabo = new T.Mesh(new T.CylinderGeometry(.0105, .0105, .13, 8), couro); cabo.position.y = -.012; const pomo = new T.Mesh(new T.SphereGeometry(.017, 10, 8), ouro); pomo.position.y = -.085; g.add(new T.Mesh(geo, aco), guarda, cabo, pomo); g.userData.ponta = comp + .06; return g;
  }
  function martelo() {
    const g = new T.Group, ferro = new T.MeshStandardMaterial({ color: new T.Color('#8d8a86').convertSRGBToLinear(), roughness: .35, metalness: .6, emissive: '#6a5a4a', emissiveIntensity: .2 }), runa = new T.MeshBasicMaterial({ color: '#ff9c30' }), pau = new T.MeshStandardMaterial({ color: '#2a140a', roughness: .85 }), cabo = new T.Mesh(new T.CylinderGeometry(.013, .015, .62, 8), pau); cabo.position.y = .2;
    const cab = new T.Mesh(new T.BoxGeometry(.13, .14, .26), ferro); cab.position.y = .5; g.add(cabo, cab); for (const z of [-.085, .085]) { const a = new T.Mesh(new T.BoxGeometry(.15, .16, .03), ferro); a.position.set(0, .5, z); g.add(a); } for (const x of [-.0665, .0665]) { const r = new T.Mesh(new T.PlaneGeometry(.05, .05), runa); r.position.set(x, .5, 0); r.rotation.set(0, Math.sign(x) * Math.PI / 2, Math.PI / 4); g.add(r); } g.userData.ponta = .56; return g;
  }
  async function cria(j, op = {}) {
    const img = await new Promise((r, e) => { const m = new Image; m.onload = () => r(m); m.onerror = e; m.src = j.tex; }), tex = new T.Texture(img); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4; tex.needsUpdate = true;
    const vi = bin(j.v, Int16Array), n = j.nv, geo = new T.BufferGeometry, pos = new Float32Array(n * 3); for (let i = 0; i < pos.length; i++) pos[i] = vi[i] / 16000; const cb = bin(j.c, Uint8Array), cor = new Float32Array(n * 3), mix = new Float32Array(n), t = new T.Color;
    for (let i = 0; i < n; i++) { t.setRGB(cb[i * 4] / 255, cb[i * 4 + 1] / 255, cb[i * 4 + 2] / 255).convertSRGBToLinear(); cor.set([t.r, t.g, t.b], i * 3); mix[i] = cb[i * 4 + 3] / 255; }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(bin(j.uv, Uint16Array), 2, true)); geo.setAttribute('cor3', new T.BufferAttribute(cor, 3)); geo.setAttribute('mixa', new T.BufferAttribute(mix, 1)); geo.setAttribute('skinIndex', new T.BufferAttribute(bin(j.si, Uint8Array), 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(bin(j.sw, Uint8Array), 4, true)); geo.setIndex(new T.BufferAttribute(bin(j.f, Uint16Array), 1)); geo.computeVertexNormals();
    const mat = new T.MeshStandardMaterial({ map: tex, roughness: op.brilho ?? .52, metalness: .18, skinning: true, side: T.DoubleSide }), tom = { value: 0 }, luzP = { value: op.luz ?? (j.tipo === 'dragao' ? .16 : .34) };
    mat.onBeforeCompile = s => { s.uniforms.tom = tom; s.uniforms.luzP = luzP; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 cor3;attribute float mixa;varying vec3 vC3;varying float vMx;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvC3=cor3;vMx=mixa;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC3;varying float vMx;uniform float tom,luzP;').replace('#include <map_fragment>', 'vec4 tx=mapTexelToLinear(texture2D(map,vUv));diffuseColor.rgb*=pow(mix(vC3,tx.rgb,vMx),vec3(.88))*1.35;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*luzP+vec3(.9,.08,.04)*tom;'); };
    const ossos = j.ossos.map(o => { const b = new T.Bone; b.name = o.n; return b; }), A = j.ossos.map(o => new T.Vector3(...o.a)), B = j.ossos.map(o => new T.Vector3(...o.b)), I = Object.fromEntries(j.ossos.map((o, i) => [o.n, i]));
    ossos.forEach((b, i) => { const p = j.ossos[i].p; b.position.copy(A[i]); if (p >= 0) { b.position.sub(A[p]); ossos[p].add(b); } });
    const malha = new T.SkinnedMesh(geo, mat); malha.frustumCulled = false; const g = new T.Group; malha.add(ossos[0]); g.add(malha); malha.updateMatrixWorld(true); malha.bind(new T.Skeleton(ossos));
    const src = j.ossos.map(o => MOV.ossos.indexOf(o.n)), ali = j.ossos.map((o, i) => { const d = src[i] >= 0 && MOV.dir[src[i]]; return d ? new T.Quaternion().setFromUnitVectors(v0.copy(B[i]).sub(A[i]).normalize(), v1.fromArray(d).normalize()) : new T.Quaternion; });
    const W = ossos.map(() => new T.Quaternion), quad = new T.Vector3(0, A[0].y, 0), hq = A[0].y, arma = op.arma === 'martelo' ? martelo() : op.arma ? espada(op.corArma, op.compArma) : null; if (arma) g.add(arma);
    const capas = j.ossos.map((o, i) => o.n.startsWith('capa') ? i : -1).filter(i => i >= 0), bal = capas.map(() => new T.Vector3), balV = capas.map(() => new T.Vector3), ant = new T.Vector3; let velo = new T.Vector3;
    // Dragão: não há captura de animal, então o voo e o sopro são calculados osso a osso.
    const bicho = j.tipo === 'dragao', E = new T.Euler, est = me => { const t = agora * 5.2, b = Math.sin(t), b2 = Math.sin(t - .9), s = me.sopro, r = me.recuo; return {
      hips: [.05 * b - .12 * r + .14 * s, 0, 0], spine: [-.03 * b - .16 * r + .1 * s, 0, .03 * Math.sin(agora * 1.1)], chest: [-.03 * b2 - .2 * r + .12 * s, .06 * Math.sin(agora * .9), 0], neck: [.05 * b2 - .5 * r + .4 * s, .1 * Math.sin(agora * 1.3) * (1 - s), 0], head: [-.04 * b + .5 * r - .12 * s, .1 * Math.sin(agora * 1.3 - .5) * (1 - s) + .1 * s * Math.sin(agora * 7), 0],
      asaR1: [0, .22 * b2, -.42 * b - .1 - .25 * r], asaR2: [0, .25 * b2, -.38 * b2], asaL1: [0, -.22 * b2, .42 * b + .1 + .25 * r], asaL2: [0, -.25 * b2, .38 * b2],
      cauda0: [.12 * Math.sin(agora * 1.6), .22 * Math.sin(agora * 1.5), 0], cauda1: [.12 * Math.sin(agora * 1.6 - .8), .3 * Math.sin(agora * 1.5 - .8), 0], cauda2: [.12 * Math.sin(agora * 1.6 - 1.6), .36 * Math.sin(agora * 1.5 - 1.6), 0],
      thighR: [.1 * b2 + .15 * r, 0, 0], shinR: [-.14 * b2, 0, 0], footR: [.16 * b, 0, 0], thighL: [.1 * b + .1 * r, 0, 0], shinL: [-.12 * b2, 0, 0], footL: [.12 * b2, 0, 0] }; };
    const asas = bicho ? [] : j.ossos.map((o, i) => [o.n, i]).filter(o => o[0].startsWith('asa')), EA = new T.Euler, lam = new T.Vector3(0, 1, 0);
    for (const [n, i] of asas) if (n[4] === '1') ossos[i].scale.setScalar(1.75);
    const cam = []; let agora = 0; // pilha de clipes com peso
    const le = (c, i, f, q) => { const a = Math.floor(f), b = c.laco ? (a + 1) % c.n : Math.min(a + 1, c.n - 1), N = MOV.ossos.length, r = f - a, z = (k, q) => { const s = (k * N + i) * 4; return q.set(c.q[s] / 32767, c.q[s + 1] / 32767, c.q[s + 2] / 32767, c.q[s + 3] / 32767).normalize(); }; return T.Quaternion.slerp(z(a, q), z(b, q2), q, r); };
    const lp = (c, f, v) => { const a = Math.floor(f), b = Math.min(a + 1, c.n - 1), r = f - a; return v.set(c.p[a * 3] + (c.p[b * 3] - c.p[a * 3]) * r, c.p[a * 3 + 1] + (c.p[b * 3 + 1] - c.p[a * 3 + 1]) * r, c.p[a * 3 + 2] + (c.p[b * 3 + 2] - c.p[a * 3 + 2]) * r).divideScalar(10000); };
    const me = { g, malha, ossos, I, arma, tom, vel: 1, extra: {}, desloc: new T.Vector3, ponta: new T.Vector3, maoP: new T.Vector3, anda: 1, sopro: 0, recuo: 0, asa: 0, base: new T.Vector3, mats: [mat], tipo: j.tipo, bocaP: new T.Vector3,
      toca(nome, { fade = .18, vel = 1, ini = 0 } = {}) { const c = MOV.c[nome]; if (!c) return 0; cam.push({ c, t: ini, vel, fade, p: cam.length ? 0 : 1, nome }); return (c.n / 30 - ini) / vel; },
      atual: () => cam[cam.length - 1]?.nome,
      passo(dt) {
        agora += dt; for (const k of cam) { k.t += dt * k.vel; if (k.c.laco) { const L = (k.c.n - 1) / 30; k.t = ((k.t % L) + L) % L; } else k.t = Math.min(k.t, (k.c.n - 1) / 30); k.p = Math.min(1, k.p + dt / k.fade); } while (cam.length > 1 && cam[1].p >= 1) cam.shift();
        if (bicho) { const e = est(me); ossos.forEach(b => { const r = e[b.name], x = me.extra[b.name]; if (r) b.quaternion.setFromEuler(E.set(r[0] + (x?.x || 0), r[1] + (x?.y || 0), r[2] + (x?.z || 0))); }); ossos[0].position.copy(A[0]).add(me.desloc); ossos[0].position.y -= .035 * Math.sin(agora * 5.2 - .4); malha.updateMatrixWorld(true); me.bocaP.copy(B[I.head]).sub(A[I.head]).applyMatrix4(ossos[I.head].matrixWorld).applyMatrix4(q3.copy(g.matrixWorld).invert()); me.maoP.copy(me.bocaP); return; }
        if (!cam.length) return;
        quad.set(0, 0, 0); cam.forEach((k, i) => { const w = i ? sm(k.p) : 1; lp(k.c, k.t * 30, v0); quad.lerp(v0, w); });
        for (let i = 0; i < ossos.length; i++) { const p = j.ossos[i].p, s = src[i]; if (s >= 0) { cam.forEach((k, a) => { le(k.c, s, k.t * 30, q1); if (!a) q0.copy(q1); else q0.slerp(q1, sm(k.p)); }); W[i].copy(q0); const e = me.extra[j.ossos[i].n]; if (e) W[i].premultiply(q1.setFromEuler(e)); if (i === I.handR) me.maoQ.copy(W[i]); W[i].multiply(ali[i]); } }
        for (const [n, i] of asas) { const l = n[3] === 'R' ? 1 : -1, b = Math.sin(agora * 3.6 - (n[4] === '2' ? .8 : 0)), p = j.ossos[i].p; W[i].copy(W[p]).multiply(q1.setFromEuler(EA.set(0, l * (.12 + .26 * b + me.asa * .5), l * (-.1 * b - me.asa * .25)))); }
        // capa: pêndulo com atraso, empurrado pela velocidade do corpo
        velo.copy(g.getWorldPosition(v1)).sub(ant).divideScalar(X(dt, .001)); ant.copy(v1); g.getWorldQuaternion(q1).invert(); velo.applyQuaternion(q1).clampLength(0, 5);
        capas.forEach((i, k) => { const o = I.chest; v0.set(0, 0, 1).applyQuaternion(W[o]); const al = v1.set(velo.z * .16 + .09 + .05 * Math.sin(agora * 1.7 + k), v0.x * 1.0, -velo.x * .12 + .03 * Math.sin(agora * 1.3 + k * 2)); balV[k].addScaledVector(v2.copy(al).sub(bal[k]), dt * (52 - k * 12)).multiplyScalar(Math.exp(-dt * 6)); bal[k].addScaledVector(balV[k], dt); W[i].setFromEuler(new T.Euler(Math.min(1.2, X(-.05, bal[k].x * (1 + k * .5))), Math.atan2(v0.x, v0.z) * .85, bal[k].z)); });
        ossos.forEach((b, i) => { const p = j.ossos[i].p; if (p < 0) b.quaternion.copy(W[i]); else b.quaternion.copy(q1.copy(W[p]).invert()).multiply(W[i]); });
        ossos[0].position.set(quad.x * me.anda + me.desloc.x, quad.y + (hq - me.hs) + me.desloc.y, quad.z * me.anda + me.desloc.z); malha.updateMatrixWorld(true);
        // pés no chão: o pé mais baixo nunca afunda nem flutua
        const pe = Math.min(...['footR', 'footL'].map(n => v0.set(0, 0, 0).applyMatrix4(ossos[I[n]].matrixWorld).applyMatrix4(q3.copy(g.matrixWorld).invert()).y)); ossos[0].position.y += (A[I.footR].y - pe) * me.gruda; malha.updateMatrixWorld(true);
        q3.copy(g.matrixWorld).invert(); v0.copy(B[I.handR]).sub(A[I.handR]).multiplyScalar(.75).applyMatrix4(ossos[I.handR].matrixWorld).applyMatrix4(q3); me.maoP.copy(v0); me.bocaP.set(0, .05, .07).applyMatrix4(ossos[I.head].matrixWorld);
        if (arma) { arma.position.copy(v0); v1.set(-.42, .12, .9).normalize().applyQuaternion(me.maoQ); arma.quaternion.setFromUnitVectors(v2.set(0, 1, 0), v1); me.base.set(0, .16, 0).applyMatrix4((arma.updateMatrixWorld(true), arma.matrixWorld)); me.ponta.set(0, arma.userData.ponta, 0).applyMatrix4((arma.updateMatrixWorld(true), arma.matrixWorld)); }
      },
      maoQ: new T.Quaternion, hs: MOV.c.guarda ? MOV.c.guarda.p[1] / 10000 : hq, gruda: 1, fim() { geo.dispose(); mat.dispose(); tex.dispose(); } };
    const q3 = new T.Matrix4; ossos.forEach(b => 0); return me;
  }
  return { movimentos, cria, espada, clipes: () => MOV && Object.keys(MOV.c) };
})();
