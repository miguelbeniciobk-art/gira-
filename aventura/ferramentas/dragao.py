# Blender (bpy): prepara o dragão do jogo. uso: python -I dragao.py modelo.glb saida.json
# Modelo "European Dragon", de Nonexistent101 (Sketchfab), licença CC BY 4.0. Os golpes são criados aqui. Modelo no Objaverse: 82f393a2e6c048ad80c171ce3b3a7b87.
import bpy, sys, json, base64, io, math, re, array
from mathutils import Matrix, Quaternion, Vector, Euler
ENT, SAI = sys.argv[1:3]; TRI = 15000
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=ENT); S = bpy.context.scene
arm = next(o for o in S.objects if o.type == 'ARMATURE'); malhas = [o for o in S.objects if o.type == 'MESH' and o.name != 'Icosphere']
C = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0))).to_4x4(); Ci = C.inverted()  # Blender -> jogo (Y para cima)
for t in list(arm.animation_data.nla_tracks): arm.animation_data.nla_tracks.remove(t)
arm.animation_data.action = None
for b in arm.pose.bones: b.matrix_basis = Matrix()
bpy.context.view_layer.update(); AW = arm.matrix_world.copy()
# ossos que ficam; dedos, pálpebras e palmas passam o peso para o osso de cima
FORA = re.compile(r'Finger|palm|lid|eye|rootJoint|Teeth_Top|Mini.03|tail.0(12|14|16)')
fica = [b for b in arm.data.bones if not FORA.search(b.name)]; ORD = []
def desce(b):
    if b in fica: ORD.append(b)
    for c in b.children: desce(c)
for b in arm.data.bones:
    if not b.parent: desce(b)
nome = lambda b: re.sub(r'_0?\d+$', '', b.name.replace('DEF-', '')); IDX = {b.name: i for i, b in enumerate(ORD)}
def sobe(b):
    while b and b.name not in IDX: b = b.parent
    return IDX[b.name] if b else 0
pai = [(-1 if not b.parent or sobe(b.parent) == i else sobe(b.parent)) if i else -1 for i, b in enumerate(ORD)]
REST = [C @ AW @ b.matrix_local for b in ORD]; CAB = [m.translation.copy() for m in REST]; RI = [m.inverted() for m in REST]; N = len(ORD); NM = [nome(b) for b in ORD]
# ---- malha
V, UV, F, SI, SW, nv = [], [], [], [], [], 0
TOPO = {'Low_Poly_Bake': None, 'Material.002': 0, 'Material.003': 1, 'Material.001': 2}
for o in malhas:
    corpo = len(o.data.vertices) > 5000; md = o.modifiers.new('d', 'DECIMATE'); md.ratio = TRI / len(o.data.loop_triangles or o.data.polygons) if corpo else .22
    for m in list(o.modifiers):
        if m.type == 'ARMATURE': o.modifiers.remove(m)
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); uvl = me.uv_layers[0].data; MW = C @ o.matrix_world; dic = {}; til = TOPO[o.data.materials[0].name]
    for t in me.loop_triangles:
        for l in t.loops:
            vi = me.loops[l].vertex_index; u = uvl[l].uv; k = (vi, round(u[0], 4), round(u[1], 4))
            if k not in dic:
                dic[k] = nv; nv += 1; V.append(MW @ me.vertices[vi].co); x, y = u[0], 1 - u[1]
                if til is None: UV.append((x, y * 1024 / 1152))
                else: UV.append(((til * 128 + 2 + (x % 1) * 124) / 1024, (1026 + (y % 1) * 124) / 1152))
                w = {}
                for g in me.vertices[vi].groups:
                    i = sobe(arm.data.bones[o.vertex_groups[g.group].name]); w[i] = w.get(i, 0) + g.weight
                w = sorted(w.items(), key=lambda q: -q[1])[:4]; s = sum(q[1] for q in w) or 1; w += [(0, 0)] * (4 - len(w)); b = [round(q[1] / s * 255) for q in w]; b[0] += 255 - sum(b); SI += [q[0] for q in w]; SW += b
            F.append(dic[k])
print('vértices', nv, 'triângulos', len(F) // 3, 'ossos', N)
# ---- movimentos: cada quadro vira rotação e deslocamento locais de cada osso
def local(acao, q):
    a = bpy.data.actions[acao]
    if arm.animation_data.action != a: arm.animation_data.action = a; arm.animation_data.action_slot = a.slots[0]
    fi, ff = a.frame_range; q = fi + (q - fi) % (ff - fi) if q > ff or q < fi else q; S.frame_set(int(q), subframe=q % 1); D = [(C @ AW @ arm.pose.bones[b.name].matrix) @ RI[i] for i, b in enumerate(ORD)]; R = [d.to_quaternion() for d in D]; P = [D[i] @ CAB[i] for i in range(N)]
    return [((R[p].inverted() @ R[i], R[p].inverted() @ (P[i] - P[p]) - (CAB[i] - CAB[p])) if p >= 0 else (R[i], P[i] - CAB[i])) for i, p in enumerate(pai)]
# controles animados com as curvas do Blender: objeto vazio por grupo, chaves com aceleração suave
def curvas(chaves):
    O = {}
    for g, L in chaves.items():
        o = bpy.data.objects.new('ctl_' + g, None); S.collection.objects.link(o)
        for t, *v in L:
            o.location = (v + [0, 0])[:3]; o.keyframe_insert('location', frame=t * 60)
        O[g] = o
    return O
def suave(o, t):
    fc = [c for l in o.animation_data.action.layers for s in l.strips for b in s.channelbags for c in b.fcurves]; return [c.evaluate(t * 60) for c in sorted(fc, key=lambda c: c.array_index)]
G = {'corpo': ['Spine'], 'peito': ['Spine.001', 'Spine.002', 'Spine.003', 'Spine.004', 'Spine.005'], 'pescoco': ['neck', 'neck.001', 'neck.002', 'neck.003'], 'cabeca': ['neck.004'], 'boca': ['Bone'], 'rabo': ['tail'] + ['tail.%03d' % i for i in range(1, 12)], 'asaD': ['Wing_Base.R'], 'asaE': ['Wing_Base.L'], 'dobraD': ['Wing_Fold_2.R'], 'dobraE': ['Wing_Fold_2.L'], 'bracoD': ['upper_arm.R'], 'bracoE': ['upper_arm.L']}
def golpe(dur, base, chaves, fps=30):
    """base(t) -> [(peso, ação, quadro)]; chaves: grupo -> [(t, x, y, z graus)]; 'raiz' em metros"""
    O = curvas(chaves); n = round(dur * fps) + 1; R = []
    for k in range(n):
        t = k / fps; L = None
        for w, a, q, *m in base(t):
            X = local(a, q); L = X if L is None else [((p.slerp(r, w), o.lerp(z, w)) if not m or re.search(m[0], NM[i]) else (p, o)) for i, ((p, o), (r, z)) in enumerate(zip(L, X))]
        L = [list(x) for x in L]
        for g, o in O.items():
            v = suave(o, t)
            if g == 'raiz': L[0][1] = L[0][1] + Vector(v); continue
            for b in G[g]:
                i = NM.index(b); f = 1 / len(G[g]); L[i][0] = Euler([math.radians(z) * f for z in v]).to_quaternion() @ L[i][0]
        R.append(L)
    return R, fps, 0
def laco(acao, fps):
    a, b = bpy.data.actions[acao].frame_range; d = (b - a) / 24; n = max(2, round(d * fps)); return [local(acao, a + (b - a) * k / n) for k in range(n)] + [local(acao, a)], n / d, 1
def par(t, L):  # interpola pares (tempo, valor) com suavidade
    for (a, x), (b, y) in zip(L, L[1:]):
        if t <= b: u = max(0, (t - a) / (b - a)); return x + (y - x) * u * u * (3 - 2 * u)
    return L[-1][1]
st = lambda t: [(1, 'Idle Stand', 0)]
def comasa(L):  # corpo em pé com as asas do voo: peso
    return lambda t: [(1, 'Idle Stand', 0), (par(t, L), 'Fly', 0)]
exec(open(__file__.replace('dragao.py', 'dragao_golpes.py')).read())
def b64(t, L): return base64.b64encode(array.array(t, L).tobytes()).decode()
clip = {}
for k, (R, fps, lac) in CL.items():
    q, p = [], []; ant = [None] * N
    for L in R:
        for i, (r, o) in enumerate(L):
            r = r.normalized()
            if ant[i] and ant[i].dot(r) < 0: r = -r
            ant[i] = r; q += [round(r.x * 32767), round(r.y * 32767), round(r.z * 32767), round(r.w * 32767)]; p += [max(-32767, min(32767, round(x * 20000))) for x in o]
    clip[k] = {'n': len(R), 'fps': round(fps, 3), 'laco': lac, 'q': b64('h', q), 'p': b64('h', p)}
print({k: (c['n'], c['fps'], len(c['q']) // 1024) for k, c in clip.items()})
for i in ('Image_0', 'Image_3', 'Image_4', 'Image_5'): bpy.data.images[i].save(filepath=SAI + '.' + i + '.png') if False else bpy.data.images[i].save_render(SAI + '.' + i + '.png')
json.dump({'tipo': 'fera', 'nv': nv, 'v': b64('h', [round(x * 12000) for v in V for x in v]), 'uv': b64('H', [max(0, min(65535, round(x * 65535))) for u in UV for x in u]), 'f': b64('H', F), 'si': b64('B', SI), 'sw': b64('B', SW), 'ossos': [{'n': NM[i], 'p': pai[i], 'a': [round(x, 5) for x in CAB[i]]} for i in range(N)], 'clipes': clip}, open(SAI, 'w'))
