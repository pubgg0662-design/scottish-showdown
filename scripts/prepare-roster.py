"""Make game copies of the five Rigbake exports, excluding editor-only pose morphs."""
import json
import struct
import sys
from pathlib import Path

downloads = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.home() / 'Downloads'
folder = Path(__file__).resolve().parents[1] / 'assets/3d/characters'
models = {'sahil': '02-sahil', 'sanjay biswas': '04-sanjay-biswas',
          'Geet avinash': '11-geet-avinash', 'skt': '14-skt', 'bihu': '21-bihu'}

def prepare(source, output):
    raw = source.read_bytes()
    size, = struct.unpack_from('<I', raw, 12)
    gltf = json.loads(raw[20:20+size])
    mesh, = gltf['meshes']
    primitive, = mesh['primitives']
    skin, = gltf['skins']
    assert len(skin['joints']) == 65 and not gltf.get('animations')
    assert len(primitive['targets']) == 4 and primitive['indices'] == 13
    assert [a['bufferView'] for a in gltf['accessors']] == list(range(15))
    # The bind mesh, original skin weights and texture bytes are unchanged.
    for key in ('weights','extras'):
        mesh.pop(key, None)
    del primitive['targets']
    primitive['indices'] = 5
    skin['inverseBindMatrices'] = 6
    del gltf['accessors'][5:13], gltf['bufferViews'][5:13]
    for i, a in enumerate(gltf['accessors']):
        a['bufferView'] = i
    for image in gltf['images']:
        image['bufferView'] -= 8
    binary = bytearray()
    for view in gltf['bufferViews']:
        start = 28 + size + view['byteOffset']
        view['byteOffset'] = len(binary)
        binary.extend(raw[start:start+view['byteLength']])
        binary.extend(bytes(-len(binary)%4))
    gltf['buffers'][0]['byteLength'] = len(binary)
    meta = json.dumps(gltf,separators=(',',':')).encode()
    meta += b' ' * (-len(meta)%4)
    output.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(binary),len(meta),b'JSON')+
                       meta+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
    print(output.name, output.stat().st_size)

for name, target in models.items():
    prepare(downloads/(name+'-rigged.glb'),folder/(target+'-rigged.glb'))
