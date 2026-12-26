"""Bake the fitted skin and in-place poses for the match viewer. See techniques.md."""
import gzip
import json
from pathlib import Path

import bpy

scene = bpy.context.scene
player = bpy.data.objects["Player"]
rig = player.find_armature()
bones = list(rig.pose.bones)
names = [b.name.removeprefix("mixamorig") for b in bones]


def xyz(v):
    return v[0], v[2], -v[1]


def quantize(values):
    return [round(v * 10000) for v in values]


def clip(action):
    rig.animation_data.action = action
    rig.animation_data.action_slot = action.slots[0]
    rotations = []
    assert action.frame_range[0] == 0
    for frame in range(int(action.frame_range[1]) + 1):
        scene.frame_set(frame)
        # Remove Blender's bind roll before changing axes. The viewer uses
        # identity bind rotations and supplies all root travel from the replay.
        world = {b.name: b.matrix.to_quaternion() @ b.bone.matrix_local.to_quaternion().inverted()
                 for b in bones}
        for bone in bones:
            q = world[bone.name]
            if bone.parent:
                q = world[bone.parent.name].inverted() @ q
            rotations.extend(quantize((q.x, q.z, -q.y, q.w)))
    return {"focus": action.pose_markers["Focus"].frame, "rotations": rotations}


# Each swatch follows the player's match strip. Only the printed jersey
# panels need varying UVs. Tint factors are linear vertex colours.
swatches = {
    "Skin": "skin", "Lips": "skin", "Midnight jersey": "shirt",
    "Ivory trim": "shorts", "Gold piping": "detail", "Cloud shorts": "shorts",
    "Socks": "socks", "Boot leather": "boots", "Sole": "detail",
    "Cropped hair": "hair", "Brow": "hair", "Sclera": "detail",
    "Iris": "detail", "Pupil": "detail",
}
tints = {
    "Lips": (.78, .42, .43), "Sole": (.03, .03, .04), "Boot leather": (.21, .24, .30),
    "Gold piping": (.94, .62, .22), "Sclera": (.8, .75, .7),
    "Iris": (.08, .045, .032), "Pupil": (.005, .005, .005),
}


def skin():
    mesh = player.data
    mesh.calc_loop_triangles()
    regions = json.loads(player["regions"])
    keys = mesh.shape_keys.key_blocks
    shapes = {key: {"position": [], "normal": []} for key in ("Coil", "Sweep")}
    normals = {key: keys[key].normals_vertex_get() for key in shapes}
    vertices, indices, joints, weights, colors, panels = {}, [], [], [], [], []
    for tri in mesh.loop_triangles:
        region = mesh.attributes["wardrobe_region"].data[tri.polygon_index].value
        label = regions[region]
        back = label == "Midnight jersey" and mesh.uv_layers.active.data[tri.loops[0]].uv.x > .5
        for i in tri.vertices:
            key = i, region, back
            indices.append(vertices.setdefault(key, len(vertices)))
            if indices[-1] < len(panels):
                continue
            for name, shape in shapes.items():
                shape["position"].extend(quantize(xyz(keys[name].data[i].co)))
                shape["normal"].extend(quantize(xyz(normals[name][3*i:3*i+3])))
            vertex = mesh.vertices[i]
            groups = [(names.index(player.vertex_groups[g.group].name.removeprefix("mixamorig")), g.weight)
                      for g in vertex.groups if g.weight > 0]
            assert 0 < len(groups) <= 4
            groups += [(0, 0)] * (4 - len(groups))
            joints.extend(j for j, _ in groups)
            weights.extend(quantize(w for _, w in groups))
            colors.extend(tints.get(label, (1, 1, 1)))
            panels.append("back" if back else swatches[label])
    return dict(shapes=shapes, indices=indices, joints=joints, weights=weights,
                colors=colors, panels=panels)


data = dict(bones=names, hz=scene.render.fps, skin=skin(),
            clips={a.name: clip(a) for a in bpy.data.actions})
output = Path(__file__).resolve().parents[2] / "src/body/athlete.bin"
output.write_bytes(gzip.compress(json.dumps(data, separators=(",", ":")).encode(), mtime=0))
print(len(data["clips"]), "clips,", len(data["skin"]["indices"]) // 3, "triangles,", output.stat().st_size, "bytes")
