"""Jana GLB permainan daripada tiga pek Quaternius Standard CC0.

python -I tools/convert/quaternius.py assets-src/quaternius <folder-output>
"""
import argparse
import json
from pathlib import Path
import struct

ROLES = [
    ('courier', 'Male', 'Hair_Buzzed', '#f59e0b', '#1d3a8a'),
    ('receiver-f', 'Female', 'Hair_Buns', '#2f7d6d', '#184c42'),
    ('receiver-m', 'Male', 'Hair_SimpleParted', '#3b5b92', '#333a42'),
]
CLIPS = ['Idle_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'PickUp_Table', 'Interact', 'Driving_Loop']
# Skala masa kitaran daripada ukuran langkah di tools/measure-courier-ground-speed.mjs.
CYCLE_SCALE = {'Walk_Loop': 0.58, 'Jog_Fwd_Loop': 1.4, 'Walk_Carry_Loop': 0.4}
UPPER = ('spine', 'neck', 'Head', 'clavicle', 'upperarm', 'lowerarm', 'hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
WIDTH = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
FORMATS = {5121: 'B', 5123: 'H', 5125: 'I', 5126: 'f'}


class Source:
    def __init__(self, path):
        raw = path.read_bytes()
        if path.suffix == '.glb':
            size = struct.unpack_from('<I', raw, 12)[0]
            self.doc = json.loads(raw[20:20 + size])
            self.data = raw[28 + size:]
        else:
            self.doc = json.loads(raw)
            self.data = path.with_suffix('.bin').read_bytes()

    def accessor(self, i):
        a = self.doc['accessors'][i]
        view = self.doc['bufferViews'][a['bufferView']]
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        fmt = '<' + FORMATS[a['componentType']] * WIDTH[a['type']]
        size = struct.calcsize(fmt)
        assert not a.get('sparse') and view.get('byteStride', size) == size
        return a, self.data[start:start + size * a['count']]

    def values(self, i):
        a, data = self.accessor(i)
        return list(struct.iter_unpack('<' + FORMATS[a['componentType']] * WIDTH[a['type']], data))


def linear(channel):
    x = channel / 255
    return x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4


def color(hex_value):
    return [linear(v) for v in bytes.fromhex(hex_value[1:])]


def build(body, hair, ual1, ual2, role, output):
    name, gender, _, shirt, trousers = role
    doc = {k: body.doc[k] for k in ('scene', 'scenes', 'nodes', 'skins')}
    doc.update(asset={'version': '2.0', 'generator': 'Quaternius CC0 game converter'},
               meshes=[], materials=[], accessors=[], bufferViews=[], animations=[])
    binary = bytearray()
    joints = [doc['nodes'][i]['name'] for i in doc['skins'][0]['joints']]

    def append(data, **accessor):
        binary.extend(bytes(-len(binary) % 4))
        view = len(doc['bufferViews'])
        doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(binary), 'byteLength': len(data)})
        binary.extend(data)
        doc['accessors'].append(dict(accessor, bufferView=view))
        return len(doc['accessors']) - 1

    def copy(source, index):
        a, data = source.accessor(index)
        return append(data, **{k: v for k, v in a.items() if k not in ('bufferView', 'byteOffset')})

    skin = doc['skins'][0]
    skin['inverseBindMatrices'] = copy(body, skin['inverseBindMatrices'])
    palette = {k: color(v) for k, v in dict(shirt=shirt, trousers=trousers, shoe='#202326', skin='#b07a52').items()}

    def garment(joint):
        if joint.startswith(('foot', 'ball')):
            return 'shoe'
        if joint.startswith(('pelvis', 'thigh', 'calf')):
            return 'trousers'
        if joint.startswith(('spine', 'clavicle', 'upperarm')) or gender == 'Female' and joint.startswith('lowerarm'):
            return 'shirt'
        return 'skin'

    def mesh(source, original, flat, paint=False):
        material = len(doc['materials'])
        doc['materials'].append({'pbrMetallicRoughness': {
            'baseColorFactor': [*color(flat), 1], 'metallicFactor': 0, 'roughnessFactor': 0.9,
        }})
        primitives = []
        for prim in original['primitives']:
            src = prim['attributes']
            attrs = {k: copy(source, src[k]) for k in ('POSITION', 'NORMAL', 'WEIGHTS_0')}
            if source is hair:
                mapping = [joints.index(hair.doc['nodes'][i]['name']) for i in hair.doc['skins'][0]['joints']]
                rows = source.values(src['JOINTS_0'])
                attrs['JOINTS_0'] = append(bytes(mapping[i] for row in rows for i in row), componentType=5121,
                                          type='VEC4', count=len(rows))
            else:
                attrs['JOINTS_0'] = copy(source, src['JOINTS_0'])
            if paint:
                rows = source.values(src['JOINTS_0'])
                weights = source.values(src['WEIGHTS_0'])
                rgb = bytearray()
                for indices, weight in zip(rows, weights, strict=True):
                    bone = joints[indices[max(range(4), key=weight.__getitem__)]]
                    rgb.extend(round(channel * 255) for channel in palette[garment(bone)])
                    rgb.append(255)
                attrs['COLOR_0'] = append(rgb, componentType=5121, type='VEC4', count=len(rows), normalized=True)
            primitives.append({'attributes': attrs, 'indices': copy(source, prim['indices']), 'material': material})
        doc['meshes'].append({'name': original['name'], 'primitives': primitives})
        return len(doc['meshes']) - 1

    for node in doc['nodes']:
        if 'mesh' in node:
            is_body = 'superhero' in node['name'].lower()
            flat = '#ffffff' if is_body else '#52372c' if node['name'] == 'Eyes' else '#30231f'
            node['mesh'] = mesh(body, body.doc['meshes'][node['mesh']], flat, is_body)
    hair_node = next(n for n in hair.doc['nodes'] if 'mesh' in n)
    root = doc['scenes'][doc['scene']]['nodes'][0]
    hair_index = len(doc['nodes'])
    doc['nodes'][root]['children'].append(hair_index)
    doc['nodes'].append({'name': hair_node['name'], 'skin': 0,
                         'mesh': mesh(hair, hair.doc['meshes'][hair_node['mesh']], '#30231f')})

    targets = {n['name']: i for i, n in enumerate(doc['nodes'])}

    def tracks(source, clip_name):
        clip = next(a for a in source.doc['animations'] if a['name'] == clip_name)
        for ch in clip['channels']:
            target = ch['target']
            node = source.doc['nodes'][target['node']]
            bone, prop = node['name'], target['path']
            if bone != 'root' and (prop == 'rotation' or bone == 'pelvis' and prop == 'translation'):
                yield bone, prop, node, clip['samplers'][ch['sampler']]

    def animation(source, clip_name, out_name, standing=False):
        channels, samplers, inputs = [], [], {}
        entries = [(source, t, False) for t in tracks(source, clip_name)]
        if standing:
            entries = [(ual1, t, False) for t in tracks(ual1, 'Idle_Loop') if not t[0].startswith(UPPER)]
            entries += [(source, t, True) for t in tracks(source, clip_name) if t[0].startswith(UPPER)]
        for origin, (bone, prop, node, sampler), freeze in entries:
            key = (origin, sampler['input'], freeze)
            if key not in inputs:
                if freeze:
                    inputs[key] = append(struct.pack('<f', 0), componentType=5126, type='SCALAR', count=1,
                                         min=[0], max=[0])
                elif not standing and clip_name in CYCLE_SCALE:
                    times = [t * CYCLE_SCALE[clip_name] for (t,) in origin.values(sampler['input'])]
                    inputs[key] = append(struct.pack(f'<{len(times)}f', *times), componentType=5126,
                                         type='SCALAR', count=len(times), min=[times[0]], max=[times[-1]])
                else:
                    inputs[key] = copy(origin, sampler['input'])
            target = targets[bone]
            if freeze:
                value = origin.values(sampler['output'])[0]
                out = append(struct.pack('<4f', *value), componentType=5126, type='VEC4', count=1)
            elif prop == 'translation':
                rest = doc['nodes'][target]['translation']
                offset = [dst - src for dst, src in zip(rest, node['translation'], strict=True)]
                values = origin.values(sampler['output'])
                adjusted = [v + delta for row in values for v, delta in zip(row, offset, strict=True)]
                out = append(struct.pack(f'<{len(adjusted)}f', *adjusted), componentType=5126,
                             type='VEC3', count=len(values))
            else:
                out = copy(origin, sampler['output'])
            channels.append({'sampler': len(samplers), 'target': {'node': target, 'path': prop}})
            samplers.append({'input': inputs[key], 'output': out, 'interpolation': 'LINEAR'})
        doc['animations'].append({'name': out_name, 'channels': channels, 'samplers': samplers})

    for clip in CLIPS:
        animation(ual1, clip, clip)
    animation(ual2, 'Walk_Carry_Loop', 'Walk_Carry_Loop')
    animation(ual2, 'Walk_Carry_Loop', 'Carry_Stand', standing=True)

    binary.extend(bytes(-len(binary) % 4))
    doc['buffers'] = [{'byteLength': len(binary)}]
    header = json.dumps(doc, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    glb = (struct.pack('<4sIII4s', b'glTF', 2, 28 + len(header) + len(binary), len(header), b'JSON')
           + header + struct.pack('<I4s', len(binary), b'BIN\0') + binary)
    if len(glb) > 1_500_000 or b'mixamo' in glb.lower():
        raise ValueError(f'Aset tidak memenuhi syarat: {name} ({len(glb)} bait)')
    path = output / f'{name}.glb'
    path.write_bytes(glb)
    print(f'{path}: {len(glb)} bait')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    base = args.source / 'base-characters' / 'Universal Base Characters[Standard]'
    bodies = base / 'Base Characters' / 'Godot - UE'
    hairs = base / 'Hairstyles' / 'Rigged to Head Bone' / 'glTF (Godot -Unreal)'
    ual1 = Source(args.source / 'animation-library' / 'Universal Animation Library[Standard]' / 'Unreal-Godot' / 'UAL1_Standard.glb')
    ual2 = Source(args.source / 'animation-library-2' / 'extracted' / 'Unreal-Godot' / 'UAL2_Standard.glb')
    args.output.mkdir(parents=True, exist_ok=True)
    for role in ROLES:
        _, gender, hairstyle, *_ = role
        build(Source(bodies / f'Superhero_{gender}_FullBody.gltf'), Source(hairs / f'{hairstyle}.gltf'),
              ual1, ual2, role, args.output)


if __name__ == '__main__':
    main()
