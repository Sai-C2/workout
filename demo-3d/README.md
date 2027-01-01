# Three exercise demos

[Push-up](sheets/pushup.png) · [One-arm row](sheets/row1.png) · [Goblet squat](sheets/goblet.png)

## Rebuild and inspect

Run from the repo root on the Windows workstation with Node and Blender 5.3 installed.

```powershell
node demo-3d/run.mjs --angles
```

The runner sets TEMP and TMP to the sibling `workout-3d-tools\tmp` directory. Blender uses its bundled Python and NumPy, Workbench and Segoe UI Bold. The script reads the plan data in `index.html`. It regenerates `coach.json.gz` and the three sheets in `demo-3d` and saves working files in `workout-3d-tools`.

- Open `pushup.blend`, `row1.blend` or `goblet.blend` in Blender. Press Space to play and middle-drag to orbit. Toggle viewport overlays to inspect the Coach armature. Each scene contains the shared rig with one baked Action and the hand shapes and prop needed for that move.
- The transparent renders use the same names with a PNG extension. With `--angles`, the additional `*-angles.png` proofs show the midpoint and end of the first motion from four oblique views. Omit the flag for just the four principal views.

The sheets compare the two distinct poses. The return retraces the same path. Scale and floor remain fixed across each pair. The top view has forward to the right. Only the compact export is intended for eventual runtime use. The app does not load it yet.

## Add another two-position move

1. In `motion.py`, add a `CLIPS` entry using the app ID. Supply the last still frame before motion, first frame of the second pose, last hold frame and first frame back at the start. Frames are zero-based. Select the hot regions, right and left hand shapes and any of `DB.R` and `DB.L`. The build verifies the motion intervals against changes in the app's channels and copies its frame count, captions, breathing cues, thumbnail index and tips.
2. Write a solver taking eased progress from 0 to 1. Register it in `SOLVE`. Instantiate `Pose` with a hip center and angles in degrees forward from upright. Use `leg` and `arm` with world targets and pole vectors or explicit knee and elbow positions. Derive contacts from the supporting segment or floor. `hinge` rejects unreachable targets. Use `figure.py` to add geometry or new muscle regions as needed.
3. Add the tip offsets to `anchors` in `build.py`, keyed and ordered as in the app. Add the two pose names and worked muscles in `lettering.LABELS`. Add contact, posture and motion tests to `checks.py`. The current common checks assume planted toes, a neutral spine and no overhead reach. Parameterize those assumptions for moves with different support or reach. A multi-position clip also needs a sequence of phases and a matching sheet layout.
4. Run the command above. Read the metrics, inspect the principal and oblique proofs and orbit through the rep in Blender. In particular, check the grip and sight line, the support side hidden in profile, and the weight path relative to the knees and ribs.

## Geometry and playback

The model uses centimeters, with +X forward, +Y to the figure's left and +Z up. `build.py` binds the mesh in a neutral stance. Each vertex follows one bone. Rounded ends overlap at anatomical joints. Hand geometry is selected per clip. The arms, legs, shoes and weights share geometry across moves.

The gzip payload is UTF-8 JSON. See `render.py` for a reader. Each clip maps a bone name to a mesh in `parts`. A mesh has local positions `p` in hundredths of a centimeter, polygon index lists `f` and per-face tags `c`. A tag such as `navy:chest` selects the hot color if the region is in the clip's `hot` list. Colors are sRGB. Use smooth normals across the boundaries.

A `tracks` row is `[x,y,z,w,qx,qy,qz]`. Divide translation by 100 and normalize the last four components as a scalar-first quaternion. These are world transforms sampled at 15 fps. One row means the bone stays fixed. Interpolate positions linearly and rotations by shortest-arc slerp. A label anchor holds a bone name and a local XYZ offset in centimeters. Apply the bone transform and project through the same camera as the figure.

## Scope of the checks

The build compares the Blender pose with the solver every frame and checks evaluated skin vertices at the key poses. It tests the decoded, rounded geometry at frames and interpolated midpoints, reusing identical holds. Checks cover joint ranges, segment lengths, connectivity, rotation jumps, floor clearance, planted-contact drift, support and grip distances, and surface intersections between separate parts. Adjacent joint surfaces and the shirt/shorts overlap at the waist are excluded. The runner separately checks the compressed file, loop closure, mesh indices, cues and thumbnails.

Allowances for segment length are 0.2 mm at frames and 1.5 mm at midpoints because linear position interpolation cuts across a joint's arc. The checks sample time and do not simulate balance, soft tissue or continuous collisions. The rigid joints can show seams in close-up.
