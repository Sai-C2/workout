"""Blender entry point. Build, bake, round-trip and test the same rig used for previews."""
import sys
sys.dont_write_bytecode = True
import argparse
import gzip
import json
from pathlib import Path
import bpy
from mathutils import Matrix, Quaternion, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from motion import CLIPS, SOLVE, BONES, neutral, progress
from figure import PALETTE, model, parts
from checks import check

def linear(h):
    return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)

def rigged_scene(rest, shapes, names, hot):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = .01
    scene.render.fps = FPS
    arm = bpy.data.armatures.new('Coach')
    rig = bpy.data.objects.new('Coach',arm)
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for name,(parent,length,axis) in BONES.items():
        bone = arm.edit_bones.new(name)
        bone.head = rest[name].translation
        bone.tail = rest[name] @ (axis*length)
        if parent:
            bone.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.display_type = 'STICK'
    palette = {}
    for key,h in PALETTE.items():
        mat = bpy.data.materials.new(key)
        mat.diffuse_color = linear(h)
        mat.roughness = 1
        palette[key] = mat
    # A single mesh, with rigid weights and rounded joint ends. Keep each
    # part's vertex indices for independent checks against evaluated skin.
    pts,faces,colors,ranges = [],[],[],{}
    for name,key in names.items():
        shape = shapes[key]
        offset = len(pts)
        pts.extend(rest[name]@x for x in shape.points)
        ranges[name] = range(offset,len(pts))
        faces.extend(tuple(i+offset for i in face) for face in shape.faces)
        colors.extend(shape.colors)
    mesh = bpy.data.meshes.new('Uniform')
    mesh.from_pydata(pts,[],faces)
    assert not mesh.validate()
    obj = bpy.data.objects.new('Athlete',mesh)
    scene.collection.objects.link(obj)
    for mat in palette.values():
        mesh.materials.append(mat)
    for poly,tag in zip(mesh.polygons,colors):
        color,_,muscle = tag.partition(':')
        poly.material_index = list(palette).index('hot' if muscle in hot else color)
        poly.use_smooth = True
    for name,indices in ranges.items():
        obj.vertex_groups.new(name=name).add(list(indices),1,'REPLACE')
    obj.modifiers.new('Coach','ARMATURE').object = rig
    obj.parent = rig
    return scene,rig,obj,ranges

def bake(name, poses, rest, shapes, names, clip, save):
    scene,rig,obj,ranges = rigged_scene(rest,shapes,names,clip['hot'])
    scene.frame_start = 0
    scene.frame_end = len(poses)-1
    bind = {n:b.matrix_local.copy() for n,b in rig.data.bones.items()}
    # Local geometry axes are anatomical. Blender bones point along Y.
    offset = {n:rest[n].inverted()@bind[n] for n in BONES}
    for i,pose in enumerate(poses):
        world = {n:pose[n]@offset[n] for n in BONES}
        for n,(parent,_,_) in BONES.items():
            pb = rig.pose.bones[n]
            local = bind[n].inverted()
            if parent:
                local = local@bind[parent]@world[parent].inverted()
            prev = pb.rotation_quaternion.copy()
            pb.matrix_basis = local@world[n]
            if prev.dot(pb.rotation_quaternion)<0:
                pb.rotation_quaternion.negate()
            for path in ('rotation_quaternion','location'):
                pb.keyframe_insert(data_path=path,frame=i,group=n)
    action = rig.animation_data.action
    action.name = name
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for curve in bag.fcurves:
                    for point in curve.keyframe_points:
                        point.interpolation = 'LINEAR'
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            view = area.spaces.active
            view.region_3d.view_location = poses[0].hip
            view.region_3d.view_distance = 245
            view.overlay.show_overlays = False
            view.shading.color_type = 'MATERIAL'
    frames = []
    for i,pose in enumerate(poses):
        scene.frame_set(i)
        frame = {}
        for n in names:
            actual = rig.pose.bones[n].matrix@offset[n].inverted()
            assert max(abs(a-b) for r,t in zip(actual,pose[n]) for a,b in zip(r,t))<.002,(name,i,n)
            frame[n] = actual
        if i in (0,*clip['keys']):
            skin = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
            for n,key in names.items():
                error = max((skin.vertices[k].co-frame[n]@p).length
                            for k,p in zip(ranges[n],shapes[key].points))
                assert error<.002,(name,i,n,error)
        frames.append(frame)
    if save:
        scene.frame_set(0)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(save/(name+'.blend')),compress=True)
    return frames

def pack(frames, names):
    # World tracks preserve locked contacts without solving IK on the phone.
    # [cm * 100, quaternion wxyz * 32767]. Constant tracks cost one sample.
    tracks = {}
    for n in names:
        rows = []
        prev = None
        for frame in frames:
            m = frame[n]
            q = m.to_quaternion()
            if prev is not None and prev.dot(q)<0:
                q.negate()
            prev = q
            rows.append([round(x*100) for x in m.translation]+[round(x*32767) for x in q])
        tracks[n] = rows[:1] if all(r==rows[0] for r in rows) else rows
    return tracks

def unpack(tracks,i):
    result = {}
    for n,rows in tracks.items():
        r = rows[i%len(rows)]
        m = Quaternion(r[3:]).normalized().to_matrix().to_4x4()
        m.translation = Vector(r[:3])*.01
        result[n] = m
    return result

def anchors(name):
    # All offsets are in rotating local space, including the sole and iron.
    return dict(pushup=dict(hip=['pelvis',0,-15,0],elbow=['lower.R',0,-3,0],head=['head',0,-7,20]),
                row1=dict(farhand=['hand.L',5,0,0],elbow=['lower.R',0,0,0],upback=['spine',-10,0,40]),
                goblet=dict(chest=['spine',9,-8,44],weight=['DB.R',7,0,10],heel=['shoe.R',-5,0,-6]))[name]

def build(args):
    shapes,rest = model(),neutral()
    asset = dict(version=1,fps=FPS,palette=PALETTE,clips={},meshes={})
    errors = []
    for name,clip in CLIPS.items():
        if args.only and name!=args.only:
            continue
        src = DATA['fig']['clips'][name]
        names = parts(clip)
        a = anchors(name)
        tips = DATA['tips'][name]['t']
        assert list(a)==[key for text,key in tips] and all(x[0] in names for x in a.values())
        n = src['n']
        changed = {i for i in range(1,n) if any(isinstance(channel,list) and
                   channel[i]!=channel[i-1] for channel in src['c'])}
        a0,b0,c0,d0 = clip['keys']
        assert changed==set(range(a0+1,b0+1))|set(range(c0+1,d0+1)),name
        poses = [SOLVE[name](progress(clip['keys'],i)) for i in range(n)]
        frames = bake(name, poses, rest, shapes, names, clip, args.blends)
        tracks = pack(frames,names)
        asset['clips'][name] = dict(n=n,cap=src['cap'],thumbnail=src['i'],tips=tips,anchors=a,
            title=DATA['ex'][name]['name'],keys=clip['keys'],hot=clip['hot'],parts=names,tracks=tracks)
        for key in set(names.values()):
            mesh = shapes[key]
            asset['meshes'][key] = dict(p=[[round(x*100) for x in pt] for pt in mesh.points],
                                         f=mesh.faces,c=mesh.colors)
        print(name,n,'frames,',len(names),'parts',flush=True)
        decoded = [unpack(tracks,i) for i in range(n)]
        errors.extend(check(name,decoded,names,shapes))
        mid = [{b:f[b].lerp(g[b],.5) for b in names} for f,g in zip(decoded,decoded[1:])]
        errors.extend(check(name,mid,names,shapes,midpoints=True))
    if errors:
        raise RuntimeError('\n'+'\n'.join(errors))
    payload = json.dumps(asset,sort_keys=True,separators=(',',':')).encode()
    args.out.write_bytes(gzip.compress(payload,compresslevel=9,mtime=0))
    print('Wrote',args.out,args.out.stat().st_size,'bytes')

if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--blends',type=Path)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--only',choices=CLIPS)
    html = (HERE.parent/'index.html').read_text('utf-8')
    DATA = json.loads(html.split('id="plan-data">')[1].split('</script>')[0])
    FPS = int(html.split('FPS=')[1].split(';')[0])
    build(parser.parse_args(sys.argv[sys.argv.index('--')+1:]))
