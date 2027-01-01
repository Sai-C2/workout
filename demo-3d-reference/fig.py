"""Articulated mannequin -> SVG. World units ~cm, y up, floor y=0, side views face right."""
from math import cos, sin, radians, degrees, atan2, hypot, sqrt

TH, SH, UA, FA, TO = 42, 40, 29, 28, 48
C = dict(skin="#D9B79A", skin2="#B8937A", shirt="#2B4162", shirt2="#1D2E48", short="#16263F", short2="#0F1B2E",
         hair="#2A2320", shoe="#F4F6F8", shoe2="#C9D1DA", sole="#5B6B7F", hot="#F2542D", hot2="#C23C1A",
         iron="#2B2F36", iron2="#474D57", steel="#A9B2BD", floor="#B9C4CE", arrow="#0B8A83")

def P(a, l): return (l*cos(radians(a)), l*sin(radians(a)))
def add(p, q): return (p[0]+q[0], p[1]+q[1])
def ang(p, q): return degrees(atan2(q[1]-p[1], q[0]-p[0]))
def lerp(p, q, t): return (p[0]+(q[0]-p[0])*t, p[1]+(q[1]-p[1])*t)
def ik(a, b, l1, l2, s):
    dx, dy = b[0]-a[0], b[1]-a[1]; d = hypot(dx, dy) or 1e-6
    if d >= l1+l2: return lerp(a, b, l1/(l1+l2))
    d2 = max(d, abs(l1-l2)+.5)
    u = (l1*l1-l2*l2+d2*d2)/(2*d2); h = sqrt(max(0, l1*l1-u*u)); ex, ey = dx/d, dy/d
    return (a[0]+ex*u-ey*h*s, a[1]+ey*u+ex*h*s)

class Fig:
    def __init__(s, bg="#EEF2F5"): s.o, s.bg, s.box = [], bg, []
    def pt(s, p, r=0): s.box += [(p[0]-r, p[1]-r), (p[0]+r, p[1]+r)]
    def raw(s, x): s.o.append(x)
    def cap(s, a, b, r1, r2, f, halo=False):
        """tapered capsule"""
        s.pt(a, r1); s.pt(b, r2)
        d = hypot(b[0]-a[0], b[1]-a[1])
        if d < abs(r1-r2)+.01: return s.circ(a if r1 > r2 else b, max(r1, r2), f, halo)
        t = atan2(b[1]-a[1], b[0]-a[0]); from math import acos
        k = acos((r1-r2)/d); q = []
        for c, r, sg in ((a, r1, 1), (b, r2, 1), (b, r2, -1), (a, r1, -1)):
            q.append((c[0]+r*cos(t+sg*k), c[1]+r*sin(t+sg*k)))
        big = 1 if k < 1.5708 else 0
        path = (f"M{q[0][0]:.2f},{-q[0][1]:.2f}L{q[1][0]:.2f},{-q[1][1]:.2f}A{r2},{r2} 0 {0 if big else 1} 1 {q[2][0]:.2f},{-q[2][1]:.2f}"
                f"L{q[3][0]:.2f},{-q[3][1]:.2f}A{r1},{r1} 0 {big} 1 {q[0][0]:.2f},{-q[0][1]:.2f}Z")
        h = f' stroke="{s.bg}" stroke-width="2.4" paint-order="stroke"' if halo else ""
        s.raw(f'<path d="{path}" fill="{f}"{h}/>')
    def circ(s, c, r, f, halo=False, extra=""):
        s.pt(c, r); h = f' stroke="{s.bg}" stroke-width="2.4"' if halo else ""
        s.raw(f'<circle cx="{c[0]:.2f}" cy="{-c[1]:.2f}" r="{r}" fill="{f}"{h} {extra}/>')
    def ell(s, c, rx, ry, a, f):
        s.raw(f'<ellipse cx="{c[0]:.2f}" cy="{-c[1]:.2f}" rx="{rx:.2f}" ry="{ry:.2f}" transform="rotate({-a:.1f} {c[0]:.2f} {-c[1]:.2f})" fill="{f}"/>')
    def mus(s, a, b, t, off, rx, ry, f):
        """muscle patch at fraction t along a->b, offset to the +90deg side"""
        g = ang(a, b); s.ell(add(lerp(a, b, t), P(g+90, off)), rx, ry, g, f)
    def loc(s, c, a, body, sx=1):
        s.raw(f'<g transform="translate({c[0]:.2f} {-c[1]:.2f}) rotate({-a:.1f}) scale({sx} 1)">{body}</g>')
    # --- parts
    def foot(s, k, a, far=False):
        u, so = (C["shoe2"], C["sole"]) if far else (C["shoe"], C["sole"])
        s.loc(k, a, f'<path d="M-6,-1C-6,-4 4,-5 5,-2C8,1 16,1 17,5L17,6L-7,6Z" fill="{u}" stroke="{C["sole"]}" stroke-width=".7"/>'
                    f'<rect x="-7" y="5" width="24.4" height="2.3" rx="1.1" fill="{so}"/>')
        s.pt(add(k, P(a, 17)), 3); s.pt(add(k, P(a-90, 7)), 0)
    def head(s, c, a):
        """a = neck/up direction; face is a-90"""
        s.pt(c, 12)
        s.loc(c, a-90, f'<path d="M-3,8 L-4,18 L6,18 L5,8Z" fill="{C["skin2"]}"/>'
              f'<path d="M-9,-2C-9,-15 10,-15 9.6,-2C9.6,-.5 11.8,2 11.4,3C11,4 9.8,3.6 9.6,5C9.4,8 8.6,11 4.5,11C-2,11 -9,8 -9,-2Z" fill="{C["skin"]}"/>'
              f'<path d="M-9.6,3C-12,-14 2,-17 9.4,-9.5C10,-7 7,-6 3,-6.4C1,-6 1.5,-2 -.5,-1.5C-3,-3 -4.2,.5 -2.6,2.8C-3,6 -6,8.5 -7.6,8Z" fill="{C["hair"]}"/>'
              f'<circle cx="6.3" cy="-1" r=".95" fill="{C["hair"]}"/>')
    def headf(s, c, a, top=False):
        s.pt(c, 12)
        face = "" if top else f'<circle cx="-3.4" cy="0" r=".95" fill="{C["hair"]}"/><circle cx="3.4" cy="0" r=".95" fill="{C["hair"]}"/><path d="M-2.4,5.4Q0,7 2.4,5.4" stroke="{C["skin2"]}" stroke-width="1.1" fill="none" stroke-linecap="round"/>'
        hair = "M-9.6,-1C-11,-16 11,-16 9.6,-1C8,-7 4,-8 -2,-7.6C-6,-7.4 -8,-5 -9.6,-1Z" if not top else "M-9.6,1C-11,-16 11,-16 9.6,1C7,5 -7,5 -9.6,1Z"
        s.loc(c, a-90, f'<path d="M-9,-2C-9,-15 9,-15 9,-2C9,5 5,11 0,11C-5,11 -9,5 -9,-2Z" fill="{C["skin"]}" stroke="{s.bg}" stroke-width="{1.6 if top else 0}"/><path d="{hair}" fill="{C["hair"]}"/>{face}')
    def db(s, c, a=0, end=False):
        if end:
            s.circ(c, 8.6, C["iron"], True); s.circ(c, 6.1, C["iron2"]); s.circ(c, 2.2, C["steel"]); return
        s.pt(add(c, P(a, 15)), 7); s.pt(add(c, P(a+180, 15)), 7)
        g = f'<rect x="-15.5" y="-1.6" width="31" height="3.2" rx="1.2" fill="{C["steel"]}"/>'
        for x, h, col in ((-9.8, 17.2, "iron"), (-13, 13.4, "iron2"), (6.6, 17.2, "iron"), (9.8, 13.4, "iron2")):
            g += f'<rect x="{x}" y="{-h/2}" width="3.2" height="{h}" rx="1.2" fill="{C[col]}" stroke="{s.bg}" stroke-width=".5"/>'
        s.loc(c, a, g)
    def leg(s, hip, ank, fa, far, hot, bend=1, knee=None, front=False, side=1):
        k = knee or ik(hip, ank, TH, SH, bend)
        sk, st, ht = (C["skin2"], C["short2"], C["hot2"]) if far else (C["skin"], C["short"], C["hot"])
        if front: s.footf(ank, far)
        else: s.foot(ank, fa, far)
        s.cap(k, ank, 6, 3.6, sk, True)
        s.mus(k, ank, .3, 0 if front else -1.9, 11, 4.7 if not front else 5.4, sk)
        if "calves" in hot: s.mus(k, ank, .32, 0 if front else -2.6, 10.5, 3.6, ht)
        s.cap(hip, k, 9.6, 6.2, sk, True); s.cap(k, lerp(k, ank, .1), 6.2, 5.9, sk)
        s.cap(hip, lerp(hip, k, .56), 10, 8.4, st)
        if "quads" in hot: s.mus(hip, k, .56, 0 if front else 3.1, 15.5, 4.2 if not front else 5, ht)
        if "inner" in hot: s.mus(hip, k, .45, -3.4*side, 13, 3, ht)
        if "hams" in hot: s.mus(hip, k, .58, -3.4, 14.5, 3.5, ht)
        s.pt(k, 7); return k
    def footf(s, k, far):
        s.loc(k, 0, f'<path d="M-4.4,-3C-3,-5 3,-5 4.4,-3C6.4,1 7,4 6.6,7L-6.6,7C-7,4 -6.4,1 -4.4,-3Z" fill="{C["shoe"]}" stroke="{C["sole"]}" stroke-width=".7"/><rect x="-7" y="5.4" width="14" height="2" rx="1" fill="{C["sole"]}"/>')
        s.pt(k, 7)
    def arm(s, sh, hand, far, hot, bend=-1, elbow=None, front=False, side=1):
        e = elbow or ik(sh, hand, UA, FA, bend)
        sk, st, ht = (C["skin2"], C["shirt2"], C["hot2"]) if far else (C["skin"], C["shirt"], C["hot"])
        s.cap(sh, e, 6.2, 4.5, sk, True); s.cap(e, hand, 4.6, 3.1, sk, True); s.cap(lerp(sh, e, .7), e, 4.7, 4.5, sk)
        s.cap(sh, lerp(sh, e, .42), 6.7, 5.7, st)
        o = 0 if front else 1.7
        if "biceps" in hot: s.mus(sh, e, .62, o, 9.5, 3 if not front else 3.6, ht)
        if "triceps" in hot: s.mus(sh, e, .55, -o*1.1, 11, 3, ht)
        if "delts" in hot: s.mus(sh, e, .1, 0, 7.4, 5.6, ht)
        if "forearms" in hot: s.mus(e, hand, .32, 0, 8, 3, ht)
        return e
    def fist(s, h, far=False): s.circ(h, 4.3, C["skin2"] if far else C["skin"], False, f'stroke="{C["skin2"]}" stroke-width=".6"')

    def side(s, hip, torso, near=None, far=None, ln=(0, 7), lf=None, fn=0, ff=None, head=None, hot=(), dbs=None, tl=TO,
             en=None, ef=None, shoulder=None, bn=-1, bf=-1, front_leg=None, on_top=None):
        sho = shoulder or add(hip, P(torso, tl)); tor = ang(hip, sho)
        hd = tor if head is None else head
        lf = lf or (ln[0]+2.5, ln[1]); ff = fn if ff is None else ff
        dbs = dbs or []
        def D(which):
            for w, c, a, end in dbs:
                if w == which: s.db(c, a, end)
        fs = add(sho, P(tor, -1));
        if far: s.arm(fs, far, True, hot, bf, ef); D("far"); s.fist(far, True)
        s.leg(add(hip, (1, 0)), lf, ff, True, hot)
        s.head(add(sho, P(hd, 22.5)), hd)
        w = add(hip, P(tor, tl*.36)); ch = add(hip, P(tor, tl*.76))
        s.cap(hip, w, 10.6, 9.2, C["short"], True); s.cap(w, ch, 9.2, 11.6, C["shirt"], True); s.cap(ch, add(hip, P(tor, tl*.95)), 11.6, 7.6, C["shirt"])
        s.cap(hip, w, 10, 9.2, C["shirt"])
        s.cap(hip, lerp(hip, w, .15), 10.6, 10, C["short"])
        if "chest" in hot: s.ell(add(ch, P(tor-90, 6.4)), 9.5, 4.4, tor-8, C["hot"])
        if "back" in hot: s.ell(add(add(hip, P(tor, tl*.66)), P(tor+90, 6.2)), 14, 4.2, tor-5, C["hot"])
        if "abs" in hot: s.ell(add(add(hip, P(tor, tl*.36)), P(tor-90, 5)), 12, 3.4, tor+3, C["hot"])
        if "lowback" in hot: s.ell(add(add(hip, P(tor, tl*.3)), P(tor+90, 5.2)), 11, 3.4, tor+2, C["hot"])
        s.leg(hip, ln, fn, False, hot)
        if "glutes" in hot: s.ell(add(add(hip, P(tor, -1)), P(tor+90, 4.6)), 8.6, 5.2, tor+10, C["hot"])
        D("mid")
        if near: s.arm(sho, near, False, hot, bn, en); D("near"); s.fist(near)
        D("top")
        return sho

    def front(s, hip, torso=90, hr=None, hl=None, ar=(11, 7), al=None, hot=(), er=None, el=None, kr=None, kl=None, br=1, bl=-1,
              kbr=1, kbl=-1, head=None, dbs=None, tl=TO, top=False, sw=17, armsback=False, hw=8.5):
        sho = add(hip, P(torso, tl)); n = P(torso-90, 1)
        off = lambda p, d: (p[0]+n[0]*d, p[1]+n[1]*d)
        R, L = off(sho, sw), off(sho, -sw); hR, hL = off(hip, hw), off(hip, -hw)
        al = al or (2*hip[0]-ar[0], ar[1]);
        if hr and not hl: hl = (2*hip[0]-hr[0], hr[1])
        if er and not el: el = (2*hip[0]-er[0], er[1])
        if kr and not kl: kl = (2*hip[0]-kr[0], kr[1])
        dbs = dbs or []
        def arms():
            for sh, h, e, b, w in ((L, hl, el, bl, "l"), (R, hr, er, br, "r")):
                if h is None: continue
                s.arm(sh, h, False, hot, b, e, True)
                for ww, c, a, end in dbs:
                    if ww == w: s.db(c, a, end)
                s.fist(h)
        if armsback: arms()
        s.leg(hL, al, 0, False, hot, kbl, kl, True, -1); s.leg(hR, ar, 0, False, hot, kbr, kr, True, 1)
        if not top:
            s.cap(add(sho, P(torso, -2)), add(sho, P(torso, 12)), 5, 4.6, C["skin2"])
        q = lambda t, d: "{:.2f},{:.2f}".format(*(lambda p: (p[0], -p[1]))(off(add(hip, P(torso, tl*t)), d)))
        s.raw(f'<path d="M{q(1.1,-6)}L{q(1.1,6)}Q{q(1.08,sw+1)} {q(.9,sw+2)}Q{q(.62,sw-2)} {q(.36,11.5)}Q{q(.1,13)} {q(-.06,14.6)}L{q(-.06,-14.6)}Q{q(.1,-13)} {q(.36,-11.5)}Q{q(.62,-sw+2)} {q(.9,-sw-2)}Q{q(1.08,-sw-1)} {q(1.1,-6)}Z" fill="{C["shirt"]}" stroke="{s.bg}" stroke-width="2" paint-order="stroke"/>')
        s.raw(f'<path d="M{q(.12,13)}Q{q(.02,14)} {q(-.2,18)}L{q(-.24,2)}L{q(-.12,0)}L{q(-.24,-2)}L{q(-.2,-18)}Q{q(.02,-14)} {q(.12,-13)}Z" fill="{C["short"]}"/>')
        if "chest" in hot:
            for d in (-7.6, 7.6): s.ell(off(add(hip, P(torso, tl*.8)), d), 6.6, 6, torso, C["hot"])
        if "abs" in hot:
            for t in (.24, .4, .56):
                for d in (-3.3, 3.3): s.ell(off(add(hip, P(torso, tl*t)), d), 3.1, 2.7, torso, C["hot"])
        if "obl" in hot:
            for d in (-9.6, 9.6): s.ell(off(add(hip, P(torso, tl*.38)), d), 9, 2.6, torso, C["hot"])
        if "back" in hot:
            for d in (-10, 10): s.ell(off(add(hip, P(torso, tl*.7)), d), 6, 4.6, torso, C["hot"])
        if not armsback and not top: arms()
        s.headf(head or add(sho, P(torso, 23)), torso, top)
        if top: arms()
        return sho

def arrow(pts, col=None):
    """smooth dashed path with head; pts world coords (2 = line, 3 = quadratic)"""
    col = col or C["arrow"]; p = [(x, -y) for x, y in pts]
    a, b = p[-2], p[-1]; t = degrees(atan2(b[1]-a[1], b[0]-a[0]))
    d = f"M{p[0][0]},{p[0][1]}" + (f"L{b[0]},{b[1]}" if len(p) == 2 else f"Q{a[0]},{a[1]} {b[0]},{b[1]}")
    return (f'<path d="{d}" fill="none" stroke="{col}" stroke-width="2.6" stroke-dasharray="5 3.4" stroke-linecap="round"/>'
            f'<path d="M9,0L-2,-6L-2,6Z" fill="{col}" transform="translate({b[0]} {b[1]}) rotate({t:.1f})"/>')
