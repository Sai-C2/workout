"""Lay out an orthographic proof in one Blender Workbench pass per move."""
import sys
sys.dont_write_bytecode = True
from pathlib import Path
import gzip
import json
import bpy
from mathutils import Vector, Matrix
from math import radians,cos,sin

sys.path.insert(0,str(Path(__file__).resolve().parent))
from build import unpack,linear
from motion import X,Y,Z
from lettering import sheet

W = 1120
GUTTER = 20
CELL = W/2-42
VIEWS = [('Front',Y,Z,X),('Side',X,Z,-Y),('Back',-Y,Z,-X),('Top',X,Y,Z)]

def render(asset,name,out,angles=False):
    clip = asset['clips'][name]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.film_transparent = True
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'Standard'
    sh = scene.display.shading
    sh.light = 'STUDIO'
    sh.studio_light = 'paint.sl'
    sh.show_specular_highlight = False
    sh.color_type = 'MATERIAL'
    sh.show_object_outline = False
    sh.show_cavity = False
    scene.display.render_aa = '8'
    mats = {}
    for key,h in asset['palette'].items():
        mat = bpy.data.materials.new(key)
        mat.diffuse_color = linear(h)
        mats[key] = mat
    keys = clip['keys']
    samples = [keys[0],keys[1]]
    views = VIEWS
    if angles:
        samples = [round((keys[0]+keys[1])/2),keys[1]]
        views = []
        for degree in (-52,38,126,215):
            x = Matrix.Rotation(radians(degree),3,'Z') @ X
            z = (x.cross(Z)+Z*.37).normalized()
            views.append((str(degree),x,z.cross(x),z))
    # Keep the floor, framing and magnification fixed between the two columns.
    rows = []
    y = 190
    for label,right,up,eye in views:
        view = Matrix((right,up,eye))
        figures = []
        for sample in samples:
            pose = unpack(clip['tracks'],sample)
            points,faces,colors = [],[],[]
            for bone,key in clip['parts'].items():
                mesh = asset['meshes'][key]
                base = len(points)
                points.extend(view@(pose[bone]@(Vector(p)*.01)) for p in mesh['p'])
                faces.extend(tuple(base+i for i in f) for f in mesh['f'])
                for tag in mesh['c']:
                    cold,_,muscle = tag.partition(':')
                    colors.append('hot' if muscle in clip['hot'] else cold)
            figures.append((points,faces,colors))
        pts = [p for points,_,_ in figures for p in points]
        x0,x1 = min(p.x for p in pts),max(p.x for p in pts)
        y0,y1 = min(p.y for p in pts),max(p.y for p in pts)
        scale = min((CELL-30)/(x1-x0),626/(y1-y0))
        h = round(scale*(y1-y0))
        rows.append(dict(title=label,y=y,base=y+90+h,height=h))
        for col,(points,faces,colors) in enumerate(figures):
            center = W*(.25+.5*col)
            mesh = bpy.data.meshes.new(label+str(col))
            mesh.from_pydata([(center+scale*(p.x-(x0+x1)/2),
                               -y-90+scale*(p.y-y1),scale*p.z) for p in points],[],faces)
            mesh.update()
            obj = bpy.data.objects.new(label+str(col),mesh)
            scene.collection.objects.link(obj)
            for mat in mats.values():
                mesh.materials.append(mat)
            for poly,key in zip(mesh.polygons,colors):
                poly.material_index = list(mats).index(key)
                poly.use_smooth = True
        y += h+130
    H = y+15
    cam = bpy.data.cameras.new('Orthographic')
    cam.type = 'ORTHO'
    cam.ortho_scale = max(W,H)
    cam.clip_end = 12000
    scene.camera = bpy.data.objects.new('Proof',cam)
    scene.collection.objects.link(scene.camera)
    scene.camera.location = (W/2,-H/2,6000)
    scene.render.resolution_x = W
    scene.render.resolution_y = H
    scene.render.resolution_percentage = 100
    path = out/(name+('-angles' if angles else ''))
    scene.render.filepath = str(path)+'.png'
    bpy.ops.render.render(write_still=True)
    if not angles:
        sheet(path,name,clip['title'],rows)

args = sys.argv[sys.argv.index('--')+1:]
src = Path(args[0])
asset = json.loads(gzip.decompress(src.read_bytes()))
for name in asset['clips']:
    if len(args)==1 or name in args[1:]:
        render(asset,name,src.parent,'--angles' in args)
