import bpy, look
from nodes import Graph
import air
def material(name):
    key=f"clay_{name}" if name in("solar","window","lamp") else "clay"
    if key in bpy.data.materials: return bpy.data.materials[key]
    mat=bpy.data.materials.new(key); mat.use_nodes=True; g=Graph(mat.node_tree)
    c=0.42
    s=g.node("ShaderNodeBsdfDiffuse",{0:(c,c,c)})
    if name=="solar": s=g.blend(0.6,g.node("ShaderNodeBsdfTransparent"),s)
    g.output(air.haze(g,s)); mat.cycles.emission_sampling="NONE"
    return mat
