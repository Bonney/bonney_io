# Converts Xcode's V68.usdz (the iPhone Duo model) to the skinned GLB that
# /mockups/ loads, with its fold animations and Light and Dark finishes.
# See /mockups/CLAUDE.md for how to run it.
import sys, json, io, struct, os
import numpy as np
from PIL import Image
from pxr import Usd, UsdSkel, UsdGeom, UsdShade, Gf, Ar

SRC, OUT = sys.argv[1], sys.argv[2]
CM = 0.01  # stage is in centimeters; glTF is in meters
FPS = 24.0
CLIPS = {"r_over_l": 0, "l_over_r": 130, "book_close": 260}  # start frames; each runs 120 frames, 1.5 degrees per frame
CLIP_FRAMES = 120
RENAME = {"mQHVkATpIwJRVQx": "InnerDisplay", "zaWsadDZpWAUDAX": "CoverDisplay"}

def open_stage(variant):
    st = Usd.Stage.Open(SRC)
    st.SetEditTarget(st.GetSessionLayer())  # keep the selection out of the shared root layer
    st.GetPrimAtPath("/root").GetVariantSets().GetVariantSet("color").SetVariantSelection(variant)
    return st

stage = open_stage("Light")
dark_stage = open_stage("Dark")

# ---------- glTF builder ----------
gltf = {"asset": {"version": "2.0", "generator": "bonney.cc usd2glb"}, "scene": 0, "scenes": [{"nodes": []}],
        "nodes": [], "meshes": [], "materials": [], "textures": [], "images": [], "samplers": [],
        "accessors": [], "bufferViews": [], "buffers": [], "skins": [], "animations": [],
        "extensionsUsed": []}
blob = bytearray()

def add_view(data, target=None):
    global blob
    while len(blob) % 4: blob.append(0)
    off = len(blob); blob += data
    v = {"buffer": 0, "byteOffset": off, "byteLength": len(data)}
    if target: v["target"] = target
    gltf["bufferViews"].append(v)
    return len(gltf["bufferViews"]) - 1

def add_accessor(arr, ctype, typ, target=None, minmax=False, normalized=False):
    arr = np.ascontiguousarray(arr)
    view = add_view(arr.tobytes(), target)
    a = {"bufferView": view, "componentType": ctype, "count": int(arr.shape[0]), "type": typ}
    if normalized: a["normalized"] = True
    if minmax:
        a["min"] = [float(x) for x in arr.min(axis=0).reshape(-1)]
        a["max"] = [float(x) for x in arr.max(axis=0).reshape(-1)]
    gltf["accessors"].append(a)
    return len(gltf["accessors"]) - 1

def use_ext(name):
    if name not in gltf["extensionsUsed"]: gltf["extensionsUsed"].append(name)

# ---------- Skeleton ----------
skel_prim = next(p for p in stage.Traverse() if p.IsA(UsdSkel.Skeleton))
skel = UsdSkel.Skeleton(skel_prim)
joints = [str(j) for j in skel.GetJointsAttr().Get()]
binds = skel.GetBindTransformsAttr().Get()
cache = UsdSkel.Cache()
cache.Populate(UsdSkel.Root(stage.GetPrimAtPath("/root/entity_grp")), Usd.TraverseInstanceProxies())
squery = cache.GetSkelQuery(skel)

def local_trs(t):
    out = []
    for m in squery.ComputeJointLocalTransforms(t):
        x = Gf.Transform(Gf.Matrix4d(m))
        tr = x.GetTranslation(); q = x.GetRotation().GetQuat()
        im = q.GetImaginary()
        out.append(([tr[0] * CM, tr[1] * CM, tr[2] * CM], [im[0], im[1], im[2], q.GetReal()]))
    return out

rest = local_trs(0)
joint_nodes = []
for i, path in enumerate(joints):
    t, r = rest[i]
    gltf["nodes"].append({"name": "joint_" + path.split("/")[-1], "translation": t, "rotation": r})
    joint_nodes.append(len(gltf["nodes"]) - 1)
for i, path in enumerate(joints):
    parent = path.rsplit("/", 1)[0]
    if parent in joints:
        gltf["nodes"][joint_nodes[joints.index(parent)]].setdefault("children", []).append(joint_nodes[i])
    else:
        gltf["scenes"][0]["nodes"].append(joint_nodes[i])

ibms = []
for b in binds:
    m = Gf.Matrix4d(b)
    m.SetTranslateOnly(m.ExtractTranslation() * CM)
    inv = m.GetInverse()
    ibms.append([inv[r][c] for r in range(4) for c in range(4)])  # USD row-vector layout == glTF column-major
gltf["skins"].append({"joints": joint_nodes, "skeleton": joint_nodes[0],
                      "inverseBindMatrices": add_accessor(np.array(ibms, np.float32), 5126, "MAT4")})

# ---------- Textures ----------
def asset_bytes(asset):
    # asset.resolvedPath looks like /path/V68.usdz[inner/file.png]
    a = Ar.GetResolver().OpenAsset(Ar.ResolvedPath(asset.resolvedPath))
    return bytes(a.GetBuffer())

image_index = {}
def add_image(key, data, mime):
    if key in image_index: return image_index[key]
    view = add_view(data)
    gltf["images"].append({"bufferView": view, "mimeType": mime})
    image_index[key] = len(gltf["images"]) - 1
    return image_index[key]

sampler_index = {}
def add_sampler(wrap):
    if wrap in sampler_index: return sampler_index[wrap]
    code = {"repeat": 10497, "clamp": 33071, "mirror": 33648}
    gltf["samplers"].append({"magFilter": 9729, "minFilter": 9987, "wrapS": code.get(wrap[0], 10497), "wrapT": code.get(wrap[1], 10497)})
    sampler_index[wrap] = len(gltf["samplers"]) - 1
    return sampler_index[wrap]

tex_index = {}
def add_texture(key, data, mime, wrap=("repeat", "repeat")):
    k = (key, wrap)
    if k in tex_index: return tex_index[k]
    gltf["textures"].append({"source": add_image(key, data, mime), "sampler": add_sampler(wrap)})
    tex_index[k] = len(gltf["textures"]) - 1
    return tex_index[k]

def pil(data):
    return Image.open(io.BytesIO(data))

def encode(img, alpha=False):
    b = io.BytesIO()
    if alpha: img.save(b, "PNG", optimize=True); return b.getvalue(), "image/png"
    img.convert("RGB").save(b, "JPEG", quality=90); return b.getvalue(), "image/jpeg"

def mime_of(data):
    return "image/png" if data[:4] == b"\x89PNG" else "image/jpeg"

# ---------- Materials ----------
def read_input(shader, name):
    """Returns ('const', value) or ('tex', info) or None."""
    inp = shader.GetInput(name)
    if not inp: return None
    src = inp.GetConnectedSource()
    if not src:
        v = inp.Get()
        return None if v is None else ("const", v)
    s, out_name, _ = src
    s = UsdShade.Shader(s.GetPrim())
    if s.GetIdAttr().Get() != "UsdUVTexture": return None
    file_attr = s.GetInput("file").Get()
    stin = s.GetInput("st").GetConnectedSource()
    varname = "st"
    if stin:
        rdr = UsdShade.Shader(stin[0].GetPrim())
        vn = rdr.GetInput("varname").Get()
        if vn: varname = str(vn)
    get = lambda n, d=None: (s.GetInput(n).Get() if s.GetInput(n) and s.GetInput(n).Get() is not None else d)
    return ("tex", {"data": asset_bytes(file_attr), "key": file_attr.resolvedPath, "channel": out_name,
                    "uv": varname, "scale": get("scale"), "bias": get("bias"),
                    "wrap": (str(get("wrapS", "repeat")), str(get("wrapT", "repeat")))})

UVSET = {"st": 0, "st1": 1}

def convert_material(mat):
    shader = mat.ComputeSurfaceSource()[0]
    name = mat.GetPrim().GetName()
    g = {"name": name, "pbrMetallicRoughness": {}, "doubleSided": True}
    pbr = g["pbrMetallicRoughness"]
    diffuse = read_input(shader, "diffuseColor")
    opacity = read_input(shader, "opacity")
    metallic = read_input(shader, "metallic")
    rough = read_input(shader, "roughness")
    occl = read_input(shader, "occlusion")
    normal = read_input(shader, "normal")
    emissive = read_input(shader, "emissiveColor")
    cc = read_input(shader, "clearcoat")
    ccr = read_input(shader, "clearcoatRoughness")
    ior = read_input(shader, "ior")

    base = [1, 1, 1, 1]
    if diffuse and diffuse[0] == "const": base[:3] = list(diffuse[1])
    elif not diffuse: base[:3] = [0.18, 0.18, 0.18]
    if opacity and opacity[0] == "const": base[3] = float(opacity[1])
    if diffuse and diffuse[0] == "tex":
        d = diffuse[1]
        if opacity and opacity[0] == "tex":
            im = pil(d["data"]).convert("RGB")
            a = pil(opacity[1]["data"]).convert("L").resize(im.size)
            im.putalpha(a)
            data, mime = encode(im, alpha=True)
            key = d["key"] + "+alpha:" + opacity[1]["key"]
            g["alphaMode"] = "BLEND"
        else:
            data, mime = d["data"], mime_of(d["data"])
            key = d["key"]
        pbr["baseColorTexture"] = {"index": add_texture(key, data, mime, d["wrap"]), "texCoord": UVSET[d["uv"]]}
    if base[3] < 1: g["alphaMode"] = "BLEND"
    pbr["baseColorFactor"] = [float(x) for x in base]

    mval = float(metallic[1]) if metallic and metallic[0] == "const" else (0.0 if not metallic else 1.0)
    rval = float(rough[1]) if rough and rough[0] == "const" else (0.5 if not rough else 1.0)
    pbr["metallicFactor"], pbr["roughnessFactor"] = mval, rval
    rt = rough[1] if rough and rough[0] == "tex" else None
    mt = metallic[1] if metallic and metallic[0] == "tex" else None
    if rt or mt:
        ref = rt or mt
        size = pil(ref["data"]).size
        G = pil(rt["data"]).convert("RGB").split()[0].resize(size) if rt else Image.new("L", size, 255)
        B = pil(mt["data"]).convert("RGB").split()[0].resize(size) if mt else Image.new("L", size, 255)
        im = Image.merge("RGB", (Image.new("L", size, 0), G, B))
        data, mime = encode(im)
        key = "mr:" + (rt["key"] if rt else "") + "|" + (mt["key"] if mt else "")
        pbr["metallicRoughnessTexture"] = {"index": add_texture(key, data, mime, ref["wrap"]), "texCoord": UVSET[ref["uv"]]}
    if occl and occl[0] == "tex":
        o = occl[1]
        g["occlusionTexture"] = {"index": add_texture(o["key"], o["data"], mime_of(o["data"]), o["wrap"]), "texCoord": UVSET[o["uv"]]}
    if normal and normal[0] == "tex":
        n = normal[1]
        g["normalTexture"] = {"index": add_texture(n["key"], n["data"], mime_of(n["data"]), n["wrap"]), "texCoord": UVSET[n["uv"]]}
    if emissive:
        if emissive[0] == "const":
            g["emissiveFactor"] = [float(x) for x in emissive[1]]
        else:
            e = emissive[1]
            g["emissiveTexture"] = {"index": add_texture(e["key"], e["data"], mime_of(e["data"]), e["wrap"]), "texCoord": UVSET[e["uv"]]}
            g["emissiveFactor"] = [1, 1, 1]
            s = e["scale"]
            if s is not None and s[0] != 1:
                use_ext("KHR_materials_emissive_strength")
                g.setdefault("extensions", {})["KHR_materials_emissive_strength"] = {"emissiveStrength": float(s[0])}
    ccv = float(cc[1]) if cc and cc[0] == "const" else (0.5 if cc else 0.0)
    if ccv > 0:
        use_ext("KHR_materials_clearcoat")
        crv = float(ccr[1]) if ccr and ccr[0] == "const" else 0.05
        g.setdefault("extensions", {})["KHR_materials_clearcoat"] = {"clearcoatFactor": ccv, "clearcoatRoughnessFactor": crv}
    if ior and ior[0] == "const" and abs(float(ior[1]) - 1.5) > 1e-3:
        use_ext("KHR_materials_ior")
        g.setdefault("extensions", {})["KHR_materials_ior"] = {"ior": float(ior[1])}
    return g

material_cache = {}
def material_index(g):
    key = json.dumps(g, sort_keys=True)
    if key not in material_cache:
        gltf["materials"].append(g)
        material_cache[key] = len(gltf["materials"]) - 1
    return material_cache[key]

# ---------- Meshes ----------
def primvar_fv(pv, counts_total, fvi):
    """Returns a per-face-vertex array for a primvar of any interpolation."""
    vals = np.array(pv.Get(), dtype=np.float32)
    idx = pv.GetIndices() if pv.IsIndexed() else None
    interp = pv.GetInterpolation()
    if idx is not None and len(idx): vals = vals[np.array(idx)]
    if interp == "faceVarying": return vals
    if interp in ("vertex", "varying"): return vals[fvi]
    raise ValueError("unsupported interpolation " + interp)

dark_map = {}
meshes_out = []
bbox_min, bbox_max = np.full(3, 1e9), np.full(3, -1e9)
for prim in stage.Traverse():
    if not prim.IsA(UsdGeom.Mesh): continue
    m = UsdGeom.Mesh(prim)
    pts = np.array(m.GetPointsAttr().Get(), dtype=np.float32) * CM
    counts = np.array(m.GetFaceVertexCountsAttr().Get())
    fvi = np.array(m.GetFaceVertexIndicesAttr().Get())
    nfv = len(fvi)
    pv = UsdGeom.PrimvarsAPI(prim)
    nrm_attr = m.GetNormalsAttr()
    interp = m.GetNormalsInterpolation()
    nrm = np.array(nrm_attr.Get(), dtype=np.float32)
    nrm = nrm if interp == "faceVarying" else nrm[fvi]
    st = primvar_fv(pv.GetPrimvar("st"), nfv, fvi)
    st1p = pv.GetPrimvar("st1")
    st1 = primvar_fv(st1p, nfv, fvi) if st1p and st1p.HasValue() else st.copy()

    name = RENAME.get(prim.GetName(), prim.GetName())
    if name in ("InnerDisplay", "CoverDisplay"):
        # Planar UVs over the screen so a screenshot fills it upright. Up is -Z.
        # Inner screen is seen from +Y (right is +X); the cover screen from -Y (right is -X).
        p = pts[fvi]
        x0, x1 = p[:, 0].min(), p[:, 0].max(); z0, z1 = p[:, 2].min(), p[:, 2].max()
        u = (p[:, 0] - x0) / (x1 - x0)
        if name == "CoverDisplay": u = 1 - u
        v = (p[:, 2] - z0) / (z1 - z0)
        st = np.stack([u, 1 - v], 1).astype(np.float32)  # flipped back below
        print(name, "size cm", (x1 - x0) / CM, (z1 - z0) / CM)

    sk = UsdSkel.BindingAPI(prim)
    mj = [str(j) for j in sk.GetJointsAttr().Get()]
    remap = np.array([joints.index(j) for j in mj])
    ji_pv, jw_pv = sk.GetJointIndicesPrimvar(), sk.GetJointWeightsPrimvar()
    es = ji_pv.GetElementSize()
    ji = remap[np.array(ji_pv.Get()).reshape(-1, es)]
    jw = np.array(jw_pv.Get(), dtype=np.float32).reshape(-1, es)
    if ji_pv.GetInterpolation() == "constant":
        ji = np.repeat(ji, len(pts), 0); jw = np.repeat(jw, len(pts), 0)
    order = np.argsort(-jw, axis=1)[:, :4]
    ji4 = np.take_along_axis(ji, order, 1); jw4 = np.take_along_axis(jw, order, 1)
    if es < 4:
        ji4 = np.pad(ji4, ((0, 0), (0, 4 - ji4.shape[1]))); jw4 = np.pad(jw4, ((0, 0), (0, 4 - jw4.shape[1])))
    jw4 = jw4 / np.maximum(jw4.sum(1, keepdims=True), 1e-8)

    # Per face-vertex attributes, then dedupe.
    P = pts[fvi]; N = nrm; UV0 = st.copy(); UV1 = st1.copy()
    if name not in ("InnerDisplay", "CoverDisplay"): UV0[:, 1] = 1 - UV0[:, 1]
    UV1[:, 1] = 1 - UV1[:, 1]
    J = ji4[fvi]; W = jw4[fvi]
    key = np.concatenate([fvi[:, None].astype(np.float32), np.round(N, 4), np.round(UV0, 5), np.round(UV1, 5)], 1)
    _, first, inverse = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inverse = inverse.reshape(-1)
    # triangulate fans in face-vertex space
    tris = []
    o = 0
    for c in counts:
        for k in range(1, c - 1): tris.append((o, o + k, o + k + 1))
        o += c
    tris = inverse[np.array(tris).reshape(-1)].astype(np.uint32)
    P, N, UV0, UV1, J, W = P[first], N[first], UV0[first], UV1[first], J[first], W[first]
    N = N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-8)
    bbox_min = np.minimum(bbox_min, P.min(0)); bbox_max = np.maximum(bbox_max, P.max(0))

    attrs = {"POSITION": add_accessor(P.astype(np.float32), 5126, "VEC3", 34962, minmax=True),
             "NORMAL": add_accessor(N.astype(np.float32), 5126, "VEC3", 34962),
             "TEXCOORD_0": add_accessor(UV0.astype(np.float32), 5126, "VEC2", 34962),
             "TEXCOORD_1": add_accessor(UV1.astype(np.float32), 5126, "VEC2", 34962),
             "JOINTS_0": add_accessor(J.astype(np.uint8), 5121, "VEC4", 34962),
             "WEIGHTS_0": add_accessor(W.astype(np.float32), 5126, "VEC4", 34962)}
    idx_type, idx_np = (5123, np.uint16) if len(P) < 65536 else (5125, np.uint32)
    indices = add_accessor(tris.astype(idx_np), idx_type, "SCALAR", 34963)

    mat = UsdShade.MaterialBindingAPI(prim).ComputeBoundMaterial()[0]
    light_idx = material_index(convert_material(mat))
    dmat = UsdShade.MaterialBindingAPI(dark_stage.GetPrimAtPath(prim.GetPath())).ComputeBoundMaterial()[0]
    dark_idx = material_index(convert_material(dmat))
    if dark_idx != light_idx: dark_map[name] = dark_idx

    gltf["meshes"].append({"name": name, "primitives": [{"attributes": attrs, "indices": indices, "material": light_idx}]})
    gltf["nodes"].append({"name": name, "mesh": len(gltf["meshes"]) - 1, "skin": 0})
    gltf["scenes"][0]["nodes"].append(len(gltf["nodes"]) - 1)

# ---------- Animations ----------
# Each clip goes from open flat (frame 0) to closed (frame 120), 1.5 degrees per frame.
for clip, start in CLIPS.items():
    frames = list(range(start, start + CLIP_FRAMES + 1))
    samples = [local_trs(f) for f in frames]
    times = np.array([(f - start) / FPS for f in frames], np.float32)
    t_acc = add_accessor(times[:, None], 5126, "SCALAR", minmax=True)
    channels, samplers = [], []
    for j in range(len(joints)):
        T = np.array([s[j][0] for s in samples], np.float32)
        R = np.array([s[j][1] for s in samples], np.float32)
        for i in range(1, len(R)):  # keep quaternions on one hemisphere for interpolation
            if np.dot(R[i], R[i - 1]) < 0: R[i] = -R[i]
        if np.ptp(T, axis=0).max() > 1e-7:
            samplers.append({"input": t_acc, "output": add_accessor(T, 5126, "VEC3"), "interpolation": "LINEAR"})
            channels.append({"sampler": len(samplers) - 1, "target": {"node": joint_nodes[j], "path": "translation"}})
        if np.ptp(R, axis=0).max() > 1e-6:
            samplers.append({"input": t_acc, "output": add_accessor(R, 5126, "VEC4"), "interpolation": "LINEAR"})
            channels.append({"sampler": len(samplers) - 1, "target": {"node": joint_nodes[j], "path": "rotation"}})
    gltf["animations"].append({"name": clip, "channels": channels, "samplers": samplers})

gltf["scenes"][0]["extras"] = {
    "finishes": {"Dark": dark_map},
    "fold": {"clipFrames": CLIP_FRAMES, "fps": FPS, "degreesPerFrame": 180 / CLIP_FRAMES},
    "source": "Xcode DeviceKit V68.usdz",
}
for k in [k for k, v in gltf.items() if v == []]: del gltf[k]

while len(blob) % 4: blob.append(0)
gltf["buffers"] = [{"byteLength": len(blob)}]
js = json.dumps(gltf, separators=(",", ":")).encode()
while len(js) % 4: js += b" "
with open(OUT, "wb") as f:
    f.write(struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(blob)))
    f.write(struct.pack("<II", len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack("<II", len(blob), 0x004E4942)); f.write(blob)
print("wrote", OUT, os.path.getsize(OUT), "bytes;", len(gltf["meshes"]), "meshes,", len(gltf["materials"]), "materials,",
      len(gltf.get("images", [])), "images; bbox m", bbox_min.round(4), bbox_max.round(4), "dark overrides", len(dark_map))
