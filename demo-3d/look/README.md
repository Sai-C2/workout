# WebGL demos for 40 correct clips and 31 mistakes

Open [index-demo.html](index-demo.html) directly in Chrome. Select an exercise, drag sideways to turn and vertically to tilt, or use the arrow keys. Form tips cycles through the original cues and points to each moving landmark. Select a Not this entry to see the original fault label and its moving pin. The page loads clips.js, rig.js, moves.js and coach.js in that order.

## Rebuild and review

Run from the repo root. The Chrome scripts use playwright-core in the sibling workout-3d-tools folder. Verification checks the metadata against index.html and uses up to three workers. To regenerate the metadata after a plan-data change run `node demo-3d/extract.cjs`.

```powershell
node demo-3d/look/verify.cjs
node demo-3d/look/browser.mjs correct
node demo-3d/look/browser.mjs bad
node demo-3d/look/sheets.mjs
```

The verifier and sheet renderer accept move IDs as arguments. For parallel rendering, give two processes disjoint lists. The [sheets](../sheets) show two to four key poses in five views for correct moves. Each x- sheet pairs the fault with its correct counterpart at the same scale, in the default view, at an oblique angle and during the approach. The renderer also writes intermediate and oblique previews in the sibling tools folder.

## Adding a move

1. Use the exact clip ID in `moves.js`. Register the default yaw, elevation, weight count and optional sheet frames using `define`. Write a solver taking a timeline and parameters. The timeline has the original frame, eased phase values in steps and a two-position progress value t. Use frame or individual steps for more complex sequences. Use `variant(id, view, params)` for a mistake. `comparison` maps the mistake to the appropriate part of the correct rep. `frameAt(id, seconds)` applies the app clock, including the hold and eased return for mistakes.
2. Start with torso or setup for an arbitrary orientation. Solve both sides independently. Use support with a point on the floor for each active contact, for example `'knee'+s`. Each plant remains locked until that support disappears. Use grip and bell for hand weights. A shared weight lists both owners. Set working to 1 or -1 for unilateral poses. Add muscle landmarks in annotate and provide any extra label targets via anchors.
3. Verify the new move. Geometry checks sample every quarter frame, use convex support tests on the posed mesh sections, and exclude intentional attachments. Inspect the resulting sheet and intermediate angles as well. Use the optional frame list for moves with multiple phases.

## Verification details

The extractor identifies hot muscle ellipses by their primitive tags and palette colours in index.html. When the reference archive is present it also compares the hot lists in poses.py. The shipped data adds hamwalk and four stretch highlights. Unilateral movements filter the marks to the working side. The climber uses both supporting shoulders and switches the quad with the driving knee. The Chrome study isolates each region in turn and looks for orange pixels on screen.

The verifier checks every variant for its named fault at the endpoint. The straight body test applies at lockout only for x-pushup, since the hips intentionally sag during descent. In x-sideplank the shoulder starts stacked, then moves slightly around the fixed elbow as the hips descend. The front shoe in x-lunge rolls on its toe and is checked by the same unrolled contact metric as calf raises. Floor, reach, collision and grip limits remain active. The curved shirt and raised shoulders use the same displacements in the vertex shader and mesh checks.

## Drawing

The renderer builds indexed surfaces once and updates their orthographic transforms during playback. Its coordinate system is in centimeters with X forward, Y to the person's right and Z up. The proof uses a procedural rig in JavaScript. It has no dependency on the previous Blender export or any network service.

- `Coach3D.create(canvas)` owns one WebGL 1 context. Call `draw(frame, yaw, tilt, id)` with 0 for the right side, 90 for front and 270 for back. Tilt spans 0 to 90 degrees. Omit both angles for the default view. The return value contains cue text and normalized canvas coordinates. Inspect CoachRig.faults for recoveries. Call `dispose()` when retiring the renderer.
- The first pass writes unlit RGB and a part number in the alpha channel of an RGBA8 texture with a depth buffer. The next pass compares nearby visible IDs. Joining segments share an ID, so elbows and knees remain continuous. The final pass downsamples the image. Each frame uses the same buffers unless the canvas changes size.
- The eye dots, muscle marks and rounded clothing boundaries are graphic details projected from the moving body. Their masks only colour fragments on the corresponding surfaces. The muscle ovals shorten as the limb turns away. The far-side palette changes continuously as the camera crosses front or back.

## Original goblet appearance study

Run from the repo root on the Windows workstation.

```powershell
node demo-3d/look/check.cjs
node demo-3d/look/proof.mjs --sweep
```

The first command samples every quarter frame and checks the plate support planes and contact spans, grip, arm clearance against sampled shirt vertices, limb lengths, stance, sole height and knee tracking. It samples surface points and does not test every triangle for collision. The second runs Chrome through the local playwright-core installation. It reads the two original images from the sibling tools folder and generates [the comparison](goblet-compare.png) and [the turn sheet](goblet-turns.png). The first two rows of the turn sheet show standing, the next two show the bottom and the last two show mid-descent. The optional sweep compares consecutive views at one-degree intervals and tests loop closure.

## Original visual review

1. The first Chrome pass had an exposed strip of scalp, a flat back hairline, eyes close to the silhouette, straight sleeve and shorts edges, and a fist partly obscured by the forearm. There were white seams in the seat and thin orange streaks at rear angles. The shoes covered the ankle. The profile showed more of the upper back and the elbows sat farther back in the squat.
2. Reshaped the skull covering and temples, rounded the projected hems and fist boundary, and revised the elbow and wrist placement. The hair opening disappeared. The front view still had wide-set eyes. From the back, small fragments of the quad markings remained visible and the hip outlines cut into the shorts.
3. Adjusted the eye projection, limited muscle marks by viewing direction, blended the outline rules around the waist and restored the ankle shape over each shoe. The exposed far-side leg in the flat illustration is mostly hidden at exact profile in the symmetric 3D stance. I kept the stance symmetric.
4. Refined the waist, shoe edges, plate contact area, supersampling and floor alignment. At the bottom the weight tilts with the sternum, while the drawing keeps it vertical. The elbows project farther back and the forearms look flatter. The hands are spheres representing a cupped grip. At intermediate angles the near arm can hide part of the far hand and weight.
5. The far eye was too close to the outline at 45 degrees and the small curves looked rougher than the reference. Adjusted the eye projection and added four bilinear samples per output pixel for smoother edges at fractional display scales. The face, shoe silhouette and visibility of the muscle ovals vary with the view.
