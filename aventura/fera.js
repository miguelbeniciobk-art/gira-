// Fera com esqueleto próprio (dragão). Movimentos preparados no Blender por ferramentas/dragao.py.
// Tem as mesmas funções do Boneco3D que o jogo usa: toca, cima, ritmo, fase, dur, passo.
const Fera = (() => {
  const T = window.THREE, sm = x => (x = Math.max(0, Math.min(1, x)), x * x * (3 - 2 * x)), bin = (s, A) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new A(u.buffer); };
  const TRONCO = /^(neck|Bone|Teeth|Spine\.00[345])/, q0 = new T.Quaternion, q1 = new T.Quaternion, q2 = new T.Quaternion, v0 = new T.Vector3, v1 = new T.Vector3, E = new T.Euler;
  async function cria(j, op = {}) {
    const img = await new Promise((r, e) => { const m = new Image; m.onload = () => r(m); m.onerror = e; m.src = j.tex; }), tex = new T.Texture(img); tex.encoding = T.sRGBEncoding; tex.flipY = false; tex.anisotropy = 4; tex.needsUpdate = true;
    const vi = bin(j.v, Int16Array), pos = new Float32Array(vi.length), geo = new T.BufferGeometry; for (let i = 0; i < pos.length; i++) pos[i] = vi[i] / 12000;
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.BufferAttribute(bin(j.uv, Uint16Array), 2, true)); geo.setAttribute('skinIndex', new T.BufferAttribute(bin(j.si, Uint8Array), 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(bin(j.sw, Uint8Array), 4, true)); geo.setIndex(new T.BufferAttribute(bin(j.f, Uint16Array), 1)); geo.computeVertexNormals();
    // vértices repetidos na costura da pintura ficam com a mesma normal
    { const m = {}, N = geo.attributes.normal, k = i => vi[i * 3] + ',' + vi[i * 3 + 1] + ',' + vi[i * 3 + 2]; for (let i = 0; i < N.count; i++) { const c = m[k(i)] ||= [0, 0, 0]; c[0] += N.getX(i); c[1] += N.getY(i); c[2] += N.getZ(i); } for (let i = 0; i < N.count; i++) { v0.fromArray(m[k(i)]).normalize(); N.setXYZ(i, v0.x, v0.y, v0.z); } }
    const tom = { value: 0 }, brasa = { value: 0 }, mat = new T.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: .008, roughness: .5, metalness: .12, skinning: true, side: T.DoubleSide });
    mat.onBeforeCompile = s => { s.uniforms.tom = tom; s.uniforms.brasa = brasa; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float tom,brasa;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*(.3+brasa*.5)+vec3(1.,.42,.16)*pow(1.-abs(dot(normalize(vViewPosition),normal)),3.)*.3+vec3(.9,.08,.04)*tom;'); };
    const ossos = j.ossos.map(o => { const b = new T.Bone; b.name = o.n; return b; }), nb = ossos.length, R = j.ossos.map((o, i) => { const v = new T.Vector3(...o.a); return o.p >= 0 ? v.sub(v0.fromArray(j.ossos[o.p].a)) : v; }), I = Object.fromEntries(j.ossos.map((o, i) => [o.n, i])), raiz = [];
    const malha = new T.SkinnedMesh(geo, mat), g = new T.Group; malha.frustumCulled = false; ossos.forEach((b, i) => { b.position.copy(R[i]); if (j.ossos[i].p >= 0) ossos[j.ossos[i].p].add(b); else malha.add(b); }); g.add(malha); malha.updateMatrixWorld(true); malha.bind(new T.Skeleton(ossos));
    const C = {}; for (const [k, c] of Object.entries(j.clipes)) C[k] = { n: c.n, fps: c.fps, laco: c.laco, q: bin(c.q, Int16Array), p: bin(c.p, Int16Array), d: (c.n - 1) / c.fps };
    const quad = (c, i, a, q) => { const s = (a * nb + i) * 4; return q.set(c.q[s] / 32767, c.q[s + 1] / 32767, c.q[s + 2] / 32767, c.q[s + 3] / 32767); }, le = (k, i, q, v) => { const f = Math.min(k.t * k.c.fps, k.c.n - 1), a = Math.floor(f), b = Math.min(a + 1, k.c.n - 1), r = f - a, s = (a * nb + i) * 3, z = (b * nb + i) * 3, p = k.c.p; quad(k.c, i, a, q); if (r) q.slerp(quad(k.c, i, b, q2), r); v.set(p[s] + (p[z] - p[s]) * r, p[s + 1] + (p[z + 1] - p[s + 1]) * r, p[s + 2] + (p[z + 2] - p[s + 2]) * r).divideScalar(20000); };
    const tronco = ossos.map(b => TRONCO.test(b.name)), rabo = ossos.map((b, i) => [b.name, i]).filter(b => /^tail/.test(b[0])).map(b => b[1]), pesc = ossos.map((b, i) => [b.name, i]).filter(b => /^neck/.test(b[0])).map(b => b[1]), cam = [], v2 = new T.Vector3, m4 = new T.Matrix4; let topo = null, agora = 0, gz = 0;
    return {
      g, malha, ossos, I, tom, brasa, tipo: 'fera', bocaP: new T.Vector3, maoP: new T.Vector3, base: new T.Vector3, ponta: new T.Vector3, extra: {}, vira: 0, asa: 0, asas: 1, sopro: 0, recuo: 0, puxa: 0,
      toca(n, { fade = .18, vel = 1, ini = 0 } = {}) { const c = C[n]; if (!c) return 0; cam.push({ c, nome: n, t: ini, vel, fade, p: cam.length ? 0 : 1 }); return (c.d - ini) / vel; },
      cima(n, { fade = .08, vel = 1, ini = 0, sai = .16 } = {}) { const c = C[n]; if (c) topo = { c, t: ini, vel, fade, p: 0, sai }; }, paraCima() { if (topo) topo.t = Math.max(topo.t, topo.c.d - topo.sai * topo.vel); }, get emCima() { return !!topo; },
      atual: () => cam[cam.length - 1]?.nome, fase() { const k = cam[cam.length - 1]; return k ? k.t / k.c.d : 0; }, ritmo(v) { const k = cam[cam.length - 1]; if (k) k.vel = v; }, dur: n => C[n].d,
      passo(dt) {
        agora += dt; for (const k of cam) { k.t += dt * k.vel; k.t = k.c.laco ? ((k.t % k.c.d) + k.c.d) % k.c.d : Math.max(0, Math.min(k.t, k.c.d)); k.p = Math.min(1, k.p + dt / k.fade); } while (cam.length > 1 && cam[1].p >= 1) cam.shift(); let pt = 0; if (topo) { topo.t += dt * topo.vel; topo.p = Math.min(1, topo.p + dt / topo.fade); pt = sm(Math.min(topo.p, (topo.c.d - topo.t) / (topo.sai * topo.vel))); if (topo.t >= topo.c.d) { topo = null; pt = 0; } }
        if (!cam.length) return; gz += (this.vira - gz) * (1 - Math.exp(-dt * 6));
        for (let i = 0; i < nb; i++) { cam.forEach((k, a) => { le(k, i, q1, v1); if (!a) { q0.copy(q1); v2.copy(v1); } else { const w = sm(k.p); q0.slerp(q1, w); v2.lerp(v1, w); } }); if (pt && tronco[i]) { le(topo, i, q1, v1); q0.slerp(q1, pt); v2.lerp(v1, pt); } ossos[i].quaternion.copy(q0); ossos[i].position.copy(R[i]).add(v2); }
        // o rabo chega atrasado nas curvas e o pescoço olha para onde vai
        rabo.forEach((i, k) => { const a = (-gz * .05 + .02 * Math.sin(agora * 1.7 - k * .45)) * (.5 + k * .09); ossos[i].quaternion.premultiply(q1.setFromEuler(E.set(0, a, 0))); }); pesc.forEach(i => ossos[i].quaternion.premultiply(q1.setFromEuler(E.set(0, gz * .05, 0))));
        malha.updateMatrixWorld(true); m4.copy(g.matrixWorld).invert(); this.bocaP.fromArray(j.boca || [0, 0, .1]).applyMatrix4(ossos[I['Teeth_Bottom'] ?? I.head].matrixWorld).applyMatrix4(m4); this.maoP.copy(this.bocaP);
      },
      fim() { geo.dispose(); mat.dispose(); tex.dispose(); malha.skeleton.dispose(); }
    };
  }
  return { cria };
})();
