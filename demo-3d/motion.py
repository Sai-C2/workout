"""Anatomical frames in cm. +X forward, +Y left, +Z up. Right arm rows."""
from math import sin, cos, radians, sqrt
from mathutils import Vector, Matrix

def v(x, y, z):
    return Vector((x, y, z))

X, Y, Z = v(1,0,0), v(0,1,0), v(0,0,1)
SIDES = {'R': -1, 'L': 1}
THIGH, SHIN, UPPER, LOWER, BACK = 42, 41, 30, 26, 51
BALL = v(11,0,-5)
# Roles are also geometry selectors. A clip may use multiple copies of a prop.
CLIPS = {
    'pushup': dict(keys=(13,51,55,70), hot=['chest','triceps','delts'], hands=('open','open')),
    'row1': dict(keys=(13,28,40,75), hot=['back','biceps'], hands=('grip','open'), weights=['DB.R']),
    'goblet': dict(keys=(13,46,52,69), hot=['quads','glutes'], hands=('cup','cup'), weights=['DB.R']),
}

def progress(keys, f):
    a,b,c,d = keys
    t = max(0, min(1, (f-a)/(b-a), (d-f)/(d-c)))
    return t*t*(3-2*t)

def frame(o, up=Z, forward=X):
    z = up.normalized()
    y = z.cross(forward).normalized()
    assert y.length > .99
    m = Matrix((y.cross(z), y, z)).transposed().to_4x4()
    m.translation = o
    return m

def tilt(deg):
    return Matrix.Rotation(radians(deg), 3, 'Y')

def yaw(deg):
    return Matrix.Rotation(radians(deg), 3, 'Z')

def hinge(a, b, l, r, pole):
    vec = b-a
    d = vec.length
    assert abs(l-r) < d <= l+r+.0001, (a,b,d,l+r)
    axis = vec.normalized()
    t = (l*l-r*r+d*d)/(2*d)
    return a + t*axis + sqrt(max(0,l*l-t*t))*(pole-axis*pole.dot(axis)).normalized()

def skeleton():
    # parent, length used for Blender bone display, local tail direction
    bones = {'pelvis':(None,10,Z), 'spine':('pelvis',BACK,Z), 'head':('spine',21,Z)}
    for side in SIDES:
        s = '.'+side
        for name, parent, length, axis in [
            ('thigh','pelvis',THIGH,-Z),('shin','thigh',SHIN,-Z),
            ('shoe','shin',12,BALL.normalized()),('toe','shoe',8,X),
            ('upper','spine',UPPER,-Z),('lower','upper',LOWER,-Z),
            ('hand','lower',12,X),('DB',None,12,Z)]:
            bones[name+s] = (parent+s if parent and parent not in ('pelvis','spine') else parent,length,axis)
    return bones

BONES = skeleton()

class Pose(dict):
    def __init__(self, hip, lean, look):
        super().__init__()
        self.hip = hip
        self.up = tilt(lean) @ Z
        self.chest = hip + BACK*self.up
        self['pelvis'] = self['spine'] = frame(hip,self.up,tilt(lean)@X)
        self['head'] = frame(self.chest, tilt(look)@Z,tilt(look)@X)
        for side, s in SIDES.items():
            self['DB.'+side] = frame(v(0,s*43,80), X, Y)

    def leg(self, side, ankle, foot, pole=X, toe=None, knee=None):
        suffix = '.'+side
        hip = self.hip + 9*SIDES[side]*Y
        if knee is None:
            knee = hinge(hip,ankle,THIGH,SHIN,pole)
        self['thigh'+suffix] = frame(hip,hip-knee,pole)
        self['shin'+suffix] = frame(knee,knee-ankle,pole)
        self['shoe'+suffix] = frame(ankle,foot@Z,foot@X)
        rot = foot if toe is None else toe
        self['toe'+suffix] = frame(ankle+foot@BALL,rot@Z,rot@X)

    def arm(self, side, hand, pole, elbow=None):
        suffix = '.'+side
        shoulder = self.chest + 18*SIDES[side]*Y
        wrist = hand.translation
        if elbow is None:
            elbow = hinge(shoulder,wrist,UPPER,LOWER,pole)
        # The front of each segment faces into the elbow crease.
        axis = (wrist-shoulder).normalized()
        bend = (pole - axis*pole.dot(axis)).normalized()
        self['upper'+suffix] = frame(shoulder,shoulder-elbow,-bend)
        self['lower'+suffix] = frame(elbow,elbow-wrist,-bend)
        self['hand'+suffix] = hand

def pushup(t):
    # The entire plank pivots over fixed metatarsals. Derive the lockout
    # angle from wrist reach instead of clamping the wrist during playback.
    foot = tilt(63+17*t)
    ankle = X + 2*Z - foot@BALL
    wrist = v(119,0,3.5)
    def shoulder(a):
        return ankle + (THIGH+SHIN+BACK)*(tilt(a)@Z)
    lo, hi = 64, 89
    for _ in range(22):
        a = (lo+hi)/2
        if (shoulder(a)-wrist+9*Y).length > UPPER+LOWER-.035:
            lo = a
        else:
            hi = a
    lean = a+(88.6-a)*t
    u = tilt(lean)@Z
    p = Pose(ankle+(THIGH+SHIN)*u,lean,lean+2)
    for side,s in SIDES.items():
        an = ankle+9*s*Y
        p.leg(side,an,foot,tilt(lean)@X,Matrix.Identity(3),an+SHIN*u)
        p.arm(side,frame(wrist+27*s*Y,Z,X+.07*s*Y),-X+s*.52*Y)
    return p

def row1(t):
    p = Pose(v(0,0,80.2),61,58)
    p.leg('R',v(-38,-17,7),yaw(-9),X-.13*Y)
    p.leg('L',v(31,10,7),yaw(6),X+.08*Y)
    thigh = p['thigh.L']
    palm = thigh @ v(11.1,0,-27)
    support = thigh.to_3x3() @ tilt(8.45)
    p.arm('L',frame(palm,support@X,support@(-Z)),-X+1.45*Y)
    # Shoulder extension drives the lift. Forearm hangs nearly plumb at
    # the squeeze. The handle rotates with the hand throughout the arc.
    sweep = radians(3+106*t)
    curl = radians(2+7*sin(t*3.141593)+5*t)
    arm = v(-sin(sweep),-.14-.06*t,-cos(sweep)).normalized()
    fore = v(sin(curl),.018,-cos(curl)).normalized()
    elbow = p.chest-18*Y+UPPER*arm
    wrist = elbow+LOWER*fore
    hand = frame(wrist,-fore)
    p.arm('R',hand,arm-fore,elbow)
    p['DB.R'] = frame(wrist+6*fore,hand.to_3x3()@X,hand.to_3x3()@Y)
    return p

def goblet(t):
    # Solve in the plane pointing along each shoe so that the knee
    # tracks the toes even when the hips travel backwards.
    p = Pose(v(-1-23*t,0,89.4-43.4*t),2+25*t,1+11*t)
    for side,s in SIDES.items():
        foot = yaw(18*s)
        ankle = v(0,16*s,7)
        f = foot@X
        hip = p.hip+9*s*Y
        lateral = (foot@Y).dot(hip-ankle)*(foot@Y)
        knee = hinge(hip-lateral,ankle,sqrt(THIGH**2-lateral.length_squared),SHIN,f)
        p.leg(side,ankle,foot,f,knee=knee)
        rot = p['spine'].to_3x3()
        wrist = p.chest+rot@v(19,s*10,-13)
        p.arm(side,frame(wrist,p.up),rot@v(.23,.17*s,-1))
    p['DB.R'] = frame(p.chest+rot@v(18.68,0,-15),p.up)
    return p

SOLVE = dict(pushup=pushup,row1=row1,goblet=goblet)

def neutral():
    p = Pose(v(0,0,89.8),0,0)
    for side,s in SIDES.items():
        p.leg(side,v(0,9*s,7),Matrix.Identity(3))
        p.arm(side,frame(v(2,s*35,89)), -X)
    return p
