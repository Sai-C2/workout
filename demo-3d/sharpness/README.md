# Workout 5 sharpness checks

Open the PNGs at 100%. Each column is a crop from Chrome at the stated device scale. The old 2D, live 3D and new 3D use their own default cameras. The crop centres track a high-contrast detail near the shirt. Frame numbers identify sampled animation frames. Thumbnails use each clip's still frame. The iPad landscape folder also includes the complete exercise area at the beginning of the Romanian deadlift.

## RTX 4070 SUPER

ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 SUPER (0x00002783) Direct3D11 vs_5_0 ps_5_0, D3D11)

Each row uses the Romanian deadlift. Dimensions are device pixels. Camera includes empty space around the model. GL covers the tighter crop copied directly onto the presentation canvas. The AA column is the starting supersampling factor. The final column gives the smallest linear scale used while turning.

Times are median / p95 in milliseconds between animation frame timestamps that produced a new drawing. Each mode drops four warm-up draws and measures 32 intervals. The app limits normal playback to about 30 fps. Turning requests a new angle every animation frame. Home and thumbnail turns are programmatic stress tests. Thumbnail playback represents hover. Phone and tablet rows use desktop Chrome emulation. They measure draw cadence in Chrome. GPU execution time and physical iOS devices were outside this measurement.

| Viewport @ DPR | Place | Display = canvas | Camera | GL = displayed crop | AA per axis | Play ms | Spin ms | Min spin scale |
|---|---|---|---|---|---:|---:|---:|---:|
| 1180x820@2 | player | 2360x1640 | 1560x1268 | 768x1268 | 4 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 1180x820@2 | popup | 1920x852 | 1920x724 | 512x724 | 4 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 1180x820@2 | home | 2360x1640 | 1227x1104 | 768x1104 | 4 | 34.7 / 34.9 | 6.9 / 13.9 | 1 |
| 1180x820@2 | thumbnail | 540x406 | 540x406 | 256x406 | 4 | 34.7 / 34.9 | 7.0 / 7.0 | 1 |
| 390x844@3 | player | 1170x2532 | 1170x550 | 384x550 | 4 | 34.7 / 34.9 | 6.9 / 7.0 | 1 |
| 390x844@3 | popup | 1098x1164 | 1098x972 | 640x972 | 4 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 390x844@3 | home | 1170x2532 | 936x501 | 384x501 | 4 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 390x844@3 | thumbnail | 522x393 | 522x393 | 256x393 | 4 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 820x1180@2 | player | 1640x2360 | 1640x904 | 640x904 | 4 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 820x1180@2 | popup | 1544x1200 | 1544x1072 | 640x1072 | 4 | 34.7 / 34.9 | 6.9 / 7.0 | 1 |
| 820x1180@2 | home | 1640x2360 | 853x1824 | 853x1792 | 3 | 34.7 / 34.9 | 6.9 / 7.0 | 1 |
| 820x1180@2 | thumbnail | 492x368 | 492x368 | 256x368 | 4 | 34.7 / 34.8 | 6.9 / 7.1 | 1 |
| 1440x900@1.25 | player | 1800x1125 | 1300x892 | 640x892 | 4 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 1440x900@1.25 | popup | 1200x585 | 1200x505 | 384x505 | 4 | 34.7 / 34.8 | 6.9 / 7.1 | 1 |
| 1440x900@1.25 | home | 1800x1125 | 936x790 | 512x790 | 4 | 34.8 / 35.0 | 7.0 / 7.1 | 1 |
| 1440x900@1.25 | thumbnail | 369x276 | 369x276 | 256x276 | 4 | 34.7 / 35.0 | 6.9 / 7.2 | 1 |
| 2560x1440@1 | player | 2560x1440 | 2160x1254 | 768x1254 | 4 | 34.7 / 34.8 | 6.9 / 7.1 | 1 |
| 2560x1440@1 | popup | 960x600 | 960x536 | 384x536 | 4 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 2560x1440@1 | home | 2560x1440 | 1331x1172 | 768x1172 | 4 | 34.7 / 34.8 | 7.0 / 13.8 | 1 |
| 2560x1440@1 | thumbnail | 295x221 | 295x221 | 256x221 | 4 | 34.7 / 34.9 | 7.0 / 7.2 | 1 |
| 3840x2160@1 | player | 3840x2160 | 3440x1974 | 1280x1974 | 3 | 34.7 / 34.8 | 6.9 / 7.0 | 1 |
| 3840x2160@1 | popup | 960x600 | 960x536 | 384x536 | 4 | 34.7 / 34.8 | 6.9 / 7.1 | 1 |
| 3840x2160@1 | home | 3840x2160 | 1997x1892 | 1152x1892 | 3 | 34.7 / 34.9 | 7.0 / 7.0 | 1 |
| 3840x2160@1 | thumbnail | 295x221 | 295x221 | 256x221 | 4 | 34.7 / 34.8 | 6.9 / 7.1 | 1 |
| 2560x1440@1.5 | player | 3840x2160 | 3240x1881 | 1152x1881 | 3 | 34.7 / 34.8 | 6.9 / 7.1 | 1 |
| 2560x1440@1.5 | popup | 1440x900 | 1440x804 | 512x804 | 4 | 34.7 / 34.9 | 7.0 / 7.0 | 1 |
| 2560x1440@1.5 | home | 3840x2160 | 1997x1758 | 1152x1758 | 3 | 34.7 / 34.8 | 7.0 / 7.0 | 1 |
| 2560x1440@1.5 | thumbnail | 443x332 | 443x332 | 256x332 | 4 | 34.7 / 34.9 | 6.9 / 7.0 | 1 |

## Software stress test

ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)

The software test uses the same landscape player with ten intervals per mode after warm-up. It checks the return to native resolution after spinning stops.

| Viewport @ DPR | Place | Display = canvas | Camera | GL = displayed crop | AA per axis | Play ms | Spin ms | Min spin scale |
|---|---|---|---|---|---:|---:|---:|---:|
| 1180x820@2 | player | 2360x1640 | 1560x1268 | 768x1268 | 4 | 507.1 / 618.3 | 534.7 / 1041.8 | 0.76 |

## Reproduce

Run these from the repository root with the local Playwright and Chrome setup in app-tests. The benchmark should run without competing render jobs.

```
node demo-3d/app-tests/sharpness.cjs --proof
node demo-3d/app-tests/sharpness.cjs --bench
node demo-3d/app-tests/sharpness.cjs --slow
```
