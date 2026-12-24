"""Repair the supplied Rigbake export. Run with python3 scripts/prepare-bapu.py [input.glb]."""
import json
import struct
import sys
from pathlib import Path

source = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / "Downloads/Mbapu-rigged.glb"
output = Path(__file__).resolve().parents[1] / "assets/3d/summons/Mbapu-rigged.glb"
raw = source.read_bytes()
size, = struct.unpack_from("<I", raw, 12)
gltf = json.loads(raw[20:20+size])
binary = raw[28+size:]
views = gltf["bufferViews"]
data = [binary[v["byteOffset"]:v["byteOffset"]+v["byteLength"]] for v in views]
accessors = gltf["accessors"]
bones = [gltf["nodes"][i]["name"] for i in gltf["skins"][0]["joints"]]
assert bones[14:22] == [side+part for side in ("Left", "Right") for part in ("UpLeg","Leg","Foot","ToeBase")]
assert accessors[13]["componentType"] == 5123
formats = ["<fff", "<fff", "<ff", "<4H", "<4f"]
pos, normal, uv, joints, weights = [list(struct.iter_unpack(fmt, data[i])) for i, fmt in enumerate(formats)]

def smooth(a, b, y):
    t = max(0, min(1, (y-a)/(b-a)))
    return t*t*(3-2*t)

# Both sandals originally shared one continuous skin. Remove the joining
# strip, then cap each inner heel independently using its own boundary edges.
faces = []
rims = {1: [], -1: []}
for face in struct.iter_unpack("<3H", data[13][:accessors[13]["count"]*2]):
    xs, ys, _ = zip(*(pos[i] for i in face))
    if max(ys) < -.8 and min(xs) < 0 < max(xs):
        for i, a in enumerate(face):
            b = face[(i+1)%3]
            if pos[a][0]*pos[b][0] > 0:
                rims[1 if pos[a][0]>0 else -1].append((a,b))
    else:
        faces.append(face)
for side, edges in rims.items():
    # Keep the cap UVs on each edge's own texture island.
    for a,b in edges:
        faces.append((a,b,len(pos)))
        pos.append((side*.001, -.9, -.093))
        normal.append((-side, 0, 0))
        uv.append(uv[a])
        joints.append(())
        weights.append(())

for i, (x,y,z) in enumerate(pos):
    side = 1 if x>0 else -1
    thigh = 14 if x>0 else 18
    if y < -.8:
        # Leave a small gap even with the feet side by side.
        pos[i] = (x + side*.009*smooth(-.8,-.86,y)*smooth(.078,0,abs(x)), y, z)
    if y < -.21 or (y < .065 and abs(x)<.214):
        # Finger envelopes on this export extend into the dhoti and calves.
        # Blend across the joined fabric only, never across the lower legs.
        pelvis = smooth(-.22, .065, y)
        width = .012 + .068*smooth(-.29,-.08,y)
        split = smooth(-width, width, x)
        if y > -.29:
            joints[i] = (0,14,18,0)
            weights[i] = (pelvis,(1-pelvis)*split,(1-pelvis)*(1-split),0)
        else:
            knee = smooth(-.31,-.51,y)
            ankle = smooth(-.78,-.89,y)
            toe = ankle*smooth(-.025,.115,z)*smooth(-.86,-.925,y)
            joints[i] = (thigh, thigh+1, thigh+2, thigh+3)
            weights[i] = (1-knee,knee-ankle,ankle-toe,toe)
    elif y<.29 and abs(x)<.35:
        # Keep the end of the shawl from following the thumb.
        joints[i] = tuple(0 if j>=22 else j for j in joints[i])

def pack(index, fmt, items):
    accessors[index]["count"] = len(items) * (3 if index==13 else 1)
    data[index] = b"".join(struct.pack(fmt,*item) for item in items)

for i, items in enumerate((pos,normal,uv,joints,weights)):
    pack(i,formats[i],items)
    accessors[i]["min"] = list(map(min,zip(*items)))
    accessors[i]["max"] = list(map(max,zip(*items)))
pack(13,"<3H", faces)
accessors[13]["max"] = [len(pos)-1]

# Drop the four unused authoring morphs. Keep the full skeleton and all maps.
mesh = gltf["meshes"][0]
mesh.pop("weights")
mesh.pop("extras")
primitive = mesh["primitives"][0]
primitive.pop("targets")
primitive["indices"] = 5
gltf["skins"][0]["inverseBindMatrices"] = 6
del accessors[5:13], views[5:13], data[5:13]
for i, accessor in enumerate(accessors):
    accessor["bufferView"] = i
for image in gltf["images"]:
    image["bufferView"] -= 8
body = bytearray()
for v, chunk in zip(views, data):
    v.update(byteOffset=len(body), byteLength=len(chunk))
    body.extend(chunk)
    body.extend(bytes(-len(body)%4))
gltf["buffers"][0]["byteLength"] = len(body)
meta = json.dumps(gltf, separators=(",", ":")).encode()
meta += b" " * (-len(meta)%4)
output.parent.mkdir(parents=True, exist_ok=True)
output.write_bytes(struct.pack("<4sIII4s", b"glTF",2,28+len(meta)+len(body),len(meta),b"JSON") +
                   meta + struct.pack("<I4s",len(body),b"BIN\0") + body)
print(output, len(pos), "vertices,", len(faces), "faces")
