# Player speed at native display size

## Touch drag and iPad diagnostic

[Drag results](drag.md) compare the live 80a7018 build with the fixed workspace and filtered camera. See the [landscape](turn-1180.png), [phone](turn-390.png) and [4K](turn-3840.png) device-pixel crops for matched stills and intermediate angles. To regenerate, run `node demo-3d/app-tests/speed-crops.cjs --turn`.

The camera uses two 18 ms filters integrated over the actual frame interval. It follows the last finger position without inertial travel. The 5 px gesture threshold is unchanged. The canvas reserves the camera rectangle, which bounds every crop at every yaw and tilt. Mask and outline targets reuse a tile of at most 4,194,304 samples. Only the occupied area is rendered and copied. A 1560 by 1268 viewport uses about 7.5 MiB of RGBA canvas pixels plus up to 40 MiB for two RGBA targets and 16-bit depth. This excludes browser-internal copies, mesh data and the app's 2D surfaces. The measured copy time covers main-thread submission, not GPU completion.

Run `node demo-3d/ipad.cjs` to generate [the standalone test page](ipad.html) from index.html. Check it with `node demo-3d/ipad.cjs --check` and `node demo-3d/app-tests/ipad.cjs`. Use the marked Test page and open an exercise or player. The overlay counts figure draws, worst RAF interval, stationary share during active drags and buffer allocations over two seconds. Touch counts delivered pointer moves over one second. L is the current Pacer level. Initial allocations or switching views count until they leave the window.

The diagnostic uses coach-test-log-v1 and coach-test-sync-v1, removes the network API, notification and registration code, and restricts requests with a content security policy. Serve it outside the live worker scope, ideally on a separate origin. A pre-existing workout service worker caches navigations under its home URL before page scripts run. The diagnostic cannot prevent that interception.

## Fixed playback and scripted orbit

The following unthrottled after measurements were refreshed for the drag build. The prior CPU throttle and software tables below are from workout-6. Those orbit runs step angles directly and do not measure input smoothing. Use the drag results for that comparison.

The local Chrome player runs Romanian deadlifts with a real requestAnimationFrame clock on the same PC throughout. Each test runs alone. The reference is 927c39b. The 1180 by 820 viewport uses the landscape iPad pixel ratio. These measurements do not establish Safari or iPad performance.

Hardware was ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 SUPER (0x00002783) Direct3D11 vs_5_0 ps_5_0, D3D11). The software path was ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver).

Each cell with an arrow reads before -> after. Interval, CPU and GPU pairs show median / p95 in milliseconds. Misses count estimated unpainted refresh slots across the sample using a 25-tick local calibration (about 144 Hz). CPU measures main-thread elapsed time around orbit and present, including any driver waits. GPU lists available non-disjoint EXT_disjoint_timer_query results. These closely track scheduling intervals in Chrome and should not be interpreted as isolated shader time.

M fragments estimates millions of rasterized fragments per delivered frame before early depth tests. Sum the absolute projected areas of both sides of all submitted triangles at the effective sample density, plus all outline and resolve viewport pixels including padded tiles. This includes occluded triangles and omits duplicate geometry in overlapping tile gutters. It excludes the 2D canvas, compositor, clears and texture lookups. M work counts the entire padded mask viewport instead of projected geometry. Neither count is a hardware counter. Scale is the lowest moving GL width relative to native.

Hardware rows cover 40 draws per condition after seven warm-ups. SwiftShader rows are short stress tests of six draws after two warm-ups. They include adaptation, so p95 is the maximum there. Play and spin start at the same time in the rep and turn by 1.5 degrees per delivered spin frame. The slower baseline covers more time in the same number of frames.

Run node demo-3d/app-tests/speed.cjs before 1 or replace before with after and 1 with 4, 6 or soft. Pass a final viewport width to isolate one size, especially on software. Run speed-crops.cjs to regenerate the [landscape](1180.png), [phone](390.png) and [4K](3840.png) true-pixel comparisons.

## Hardware

| Viewport | Mode | Interval | Misses | CPU | GPU query | M fragments | M work | Scale |
|---|---|---|---|---|---|---|---|---|
| 1180x820@2 | play | 34.7/34.8 -> 6.9/7 | 160 -> 2 | 1/1.3 -> 0.4/0.6 | 34.54/35.2 -> 6.94/7.14 | 33.19 -> 7.98 | 35.34 -> 7.61 | 1 -> 1 |
| 1180x820@2 | spin | 6.9/7.1 -> 6.9/7 | 0 -> 0 | 1/1.5 -> 0.4/0.6 | 6.92/7.18 -> 6.96/7.22 | 25.67 -> 8.18 | 28.04 -> 7.96 | 1 -> 1 |
| 820x1180@2 | play | 34.7/34.8 -> 6.9/7 | 160 -> 0 | 0.9/1.2 -> 0.4/0.5 | 34.71/35.05 -> 6.95/7.12 | 18.28 -> 4.18 | 20.71 -> 4.08 | 1 -> 1 |
| 820x1180@2 | spin | 6.9/7 -> 6.9/7.1 | 0 -> 0 | 0.9/1.2 -> 0.5/0.6 | 6.9/10.64 -> 6.95/7.22 | 18.11 -> 4.18 | 20.31 -> 4.1 | 1 -> 1 |
| 390x844@3 | play | 34.7/34.8 -> 6.9/7 | 160 -> 0 | 0.8/1 -> 0.5/0.6 | 34.67/35.08 -> 6.94/7.73 | 6.68 -> 5.75 | 7.48 -> 5.67 | 1 -> 1 |
| 390x844@3 | spin | 6.9/7 -> 6.9/7 | 0 -> 0 | 0.8/1 -> 0.5/0.6 | 6.94/7.15 -> 6.96/7.17 | 6.69 -> 5.89 | 7.48 -> 5.94 | 1 -> 1 |
| 2560x1440@1 | play | 34.7/34.8 -> 6.9/7 | 160 -> 0 | 0.9/1.1 -> 0.4/0.7 | 34.43/34.97 -> 6.95/7.89 | 32.66 -> 7.86 | 34.94 -> 7.53 | 1 -> 1 |
| 2560x1440@1 | spin | 6.9/7.1 -> 6.9/7 | 0 -> 0 | 1/1.8 -> 0.5/0.6 | 6.87/8.61 -> 6.93/7.49 | 27.44 -> 7.97 | 29.83 -> 7.74 | 1 -> 1 |
| 3840x2160@1 | play | 34.7/34.8 -> 7/7 | 160 -> 0 | 1/1.3 -> 0.4/0.6 | 34.59/35.49 -> 6.96/8.65 | 48.13 -> 19.38 | 52.74 -> 18.52 | 1 -> 1 |
| 3840x2160@1 | spin | 6.9/7 -> 6.9/7 | 0 -> 0 | 1/1.2 -> 0.6/0.7 | 6.27/8.58 -> 6.94/7.14 | 47.68 -> 19.94 | 51.73 -> 19.55 | 1 -> 1 |

## 4x CPU throttle

| Viewport | Mode | Interval | Misses | CPU | GPU query | M fragments | M work | Scale |
|---|---|---|---|---|---|---|---|---|
| 1180x820@2 | play | 34.7/34.8 -> 7/7.1 | 160 -> 3 | 4.9/7.3 -> 2.8/4.1 | 32.92/35.92 -> 6.77/8.69 | 33.19 -> 7.98 | 35.34 -> 7.61 | 1 -> 1 |
| 1180x820@2 | spin | 7/13.9 -> 6.9/7.1 | 4 -> 0 | 5.4/9.6 -> 4.2/6.1 | 6.91/10.42 -> 6.47/8.15 | 25.67 -> 8.18 | 28.04 -> 7.96 | 1 -> 1 |
| 820x1180@2 | play | 34.7/34.8 -> 6.9/7.1 | 160 -> 0 | 4.7/8.5 -> 2.5/3.8 | 34.59/36.47 -> 7.03/7.49 | 18.28 -> 3.47 | 20.71 -> 3.39 | 1 -> 1 |
| 820x1180@2 | spin | 7/13.9 -> 6.9/7 | 11 -> 0 | 6.7/10.9 -> 3.3/5.5 | 7.49/14.84 -> 6.75/7.88 | 18.11 -> 3.47 | 20.31 -> 3.4 | 1 -> 1 |
| 390x844@3 | play | 34.7/34.8 -> 7/7.1 | 160 -> 0 | 3.6/5.9 -> 3.5/4.3 | 34.53/35.66 -> 6.79/7.92 | 6.68 -> 1.28 | 7.48 -> 1.25 | 1 -> 1 |
| 390x844@3 | spin | 6.9/7.1 -> 6.9/7 | 2 -> 1 | 3.9/6.8 -> 3.6/5.5 | 6.92/8.86 -> 6.86/8 | 6.69 -> 1.31 | 7.48 -> 1.31 | 1 -> 1 |
| 2560x1440@1 | play | 34.7/34.8 -> 6.9/7.1 | 160 -> 0 | 4.5/6 -> 2.4/3.9 | 33.23/35.07 -> 6.89/9.47 | 32.66 -> 6.52 | 34.94 -> 6.25 | 1 -> 1 |
| 2560x1440@1 | spin | 7/13.9 -> 7/7.1 | 9 -> 0 | 4.5/8.2 -> 3.3/4.7 | 7.33/13.12 -> 6.71/8.59 | 27.44 -> 6.62 | 29.83 -> 6.43 | 1 -> 1 |
| 3840x2160@1 | play | 34.7/34.8 -> 6.9/13.8 | 160 -> 3 | 4.8/6.2 -> 4.4/5.6 | 33.87/35.39 -> 6.6/12.38 | 48.13 -> 16.07 | 52.74 -> 15.38 | 1 -> 1 |
| 3840x2160@1 | spin | 6.9/7.1 -> 7/7 | 1 -> 1 | 4.8/6.6 -> 5/6.5 | 7.03/8.43 -> 6.18/10.68 | 47.68 -> 16.4 | 51.73 -> 15.95 | 1 -> 1 |

## 6x CPU throttle

| Viewport | Mode | Interval | Misses | CPU | GPU query | M fragments | M work | Scale |
|---|---|---|---|---|---|---|---|---|
| 1180x820@2 | play | 34.7/34.8 -> 6.9/13.9 | 160 -> 7 | 8.6/15.2 -> 4.2/7.1 | 31.16/35.59 -> 7.08/14.79 | 33.19 -> 6.62 | 35.34 -> 6.32 | 1 -> 1 |
| 1180x820@2 | spin | 13.9/27.8 -> 7/13.9 | 52 -> 5 | 12/21.2 -> 4.6/8.6 | 15.06/26.51 -> 6.88/12.96 | 25.65 -> 7.44 | 28.04 -> 7.24 | 1 -> 1 |
| 820x1180@2 | play | 34.7/34.8 -> 7/14 | 160 -> 16 | 9.6/16.2 -> 6.3/9.4 | 33.93/36.04 -> 8.64/16.08 | 18.28 -> 4.18 | 20.71 -> 4.08 | 1 -> 1 |
| 820x1180@2 | spin | 7/13.9 -> 6.9/7.1 | 16 -> 1 | 7.4/11.4 -> 4.4/6.5 | 9.02/14.6 -> 6.65/8.87 | 18.11 -> 3.47 | 20.31 -> 3.4 | 1 -> 1 |
| 390x844@3 | play | 34.7/34.8 -> 7/13.9 | 160 -> 4 | 8.1/13.3 -> 4.1/6.7 | 34.22/36.71 -> 6.86/11.52 | 6.68 -> 4.15 | 7.48 -> 4.05 | 1 -> 1 |
| 390x844@3 | spin | 7/13.9 -> 7/13.9 | 13 -> 13 | 6.9/11.3 -> 6.4/9.9 | 8.7/13.63 -> 8.06/13.46 | 6.69 -> 5.83 | 7.48 -> 5.82 | 1 -> 1 |
| 2560x1440@1 | play | 34.7/34.8 -> 7/13.9 | 160 -> 5 | 7.8/10.8 -> 4.3/8.5 | 34.18/36.13 -> 7.25/15.14 | 32.66 -> 6.51 | 34.94 -> 6.25 | 1 -> 1 |
| 2560x1440@1 | spin | 7/14 -> 7/14 | 21 -> 20 | 8/12.4 -> 7.5/10.1 | 9.75/14.33 -> 9.22/16.47 | 27.43 -> 7.73 | 29.83 -> 7.51 | 1 -> 1 |
| 3840x2160@1 | play | 34.7/34.8 -> 7/13.9 | 160 -> 14 | 7.8/13.7 -> 6.1/10.8 | 34.32/36.24 -> 9.01/18.15 | 48.13 -> 17.72 | 52.74 -> 16.95 | 1 -> 1 |
| 3840x2160@1 | spin | 13.8/14 -> 7/20.9 | 25 -> 24 | 8.7/12.9 -> 7.2/16.4 | 10.48/13.81 -> 9.12/19.45 | 47.67 -> 18.94 | 51.73 -> 18.59 | 1 -> 1 |

## SwiftShader

| Viewport | Mode | Interval | Misses | CPU | GPU query | M fragments | M work | Scale |
|---|---|---|---|---|---|---|---|---|
| 1180x820@2 | play | 521/2146.1 -> 465.4/659.8 | 689 -> 339 | 1.8/2.3 -> 0.8/663.3 | 523.71/634.44 -> 338.32/469.61 | 8.87 -> 5.43 | 9.22 -> 5.19 | 1 -> 0.88 |
| 1180x820@2 | spin | 500.1/1007.3 -> 180.6/187.4 | 426 -> 125 | 1.3/1005.6 -> 0.9/1.1 | 494.96/525.57 -> 181.51/187.58 | 9.17 -> 3.14 | 9.72 -> 3.07 | 1 -> 0.88 |
| 820x1180@2 | play | 319.5/1139.1 -> 277.8/520.9 | 405 -> 245 | 1.5/2.2 -> 0.9/522.3 | 317.96/442.41 -> 218.9/328.88 | 4.91 -> 2.84 | 5.41 -> 2.78 | 1 -> 0.88 |
| 820x1180@2 | spin | 305.6/326.5 -> 118/125 | 219 -> 82 | 1.5/1.6 -> 0.7/1 | 305.64/317.42 -> 120.98/123 | 4.92 -> 1.6 | 5.41 -> 1.57 | 1 -> 0.88 |
| 390x844@3 | play | 132/423.6 -> 97.3/368.1 | 152 -> 156 | 1.4/2.5 -> 0.8/367.1 | 133.9/141.28 -> 99.9/107.11 | 1.81 -> 1.05 | 1.99 -> 1.03 | 1 -> 0.88 |
| 390x844@3 | spin | 131.8/138.9 -> 62.5/125 | 91 -> 44 | 1.4/1.7 -> 0.9/124.5 | 135.16/137.32 -> 72.81/74 | 1.81 -> 0.76 | 1.99 -> 0.75 | 1 -> 1 |
| 2560x1440@1 | play | 534.9/1972.4 -> 465.2/743.2 | 671 -> 373 | 1.5/3.5 -> 0.7/744 | 534.77/625.9 -> 373.26/592.13 | 8.73 -> 5.35 | 9.12 -> 5.13 | 1 -> 0.88 |
| 2560x1440@1 | spin | 520.8/541.9 -> 187.5/194.5 | 369 -> 130 | 1.3/1.5 -> 0.9/190.1 | 513.81/522.59 -> 188.96/201.08 | 8.75 -> 3.08 | 9.12 -> 3.01 | 1 -> 0.88 |
| 3840x2160@1 | play | 1382.2/2820 -> 1139/2049 | 1380 -> 917 | 1.4/2.8 -> 0.8/2053 | 1381.3/1427.36 -> 976.21/1147.99 | 22.51 -> 13.17 | 24.22 -> 12.59 | 1 -> 0.88 |
| 3840x2160@1 | spin | 1312.7/1388.7 -> 472.4/1215.4 | 951 -> 488 | 1.4/2 -> 1.4/1217.2 | 1309.41/1327.68 -> 527.88/646.1 | 22.56 -> 7.55 | 24.22 -> 7.32 | 1 -> 0.88 |

## Quality controller

The controller measures idle RAF intervals during natural holds. When busy frames arrive at the same rate, there is no benefit to dropping quality. Without idle evidence, a steady 33 ms cadence starts a short trial. Each level skips one queued interval and measures the median of the next three. The fastest observed cadence wins, preferring more AA when gains are below 11%. Trials stop at 60 fps. A 60 fps start without an idle measurement gets a single lighter AA trial in case a 120 Hz screen can go faster.

When trials show no useful improvement the controller restores the original level. A stable choice lasts for at least a minute of moving time. Scheduled retries back off to two, four and then eight minutes. Three consecutive changed medians can reopen the decision sooner. The player and popup keep separate histories across moves and pauses. Pausing uses full AA independently of the selected moving level.

At 1180x820 @2 the RDL mask and edge passes measured the following sizes via WebGL viewport calls. The displayed crop stayed at 640x1268 throughout. Level 1 also reduces the outline search from six rings to four and omits the narrow-junction search. All levels retain the final smoothing filter.

| Level | Samples per axis | Mask size | Fewer mask pixels |
|---|---|---|---|
| 0 | 2 | 1320x2576 | 0% |
| 1 | 1.80 | 1188x2319 | 19% |
| 2 | 1.68 | 1109x2164 | 29% |
| 3 | 1.56 | 1030x2010 | 39% |
| 4 | 1.44 | 951x1855 | 48% |
| 5 | 1.32 | 872x1701 | 56% |

Short phone viewports start at 4 samples per axis. Only extreme overload above 80 ms through the AA trial permits a smaller presentation buffer at level 5 (88% per axis). No synchronous GPU readback is needed.

Run `node demo-3d/app-tests/pacing.cjs --sim` for the 20-second traces adapted from the supplied pace.cjs. Each uses eight seeds, +/-0.3 ms of jitter and two extra refresh intervals every 113 frames. These are assumed GPU costs in milliseconds. They do not predict the GPU time on an iPad. Below are first-seed results including the injected stalls. Changes count the initial trial. None of these traces changed levels after settling.

| Display | GPU costs by level | Level | Late fps | Settled ms | Changes |
|---|---|---|---|---|---|
| 30 | 4 | 0 | 29.4 | 833 | 6 |
| 60 | 6 | 0 | 59.0 | 117 | 2 |
| 120 | 4 | 0 | 118.0 | 25 | 0 |
| 120 | 10, 6 | 1 | 118.0 | 83 | 1 |
| 60 | 25, 12 | 1 | 59.0 | 167 | 1 |
| 60 | 32, 22, 18, 15, 14, 13 | 3 | 59.0 | 467 | 3 |
| 120 | 25, 12 | 1 | 59.5 | 142 | 1 |
| 60 | 60, 45, 40, 36, 32, 30 | 4 | 29.7 | 1100 | 6 |
| 60 | 17.2, 12 | 1 | 59.0 | 167 | 1 |
| 60 | 32, 29, 25, 22, 18, 15 | 5 | 58.8 | 733 | 5 |
| 120 | 33, 32, 30, 27, 22, 22 | 4 | 39.8 | 717 | 6 |
| 30 with idle samples | 4 | 0 | 29.4 | 100 | 0 |
| 60 with idle samples | 4 | 0 | 59.0 | 50 | 0 |
| 120 with idle samples | 4 | 0 | 118.0 | 25 | 0 |
| 60 with idle samples | 25, 12 | 1 | 59.0 | 167 | 1 |

## Additional checks from the earlier speed run

The first 4K run with 4x CPU throttling had a 55.6 ms playback p95. An isolated [repeat](repeat-4-3840.json) measured 6.9/7.1 ms playing and 7/13.9 ms spinning with 2 and 4 missed refreshes respectively. Both runs are retained. The cause of the outlier is uncertain.

The longer [software pressure check](software.json) exercises the extreme overload setting and verifies full size on pause. Software rendering is still too slow for fluid animation.

The [landscape repeat](repeat-1-1180.json) had three missed playback refreshes in 40 draws. A [12.5 second run](continuous-1180.json) on the RTX used the same landscape setup starting at frame 0. It called present on every browser tick without GPU queries, viewport counters or spin. Of 1,780 callbacks, 520 needed no redraw. The 1,253 intervals between consecutive active draws measured 6.9/7.0 ms and none exceeded 10.4 ms. Holds and the first redraw after a hold are outside that interval statistic.
