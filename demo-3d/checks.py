"""Check the exported samples, in cm. Mesh intersections use Blender's BVH."""
from itertools import combinations
from math import degrees
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from motion import X,Y,Z, SIDES, BONES, THIGH, SHIN, UPPER, LOWER

def check(name,frames,names,shapes,midpoints=False):
    failures,metrics = {},{}
    # Straight interpolation follows chords between samples of a circular
    # joint path. Budget 1.5 mm for this only between the authored frames.
    length_tol = .15 if midpoints else .02
    joint_tol = .15 if midpoints else .025
    def limit(label,val,lo,hi):
        mn,mx = metrics.get(label,(val,val))
        metrics[label] = min(mn,val),max(mx,val)
        if not lo<=val<=hi:
            failures.setdefault(label,[]).append((i,round(val,3)))
    def basis(b,axis=Z):
        return pose[b].to_3x3()@axis
    def pos(b):
        return pose[b].translation
    def angle(a,b):
        return degrees(a.angle(b))
    def locked(b):
        points = (Vector(),10*X,10*Y,10*Z)
        limit('drift '+b,max((pose[b]@p-frames[0][b]@p).length for p in points),0,.02)

    # Adjacent parts deliberately share a ball of tissue. Check all other
    # pairs, with explicit contact tests for support and gripping surfaces.
    pairs = []
    for a,b in combinations(names,2):
        if BONES[a][0]==b or BONES[b][0]==a:
            continue
        if a=='spine' and b.startswith('thigh.'):
            continue  # waistband
        pairs.append((a,b))
    points = {k:[Vector([round(x,2) for x in p]) for p in m.points] for k,m in shapes.items()}
    for i,pose in enumerate(frames):
        if i and all(pose[n]==frames[i-1][n] for n in names):
            continue
        verts = {n:[pose[n]@p for p in points[key]] for n,key in names.items()}
        trees = {n:BVHTree.FromPolygons(verts[n],shapes[key].faces) for n,key in names.items()}
        for a,b in pairs:
            hits = trees[a].overlap(trees[b])
            if not hits:
                continue
            limit('intersection '+a+' '+b,len(hits),0,0)
        for n,pts in verts.items():
            limit('floor '+n,min(p.z for p in pts),-.025,300)
        for side,s in SIDES.items():
            thigh,shin,shoe,toe,upper,lower,hand = [x+'.'+side for x in
                ('thigh','shin','shoe','toe','upper','lower','hand')]
            for parent,child,length in [(thigh,shin,THIGH),(shin,shoe,SHIN),
                                        (upper,lower,UPPER),(lower,hand,LOWER)]:
                limit('length '+parent,(pos(parent)-pos(child)).length-length,-length_tol,length_tol)
                limit('joint '+parent,(pos(parent)-basis(parent)*length-pos(child)).length,0,joint_tol)
            limit('elbow',angle(basis(upper),basis(lower)),0,150)
            limit('knee',angle(basis(thigh),basis(shin)),0,150)
            limit('hip',angle(basis(thigh),basis('spine')),0,130)
            limit('ankle',angle(basis(shin),basis(shoe)),0,47)
            limit('shoulder',angle(basis(upper),basis('spine')),0,115)
            limit('shoulder extension',basis(upper).dot(basis('spine',X)),-1,.86)
            if i:
                for bone in (upper,lower,thigh,shin,hand,'head'):
                    q = pose[bone].to_quaternion()
                    turn = degrees(q.rotation_difference(frames[i-1][bone].to_quaternion()).angle)
                    limit('rotation step '+bone,min(turn,360-turn),0,27)
            limit('neck',angle(basis('head'),basis('spine')),0,35)
            locked(toe)
            limit('toe contact',abs(min(p.z for p in verts[toe])),0,.025)
            if name!='pushup':
                locked(shoe)
                limit('heel contact',abs(min(p.z for p in verts[shoe])),0,.025)
            if name=='pushup':
                locked(hand)
                limit('palm contact',abs(min(p.z for p in verts[hand])),0,.025)
                limit('wrist',angle(-basis(lower),basis(hand,X)),0,99)
                limit('plank',angle(basis(thigh),basis('spine')),0,.1)
                limit('gaze',angle(basis('head',X),-Z),0,21)
                limit('elbow back',(pos(upper)-pos(lower)).x,0,31)
            if name=='goblet':
                limit('tracking',abs((pos(shin)-pos(shoe)).dot(basis(shoe,Y))),0,.025)
        if name=='row1':
            locked('hand.L')
            limit('grip', (pos('hand.R')-6*basis('hand.R')-pos('DB.R')).length,0,.02)
            limit('hand to bar',min(trees['DB.R'].find_nearest(p)[3] for p in verts['hand.R']),0,.15)
            palm = pose['hand.L']@Vector((5,0,-3.5))
            limit('brace',trees['thigh.L'].find_nearest(palm)[3],0,.24)
            limit('support wrist',angle(-basis('lower.L'),basis('hand.L',X)),0,80)
            limit('flat back',angle(basis('spine'),Z),60,62)
        if name=='goblet':
            for b in ('hand.L','hand.R','spine'):
                limit('bell contact '+b,min(trees[b].find_nearest(p)[3] for p in verts['DB.R']),0,.13)
    if midpoints:
        name += ' midpoint'
    for prefix in ('length ','joint ','drift '):
        worst = max(abs(x) for k,vals in metrics.items() if k.startswith(prefix) for x in vals)
        print(' ',name,prefix.strip(),'max mm',round(worst*10,3))
    for key in [] if midpoints else ['elbow','knee','ankle','hip','brace','bell contact spine']:
        if key in metrics:
            print(' ',key,*(round(x,2) for x in metrics[key]))
    return [f'{name} {label} ({len(hits)} samples): {hits[0]} ... {hits[-1]}'
            for label,hits in failures.items()]
