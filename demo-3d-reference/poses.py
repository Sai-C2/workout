from fig import *
S, F = "side", "front"
UP = dict(hip=(0, 88.5), torso=90, ln=(0, 7))
def up(x=0, **k): d = dict(hip=(x, 88.5), torso=90, ln=(x, 7)); d.update(k); return d
SUP = dict(hip=(60, 11), torso=180, ln=(96, 7))          # supine, feet flat
def sup(**k): d = dict(SUP); d.update(k); return d
PT = dict(hip=(76.7, 43), torso=20.7, ln=(0, 14), fn=-72, near=(121.6, 4), far=(124, 4))
def E(w, c): return (w, c, 0, True)
def B(w, c, a=0): return (w, c, a, False)
def two(n, f, a=0, end=False): return dict(near=n, far=f, dbs=[("near", n, a, end), ("far", f, a, end)])

# name: (view, hot muscles, pose1, pose2, arrows on pose 2, extras)
X = {
"pushup": (S, ("chest", "triceps", "delts"), PT,
   dict(hip=(81.6, 19.5), torso=3, ln=(0, 14), fn=-72, near=(121.6, 4), far=(124, 4)), [[(150, 62), (150, 34)]], {}),
"floorpress": (S, ("chest", "triceps", "delts"),
   sup(**two((33, 34), (37, 34), end=True), en=(33, 6), ef=(37, 6)), sup(**two((14, 67), (18, 67), end=True)), [[(42, 36), (40, 58), (30, 67)]], {}),
"fly": ("top", ("chest", "delts"),
   dict(hip=(0, 88.5), hr=(9, 126), er=(18, 128), dbs=[B("r", (9, 126), 90), B("l", (-9, 126), 90)]),
   dict(hip=(0, 88.5), hr=(69, 132), er=(44, 127), dbs=[B("r", (69, 132), 90), B("l", (-69, 132), 90)]), [[(14, 150), (38, 158), (56, 149)], [(-14, 150), (-38, 158), (-56, 149)]], {}),
"pike": (S, ("delts", "triceps"),
   dict(hip=(55, 88), torso=-50, ln=(22, 13), fn=-60, near=(111, 4), far=(114, 4)),
   dict(hip=(62, 76), torso=-54, head=-62, ln=(22, 13), fn=-60, near=(111, 4), far=(114, 4)), [[(132, 56), (132, 26)]], {}),
"ohp": (F, ("delts", "triceps"),
   dict(hip=(0, 88.5), hr=(25, 139), er=(31, 112), dbs=[B("r", (25, 139)), B("l", (-25, 139))]),
   dict(hip=(0, 88.5), hr=(21, 192), dbs=[B("r", (21, 192)), B("l", (-21, 192))]), [[(47, 145), (47, 180)], [(-47, 145), (-47, 180)]], {}),
"lateral": (F, ("delts",),
   dict(hip=(0, 88.5), hr=(25, 81), dbs=[E("r", (25, 81)), E("l", (-25, 81))]),
   dict(hip=(0, 88.5), hr=(72, 138), er=(45, 137), dbs=[E("r", (72, 138)), E("l", (-72, 138))]), [[(42, 85), (68, 92), (72, 119)], [(-42, 85), (-68, 92), (-72, 119)]], {}),
"ohtri": (S, ("triceps",),
   up(near=(-19, 151), far=(-17, 152), en=(5, 165), ef=(7, 165), dbs=[B("mid", (-20, 143), 80)]),
   up(near=(3, 193), far=(5, 193), dbs=[B("mid", (4, 201), 90)]), [[(-34, 150), (-36, 186), (-16, 200)]], {}),
"lytri": (S, ("triceps",),
   sup(**two((14, 67), (17, 67), a=0)), sup(near=(-13, 26), far=(-10, 26), en=(9, 40), ef=(12, 40), dbs=[B("near", (-13, 26), 125), B("far", (-10, 26), 125)]),
   [[(-2, 72), (-26, 66), (-26, 46)]], {}),
"row": (S, ("back", "biceps"),
   dict(hip=(-22, 76), torso=25, head=32, ln=(0, 7), **two((22, 41), (26, 41))),
   dict(hip=(-22, 76), torso=25, head=32, ln=(0, 7), **two((3, 74), (7, 74))), [[(36, 44), (34, 62), (24, 72)]], {}),
"row1": (S, ("back", "biceps"),
   dict(hip=(0, 74), torso=28, head=35, ln=(-32, 9), fn=-6, lf=(40, 7), ff=0, near=(43, 41), far=(37, 57), dbs=[B("near", (43, 41))]),
   dict(hip=(0, 74), torso=28, head=35, ln=(-32, 9), fn=-6, lf=(40, 7), ff=0, near=(20, 74), far=(37, 57), dbs=[B("near", (20, 74))]), [[(62, 44), (60, 66), (44, 74)]], {}),
"pullover": (S, ("back", "chest"),
   sup(near=(14, 67), far=(16, 67), dbs=[B("mid", (15, 71), 90)]),
   sup(near=(-41, 25), far=(-40, 27), dbs=[B("mid", (-46, 25), 170)]), [[(0, 74), (-34, 70), (-42, 44)]], {}),
"reardelt": ("bent", ("delts", "back"),
   dict(hip=(0, 80), tl=20, hr=(9, 43), dbs=[B("r", (12, 43), 90), B("l", (-12, 43), 90)]),
   dict(hip=(0, 80), tl=20, hr=(68, 101), er=(43, 103), dbs=[B("r", (68, 101), 90), B("l", (-68, 101), 90)]), [[(30, 46), (62, 52), (68, 80)], [(-30, 46), (-62, 52), (-68, 80)]], {}),
"curl": (S, ("biceps", "forearms"),
   up(**two((5, 81), (9, 81), end=True)), up(**two((17, 130), (21, 130), end=True)), [[(24, 84), (42, 98), (34, 118)]], {}),
"hammer": (S, ("biceps", "forearms"),
   up(**two((5, 81), (9, 81))), up(near=(17, 130), far=(21, 130), dbs=[B("near", (17, 130), 130), B("far", (21, 130), 130)]), [[(28, 84), (48, 98), (40, 120)]], {}),
"goblet": (S, ("quads", "glutes"),
   up(near=(12, 126), far=(14, 126), dbs=[B("mid", (17, 120), 90)]),
   dict(hip=(-29, 45), torso=66, head=78, ln=(0, 7), near=(6, 82), far=(8, 82), dbs=[B("mid", (11, 76), 90)]), [[(48, 116), (48, 80)]], {}),
"split": (S, ("quads", "glutes"),
   dict(hip=(-2, 80), torso=88, ln=(30, 7), lf=(-38, 15), ff=-48, **two((0, 72), (3, 72))),
   dict(hip=(-2, 51), torso=86, ln=(30, 7), lf=(-38, 15), ff=-48, **two((2, 43), (5, 43))), [[(56, 104), (56, 72)]], {}),
"lunge": (S, ("quads", "glutes"),
   up(x=30, **two((30, 80), (33, 80))),
   dict(hip=(-2, 51), torso=82, ln=(30, 7), lf=(-38, 15), ff=-48, **two((5, 43), (8, 43))), [[(16, 5), (-6, 26), (-22, 9)]], {}),
"latlunge": (F, ("quads", "inner", "glutes"),
   dict(hip=(0, 88.5), hr=(6, 126), er=(24, 109), dbs=[B("r", (0, 118), 90)], ar=(9, 7)),
   dict(hip=(33, 52), torso=82, hr=(45, 86), er=(63, 72), hl=(33, 85), el=(16, 71), ar=(50, 7), al=(-29, 7), kr=(57, 45), kl=(0, 30), dbs=[B("r", (39, 77), 90)]), [[(4, 158), (24, 152), (32, 138)]], {}),
"rdl": (S, ("hams", "glutes", "lowback"),
   up(**two((9, 81), (12, 81), end=True)),
   dict(hip=(-29, 80), torso=14, head=22, ln=(0, 7), **two((15, 38), (18, 38), end=True)), [[(-24, 112), (-44, 110), (-50, 96)]], {}),
"slrdl": (S, ("hams", "glutes", "lowback"),
   up(lf=(-7, 14), ff=-25, **two((8, 81), (11, 81), end=True)),
   dict(hip=(-8, 86), torso=9, head=18, ln=(0, 7), lf=(-87, 96), ff=-88, **two((36, 38), (39, 38), end=True)), [[(-34, 32), (-66, 42), (-74, 70)]], {}),
"bridge": (S, ("glutes", "hams"),
   sup(near=(54, 24), far=(56, 25), en=(33, 15), ef=(34, 15), dbs=[E("mid", (60, 28))]),
   dict(hip=(55, 31), torso=204.6, shoulder=(12, 11), head=180, ln=(94, 7), near=(46, 41), far=(48, 42), en=(29, 24), ef=(30, 25), dbs=[E("mid", (52, 49))]), [[(76, 66), (76, 82)]], {}),
"slbridge": (S, ("glutes", "hams"),
   sup(lf=(122, 60), ff=134, near=(64, 4), far=(66, 4)),
   dict(hip=(55, 31), torso=204.6, shoulder=(12, 11), head=180, ln=(94, 7), lf=(129, 66), ff=116, near=(66, 4), far=(68, 4)), [[(46, 52), (46, 72)]], {}),
"calf": (S, ("calves",),
   up(lf=(-14, 28), ff=-50, near=(3, 81), far=(43, 122), dbs=[B("near", (3, 81))]),
   up(x=6, hip=(6, 97), ln=(6, 15.5), fn=-36, lf=(-8, 37), ff=-55, near=(9, 89), far=(43, 129), dbs=[B("near", (9, 89))]), [[(-24, 8), (-24, 28)]], {"wall": 47}),
"plank": (S, ("abs", "delts"),
   dict(hip=(84, 38), torso=-7, ln=(16, 14), fn=-72, near=(158, 4), far=(160, 6), en=(131, 5), ef=(133, 6)),
   dict(hip=(81.2, 26), torso=8, ln=(0, 14), fn=-72, near=(156, 4), far=(158, 6), en=(129, 5), ef=(131, 6)), [], {}),
"sideplank": (F, ("obl",),
   dict(hip=(78, 12), torso=150, hr=(66, 26), er=(54, 47), hl=(22, 4), el=(29, 4), ar=(158, 13), al=(154, 6), kr=(118, 16), kl=(116, 8)),
   dict(hip=(76, 28), torso=162, hr=(70, 38), er=(52, 60), hl=(18, 4), el=(27, 4), ar=(156, 15), al=(152, 7), kr=(117, 25), kl=(115, 16)), [[(92, 48), (92, 64)]], {}),
"deadbug": (S, ("abs",),
   sup(ln=(100, 52), fn=70, lf=(102, 53), near=(12, 67), far=(15, 67)),
   sup(ln=(100, 52), fn=70, lf=(140, 21), ff=85, near=(-43, 20), far=(15, 67)), [[(-4, 66), (-34, 60), (-42, 38)], [(122, 58), (136, 52), (139, 42)]], {}),
"revcrunch": (S, ("abs",),
   sup(ln=(100, 52), fn=70, near=(64, 4), far=(66, 4)),
   dict(hip=(55, 27), torso=200, shoulder=(12, 11), head=180, ln=(59, 76), fn=100, near=(62, 4), far=(64, 4)), [[(98, 44), (96, 74), (76, 84)]], {}),
"march": (S, ("abs", "forearms"),
   up(near=(2, 80), far=(8, 82), dbs=[B("near", (2, 80))]),
   up(lf=(42, 48), ff=0, near=(2, 80), far=(8, 82), dbs=[B("near", (2, 80))]), [[(56, 18), (56, 36)]], {}),
"superman": (S, ("lowback", "glutes"),
   dict(hip=(60, 11), torso=2, ln=(-21, 8), fn=192, near=(163, 7), far=(165, 8), bn=1, bf=1),
   dict(hip=(60, 11), torso=17, head=28, ln=(-19, 28), fn=165, near=(158, 45), far=(160, 47), bn=1, bf=1), [[(168, 14), (168, 32)], [(-34, 10), (-34, 22)]], {}),
"thruster": (S, ("quads", "glutes", "delts"),
   dict(hip=(-29, 45), torso=70, head=80, ln=(0, 7), near=(2, 95), far=(6, 95), en=(8, 68), ef=(12, 68), dbs=[B("near", (2, 95)), B("far", (6, 95))]),
   up(**two((2, 193), (6, 193))), [[(40, 100), (40, 170)]], {}),
"climber": (S, ("abs", "quads", "delts"), PT,
   dict(hip=(76.7, 43), torso=20.7, ln=(74, 19), fn=-62, lf=(0, 14), ff=-72, near=(121.6, 4), far=(124, 4)), [[(30, 10), (52, 0), (62, 12)]], {}),
# warm-up / cool-down (small)
"w_march": (S, (), up(near=(18, 104), far=(-14, 92), lf=(40, 49), ff=0), None, [[(54, 20), (54, 40)]], {}),
"w_circles": (F, (), dict(hip=(0, 88.5), hr=(73, 137)), None, [[(70, 156), (84, 172), (92, 142)], [(-70, 156), (-84, 172), (-92, 142)]], {}),
"w_hinge": (S, (), dict(hip=(-29, 80), torso=20, head=26, ln=(0, 7), near=(-8, 74), far=(-6, 74)), None, [[(-34, 112), (-54, 108), (-58, 92)]], {}),
"w_squat": (S, (), dict(hip=(-29, 45), torso=62, head=76, ln=(0, 7), near=(46, 96), far=(48, 97)), None, [[(-52, 88), (-52, 58)]], {}),
"w_walkout": (S, (), dict(hip=(33, 86), torso=-62, head=-75, ln=(20, 7), near=(84, 4), far=(74, 4)), None, [[(98, 10), (116, 22), (130, 8)]], {}),
"c_hipflex": (S, (), dict(hip=(-2, 55), torso=94, ln=(38, 7), lf=(-44, 8), ff=-165, near=(24, 56), far=(26, 57)), None, [[(-32, 74), (-16, 74)]], {}),
"c_fold": (S, (), dict(hip=(0, 11), torso=42, head=30, ln=(80, 9), fn=85, near=(72, 24), far=(74, 25)), None, [[(48, 72), (64, 62)]], {}),
"c_child": (S, (), dict(hip=(10, 26), torso=-10, head=-20, ln=(-6, 7), fn=185, near=(108, 4), far=(110, 5)), None, [], {}),
"c_quad": (S, (), up(ln=(0, 7), lf=(-20, 80), ff=100, near=(8, 82), far=(-20, 84)), None, [], {}),
}

def render(name, idx, bg="#EEF2F5"):
    v, hot, *ps, arrows, ex = X[name]; p = dict(ps[idx]); f = Fig(bg)
    if v == S: f.side(hot=hot, **p)
    elif v == "bent": f.front(hot=hot, head=(0, 96), top=True, **p)
    elif v == "top": f.front(hot=hot, ar=(8, 7), **p)
    else: f.front(hot=hot, **p)
    body = "".join(f.o); box = list(f.box)
    if v == "top":  # lay the body on its side, seen from above
        body = f'<g transform="rotate(-90)">{body}</g>'; box = [(-y, x) for x, y in box]
    last = ps[1] is None or idx == 1
    if last:
        a = "".join(arrow(q) for q in arrows)
        body += f'<g transform="rotate(-90)">{a}</g>' if v == "top" else a
    for q in arrows: box += [((-y, x) if v == "top" else (x, y)) for x, y in q]
    return body, box, v, ex

def panels(name, w=100, h=78, bg="#EEF2F5", only=None):
    """list of svg strings sharing one framing"""
    v, hot, p1, p2, ar, ex = X[name]
    idx = [0] if p2 is None else [0, 1]
    R = [render(name, i, bg) for i in idx]
    bx = [b for r in R for b in r[1]]
    if "wall" in ex: bx += [(ex["wall"]+5, 0)]
    x0, x1 = min(b[0] for b in bx)-7, max(b[0] for b in bx)+7
    y0, y1 = min(b[1] for b in bx), max(b[1] for b in bx)+8
    base = y0-8 if v == "top" else -9
    W, H = x1-x0, y1-base; asp = w/h
    H = max(H, 112); W = max(W, H*asp); H = max(H, W/asp); W = H*asp
    cx = (x0+x1)/2; X0 = cx-W/2; top = base+H
    if v == "top": top = (y0+y1)/2+H/2
    out = []
    for i, r in zip(idx, R):
        if only is not None and i != only: continue
        env = f'<rect x="{X0}" y="{-top}" width="{W}" height="{H}" fill="{bg}"/>'
        if v == "top": env += f'<rect x="{x0-1}" y="{-26}" width="{x1-x0-4}" height="52" rx="7" fill="#C7DCDD"/>'
        else: env += f'<rect x="{X0}" y="0" width="{W}" height="40" fill="#D5DDE4"/><rect x="{X0}" y="0" width="{W}" height="1.2" fill="#A9B7C3"/>'
        if "wall" in ex: env += f'<rect x="{ex["wall"]}" y="{-top}" width="200" height="{top}" fill="#D5DDE4"/><rect x="{ex["wall"]}" y="{-top}" width="1.2" height="{top}" fill="#A9B7C3"/>'
        out.append(f'<svg viewBox="{X0:.1f} {-top:.1f} {W:.1f} {H:.1f}" xmlns="http://www.w3.org/2000/svg">{env}{r[0]}</svg>')
    return out

if __name__ == "__main__":
    import asyncio, sys
    names = sys.argv[1:] or list(X)
    html = "<style>body{margin:8px;font:12px Inter;display:grid;grid-template-columns:repeat(4,1fr);gap:8px}div.p{display:flex;gap:3px}svg{width:100%}</style>"
    for n in names: html += f"<div>{n}<div class=p>{''.join(panels(n))}</div></div>"
    open("sheet.html", "w").write(html)
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome"); pg = b.new_page(viewport=dict(width=1500, height=900))
        pg.goto("file:///home/claude/plan/sheet.html"); pg.screenshot(path="sheet.png", full_page=True); b.close()
