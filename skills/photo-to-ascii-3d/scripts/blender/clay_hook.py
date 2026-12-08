"""Loaded before a scene by `run.py check` for its second still: every surface becomes plain grey clay.

Colors and projected photo texture hide shape errors (a slab the wrong height, a missing bevel, a lid off
its hinge) because the eye reads the picture, not the form. The clay still shows only form and proportion.
Works on any scene without changes to it: the override is set just before the render starts.
"""
import bpy


@bpy.app.handlers.persistent                  # survives the scene's factory reset
def _clay(scene, *_):
    mat = bpy.data.materials.get("ascii3d_clay")
    if mat is None:
        mat = bpy.data.materials.new("ascii3d_clay")
        mat.use_nodes = True
        p = mat.node_tree.nodes["Principled BSDF"]
        p.inputs["Base Color"].default_value = (0.5, 0.5, 0.5, 1)
        p.inputs["Roughness"].default_value = 0.6
    for vl in scene.view_layers:
        vl.material_override = mat
    world = bpy.data.worlds.get("ascii3d_clay") or bpy.data.worlds.new("ascii3d_clay")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.2, 0.2, 0.2, 1)     # even ambient: scenes lit only by photo emission stay readable
    bg.inputs["Strength"].default_value = 1.0
    scene.world = world
    scene.view_settings.exposure -= 1.0                       # headroom; `sheet --level` brings it back up


bpy.app.handlers.render_pre.append(_clay)
