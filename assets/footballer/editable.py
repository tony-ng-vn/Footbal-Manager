"""Turn the validated Three.js GLB into a packed, editable Blender scene.

Run after tools/export-footballer.mjs. The game never needs Blender. Pass
-- --fbx for a convenience copy with the skin and all seven animation takes.
"""
from pathlib import Path
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "public/models/footballer.glb"
OUTPUT = Path(__file__).with_name("footballer.blend")


def scene_from_glb():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version = 0
    scene = bpy.context.scene
    scene.render.fps = 60
    scene.unit_settings.system = "METRIC"
    scene.view_settings.view_transform = "Standard"
    bpy.ops.import_scene.gltf(filepath=str(SOURCE), bone_heuristic="TEMPERANCE", merge_vertices=True)
    rig, = (o for o in scene.objects if o.type == "ARMATURE")
    body, = (o for o in scene.objects if o.type == "MESH")
    body.name = "Player"
    body.data.name = "Player"
    rig.data.name = "Mixamo · 22 joints"
    rig.data.display_type = "STICK"
    if len(rig.data.bones) != 22 or body.find_armature() != rig:
        raise ValueError("Missing armature or skin")
    for image in bpy.data.images:
        if not image.packed_file:
            image.pack()
        image.name = "Kit and number" if image.size[0] == 256 else "Surface roughness"
    for action in bpy.data.actions:
        action.name = action.name.removesuffix("_Footballer")
        action.use_fake_user = True
        action.use_frame_range = True
        action.use_cyclic = action.name != "Kick"
    if len(bpy.data.actions) != 7:
        raise ValueError("Missing animation takes")
    rig.animation_data.action = bpy.data.actions["Idle"]
    scene.frame_start, scene.frame_end = map(round, rig.animation_data.action.frame_range)
    scene.frame_set(0)

    # Named selections for editing the original mesh without breaking skin
    # weights, seams, the number UVs or the runtime's single draw call.
    groups = {k: [] for k in ("Skin", "Shirt", "Shorts", "Socks", "Boots", "Hair", "Face detail")}
    uv = body.data.uv_layers.active.data
    keys = list(groups)
    for loop in body.data.loops:
        u, v = uv[loop.index].uv
        key = "Shirt" if v < .75 else keys[int(u*8)]
        groups[key].append(loop.vertex_index)
    for key, indices in groups.items():
        if not indices:
            raise ValueError(f"Missing selection {key}")
        body.vertex_groups.new(name="Edit " + key).add(sorted(set(indices)), 1., "REPLACE")

    note = bpy.data.texts.new("Read me")
    note.write("""Player in metres. Select Footballer in the Outliner for the Action Editor.
The seven actions sample at 60 fps. Match the preview range to the chosen action.
Show bones in Overlays to pose the rig. Use the Edit groups on Player for mesh selections.
Kit and number is a packed texture multiplied by vertex colour. Source lives in src/body.
The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
Do not resell motion data directly, even in converted form.
""")
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != "VIEW_3D":
                continue
            space = area.spaces.active
            space.shading.type = "MATERIAL"
            space.overlay.show_bones = False
            space.overlay.show_floor = False
            space.overlay.show_axis_x = space.overlay.show_axis_y = False
            space.overlay.show_relationship_lines = False
            space.overlay.show_outline_selected = False
            view = space.region_3d
            view.view_distance = 3.28
            view.view_location = Vector((0, 0, .91))
            view.view_rotation = Vector((-2.65, 5., -.5)).to_track_quat("-Z", "Y")
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT), compress=True)
    return body


def export_fbx(body):
    # FBX's material exporter reads direct links. Keep vertex colours as an
    # attribute for importers that can multiply them with the colour texture.
    output = ROOT / "artifacts/body/footballer.fbx"
    output.parent.mkdir(parents=True, exist_ok=True)
    nodes = body.active_material.node_tree
    colour = next(n for n in nodes.nodes if n.type == "TEX_IMAGE" and n.image.size[0] == 256)
    shader = next(n for n in nodes.nodes if n.type == "BSDF_PRINCIPLED")
    nodes.links.new(colour.outputs["Color"], shader.inputs["Base Color"])
    colour.image.filepath_raw = str(output.with_name("kit.png"))
    colour.image.file_format = "PNG"
    colour.image.save()
    for group in list(body.vertex_groups):
        if group.name.startswith("Edit "):
            body.vertex_groups.remove(group)
    bpy.ops.export_scene.fbx(
        filepath=str(output), object_types={"ARMATURE", "MESH"}, add_leaf_bones=False,
        path_mode="COPY", embed_textures=True, bake_anim_use_nla_strips=False,
        bake_anim_use_all_actions=True, bake_anim_simplify_factor=0.0,
    )


if __name__ == "__main__":
    player = scene_from_glb()
    if "--fbx" in sys.argv:
        export_fbx(player)
