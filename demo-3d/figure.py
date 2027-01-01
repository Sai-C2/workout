"""The shared figure. Each loft is specified in its bone's local coordinates."""
from math import pi, sin, cos, radians
from motion import v, X, Y, Z, SIDES, frame, tilt

PALETTE = dict(skin='D9B79A', lip='A87159', hair='302725', eye='241F23',
               navy='2B4162', trim='425D80', shorts='16263F', hem='223553',
               sole='586981', white='F6F8FB', panel='C2CFDA', hot='F2542D',
               iron='2B303B', rim='464F60', steel='A9B6C5')

class Mesh:
    def __init__(self):
        self.points, self.faces, self.colors = [], [], []

    def face(self, indices, color):
        self.faces.append(indices)
        self.colors.append(color)

    def loft(self, rings, color, n=16, transform=None, shape=None):
        """Rings from bottom to top (z, front radius, width[, x, y]).
        Optional callbacks for contours and muscle boundaries share vertices.
        """
        base = len(self.points)
        for j,ring in enumerate(rings):
            h,a,b,x,y = (*ring,0,0)[:5]
            for i in range(n):
                t = 2*pi*i/n
                point = v(x+a*cos(t),y+b*sin(t),h)
                if shape:
                    point = shape(point,i,j,t)
                self.points.append(transform@point if transform else point)
                if j:
                    k = base+n*(j-1)+i
                    l = k+1 if i+1<n else k+1-n
                    self.face((k,l,l+n,k+n),color(i,j-1) if callable(color) else color)
        end = len(self.points)-n
        self.face(tuple(range(base+n-1,base-1,-1)),color(0,0) if callable(color) else color)
        self.face(tuple(range(end,end+n)),color(0,len(rings)-2) if callable(color) else color)

    def oval(self, c, size, color, n=12, axis=Z):
        a,b,h = size
        self.loft([(h*sin(t),a*cos(t),b*cos(t)) for t in (-1.45,-1.04,-.55,0,.55,1.04,1.45)],
                  color,n,frame(v(*c),axis,X if abs(axis.normalized().x)<.95 else Y))

    def tube(self,a,b,r,color='skin',n=8):
        d = b-a
        self.loft([(-r*.8,.5*r,.5*r),(0,r,r),(d.length,r*.9,r*.9),
                   (d.length+r*.76,r*.45,r*.45)],color,n,
                  frame(a,d,X if abs(d.normalized().x)<.95 else Y))

def torso(m):
    rings = [(4,9,13),(5,10,14),(8,10.6,14.85),(15,9.9,14),(22,9.5,13.9),
             (26,9.7,14.6),(31,10.4,15.6),(36,11,16.6),(40,11.3,17.9),
             (44,11.4,18.7),(48,10.6,19.5),(51,9,19.4),(53,7,16),
             (55.5,5.6,9),(56,5.2,6)]
    # Split front and rear arcs into a pair of pecs and tapering lats.
    def shape(p,i,j,t):
        a = min(i,40-i)
        edge = [9,9,9,9,9,9,9,5,5.8,6.5,6.4,4.6,3,3,3][j]
        lat = [19,19,19,19,18.5,17.4,15.4,14,13,12,12,13,15,19,19][j]
        keys = [(0,0),(1,.46),(6,edge),(10,10),(11,lat if lat<15 else 14),
                (17,18.9 if lat>15 else 18.6),(20,20)]
        # At the waist only the dorsal ribs of the pattern remain.
        keys[4]=(11,min(lat,18.25))
        b,c = next((l,r) for l,r in zip(keys,keys[1:]) if l[0]<=a<=r[0])
        u = (b[1]+(c[1]-b[1])*(a-b[0])/(c[0]-b[0]))*pi/20
        return v(rings[j][1]*cos(u),rings[j][2]*sin(u)*(1 if i<=20 else -1),p.z)
    def paint(i,j):
        k = min(i,39-i)
        if 7<=j<=10 and 1<=k<6: return 'navy:chest'
        if 4<=j<=11 and 11<=k<17: return 'navy:back'
        return 'trim' if j in (0,13) else 'navy'
    m.loft(rings,paint,40,shape=shape)
    m.loft([(53,4.8,5),(57,4.6,4.6),(64,4.5,4.6,1)],'skin')

def head(m):
    m.loft([(61,2.2,3,5),(62,5,5.2,3),(64,7.1,6.6,1.4),(67,8.5,7.6,.8),
            (70,9.1,8,.45),(74,9.3,8,.3),(78,8.6,7.7),(82,6,6),(83,2,2)],
           'skin',24,frame(v(0,0,-51)),shape=lambda p,i,j,t:v(p.x,p.y,p.z-min(2.3,max(0,p.z-75)*.39)))
    for s in (-1,1):
        m.oval((0,7.9*s,18.6),(1.65,1.25,2.45),'skin')
        m.oval((8.95,s*3,20.1),(.58,.67,.89),'eye',10)
        m.tube(v(9.34,1.95*s,22),v(8.42,4.31*s,22.1),.32,'hair')
    m.loft([(16.3,.8,1,9),(17,1.25,1.22,9.55),(20.4,.56,.6,9.2)],'skin',10)
    m.tube(v(8.72,-1.68,14.25),v(8.72,1.68,14.25),.25,'lip')
    def hair(p,i,j,t):
        f = cos(t)
        line = 14+10.7*max(0,min(1,(f+.32)/.98))+sin(3*t+.5)*.62
        if j<=2:
            p.z = line+(27-line)*[0,.1,.57][j]
            if f<-.2:
                p.x += [1.5,1.2,.4][j]
        return p
    m.loft([(20,9.6,8.1),(21,10,8.56),(24,10.28,8.86),(27.8,9.6,8.3),
            (30.5,7.6,6.9,.2,.55),(32.35,4.35,4.35,.7,1),(32.9,1.3,1.2,1,1)],
           'hair',24,shape=hair)

def pelvis(m):
    rings = [(-10,3,8,-3),(-8.7,6.8,12.7,-3.4),(-7.4,8.4,14.85,-2.85),
             (-5,10.8,16.73,-1.6),(-1,12,17.95,-.9),(2,12,17.84,-.56),
             (5.4,11.4,16.68,-.24),(6.8,11.15,16.25),(7,11.2,16.28),(8,11.05,15.84)]
    def color(i,j):
        return 'shorts:glutes' if 1<=j<7 and 10<=min(i,39-i)<19 else 'shorts'
    def contour(p,i,j,t):
        a = min(i,40-i)
        left = [14,13.4,11,10,10,10.4,11.4,14,14,14][j]
        right = [16,16,18,19.2,19.3,19.2,18.5,16.7,16.7,16.7][j]
        u = left*a/10 if a<=10 else (left+(right-left)*(a-10)/9 if a<=19 else 20)
        u *= pi/20
        _,rx,ry,dx,*_ = (*rings[j],0)
        return v(dx+rx*cos(u),ry*sin(u)*(1 if i<=20 else -1),p.z)
    m.loft(rings,color,40,shape=contour)

def arc(rings,n,widths,back=False):
    # Move existing edges to follow the muscle outline, avoiding a stepped
    # boundary or a second surface competing in the depth buffer.
    def shape(p,i,j,t):
        k = min(i,n-i)
        half = n//2
        a = half-k if back and k>half/2 else k
        edge = widths[j]
        mid = half/2
        u = (a*edge/4 if a<=4 else edge+(a-4)*(mid-edge)/(mid-4)) if a<=mid else a
        u = (half-u if back and k>mid else u)*2*pi/n
        return v(rings[j][1]*cos(u),rings[j][2]*sin(u)*(1 if i<=half else -1),p.z)
    return shape

def thigh(m):
    rings = [(-46.6,1.5,1.8),(-45,4.1,4.2),(-42,5.3,5.24),(-39,5.5,5.5),
            (-37.5,5.9,5.9),(-35,6.35,6.2),(-31,6.85,6.58),(-25,7.7,7.3),
            (-20,8.15,7.55),(-14,8.5,8),(-8,8.7,8.1)]
    m.loft(rings,lambda i,j:'skin:quads' if j>=4 and min(i,23-i)<4 else 'skin',24,
           shape=arc(rings,24,[3,3,2,1.4,1.2,3.5,4.5,4.92,4.56,3,2]))
    m.loft([(-21,8.56,8),(-19.9,8.77,8.22),(-12,9.25,8.5),(-5,10.35,8.7,-.5),
            (1,10.2,8.15,-.5),(4,9,7.25,-.5),(7,6.5,6),(8,3,3)],
           lambda i,j:'hem' if j==0 else 'shorts',20)

def shin(m):
    m.loft([(-43,2.5,2.5),(-40,3.6,3.5),(-36,3.45,3.3),(-30,3.5,3.31),(-24,4.25,3.82,-.6),
            (-18,5.64,4.98,-1.3),(-13,6.05,5.3,-1.5),(-8,5.85,5.1,-1),(-4,5,4.68,-.5),
            (0,5,4.99),(3,3.2,3.3)],lambda i,j:'white' if j<=2 else 'skin')

def shoe(m):
    # Cross-sections along the instep. The forefoot has its own hinge.
    along = frame(v(0,0,0),X,Z)
    m.loft([(-7,2.6,2,-1.1),(-5,5,4,-1.2),(0,5.4,4.65,-1.2),
            (5,4.8,4.85,-1.75),(9,3.45,5,-2.9),(11,3.1,5,-3.45)],
           lambda i,j:'panel' if j in (0,2) else 'white',16,along)
    def sole(p,i,j,t):
        p.z = max(-7,p.z)
        return p
    m.loft([(-6,7.2,4.58,0),(-5.65,7.55,4.73,0),(-4.8,7.15,4.67,0)],'sole',shape=sole)
    m.loft([(-7,8.25,4.52,1.65),(-6.65,8.75,4.83,1.65),(-5.4,8.75,4.95,1.65),
            (-5.17,8.42,4.91,1.65)],'sole',20)
    for x in (4.7,6.3,7.9):
        z=2.6-(x-4.7)*.59
        m.tube(v(x,-2.25,z),v(x,2.25,z),.36,'sole')

def toe(m):
    m.loft([(-2,5.3,4.86,2.8),(-1.6,5.7,5.15,2.8),(-.42,5.7,5.15,2.8),
            (-.1,5.48,5.06,2.8),(.6,5.46,5.03,2.8),(2.65,4.88,4.75,2.45),
            (4,3.9,4.54,1.46),(4.8,2.35,3,.8)],lambda i,j:'sole' if j<3 else 'white',20)

def upper(m,s):
    def skin(i,j):
        k = min(i,23-i)
        if 3<=j<=8:
            width = 4
            if k<width: return 'skin:biceps'
            if k>=12-width: return 'skin:triceps'
        return 'skin'
    rings = [(-34,1.4,1.4),(-32.5,3.35,3.4),(-30,4.24,4),(-27,4.08,3.88),
            (-25,4.1,3.93),(-22,4.65,4.38),(-18,5.35,4.8),(-14,5.6,4.96),(-11,5.49,5),
            (-8,5.2,5),(-3,5,4.8)]
    m.loft(rings,skin,24,shape=arc(rings,24,[3,3,2,1.2,2.7,3.8,4.2,4.05,3.6,2,2],True))
    def sleeve(i,j):
        if j==0: return 'trim'
        k = i if s==1 else 19-i
        return 'navy:delts' if j>1 and 1<=k<9 else 'navy'
    m.loft([(-11.5,6.32,5.97),(-10.5,6.45,6.14),(-8,6.9,6.65),(-4,7.51,7.15),
            (0,7.46,7),(3,6.96,6.54),(5.45,5,4.93),(6.67,2.4,2.4)],sleeve,20)

def lower(m):
    m.loft([(-28,1.9,2.3),(-26,2.65,2.79),(-22,2.85,2.91),(-16,3.49,3.48),
            (-10,4.45,4.16),(-6,4.72,4.35),(-3,4.48,4.2),(0,3.94,3.9),(3,2.48,2.51)],'skin')

def hand(m,s,mode):
    if mode=='open':
        m.loft([(-2.4,1,2,-.45),(-1.5,2.28,3.64,-1.25),(2,2.36,4.33,-1.45),
                (6.5,1.86,4.45,-1.65),(8.7,1.47,3.91,-1.87)],'skin',12,frame(v(0,0,0),X,Z))
        for i,length in enumerate((14.6,16.5,16.1,14)):
            y = s*(i-1.5)*2.04
            m.tube(v(7,y,-2.35),v(length,y*1.23,-2.55),1.05)
        m.tube(v(1,-s*2,-1.7),v(8,-s*6.55,-2.32),1.28)
        for pt in m.points:
            pt.z = max(-3.5,pt.z)
    elif mode=='grip':
        # Wrap around the 3 cm handle, leaving the shaft clear.
        m.loft([(-8,3.9,1.45,0,2.88*s),(-6,4.64,1.64,0,3.26*s),
                (-3.8,4.59,2.04,0,2.91*s),(-1.7,3.88,2.62,0,.7*s),(1,2.58,2.53)],'skin')
        for x in (-3.2,-1.08,1.08,3.2):
            def curve(p,i,j,t):
                a = p.z
                return v(x+p.x,(2.83+p.y)*cos(a),-6+(2.83+p.y)*sin(a))
            m.loft([(radians(a if s==1 else -180-a),r,r) for a,r in
                    [(-12,1.05),(-40,1.14),(-70,1.16),(-100,1.16),(-130,1.14),
                     (-160,1.1),(-190,1),(-205,.63)]][::s*-1],'skin',8,shape=curve)
        m.tube(v(3.3,0,-2.3),v(1,-s*3.97,-5.52),1.36)
    else:
        # Cup the upper bell from below, fingers splayed around the rim.
        m.loft([(-2.1,2,2),(0,3.21,2.45),(2,4.3,3.25,0,-s*1.37),
                (3.9,4.22,3.46,0,-s*2.04),(4.4,3.8,3.05,0,-s*2.5)],'skin')
        for i in range(4):
            x = (i-1.5)*2.18
            y = -s*(1.48+.38*abs(x+.36))
            m.tube(v(x,-s*1.1,3.7),v(x,y,9.9-.12*x*x),1.14)
        m.tube(v(3.6,0,1.8),v(5.85,-s*4.28,6.65),1.39)

def dumbbell(m):
    m.loft([(-7,1.5,1.5),(7,1.5,1.5)],'steel',12)
    for s in (-1,1):
        rot = tilt(90-90*s).to_4x4()
        m.loft([(5.7,2.25,2.25),(6.4,2.25,2.25),(6.5,6.28,6.28),(7.35,7.25,7.25),
                (12.56,7.25,7.25),(13.5,6.25,6.25),(13.58,4.4,4.4),(13.61,3.85,3.85)],
               lambda i,j:'rim' if j in (0,2,4,6) else 'iron',8,rot)
        m.loft([(13.55,1.92,1.92),(13.76,1.79,1.79)],'steel',12,rot)

def model():
    shapes = {}
    for bone,fn in [('spine',torso),('pelvis',pelvis),('head',head),('thigh',thigh),
                    ('shin',shin),('shoe',shoe),('toe',toe),('lower',lower),('DB',dumbbell)]:
        shapes[bone] = Mesh()
        fn(shapes[bone])
    for side,s in SIDES.items():
        shapes['upper.'+side] = Mesh()
        upper(shapes['upper.'+side],s)
        for mode in ('open','grip','cup'):
            key = mode+'.'+side
            shapes[key] = Mesh()
            hand(shapes[key],s,mode)
    return shapes

def parts(clip):
    names = {'spine':'spine','pelvis':'pelvis','head':'head'}
    for side,mode in zip(SIDES,clip['hands']):
        suffix = '.'+side
        for bone in ('thigh','shin','shoe','toe','lower'):
            names[bone+suffix] = bone
        names['upper'+suffix] = 'upper'+suffix
        names['hand'+suffix] = mode+suffix
    for name in clip.get('weights',[]):
        names[name] = 'DB'
    return names
