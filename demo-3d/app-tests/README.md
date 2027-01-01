# Local workout regression tests

Run from the repository root with Node, the sibling workout-3d-tools installation of playwright-core and desktop Chrome. The browser uses a temporary profile, local origins and synthetic workout data. Sync tests intercept the API and run the repository's worker with fake storage. Chrome's resolver excludes external hosts.

## Prepare the baseline

```powershell
$tools = '..\workout-3d-tools'
$env:TEMP = $env:TMP = "$((Resolve-Path $tools).Path)\tmp"
git archive --format=zip -o "$tools\base723.zip" 723b4f2 index.html sw.js icon-180.png icon-192.png icon-512.png manifest.webmanifest
Expand-Archive "$tools\base723.zip" "$tools\base723" -Force
```

The start-date suite also reads two historical pages from Git. The timer-heavy migration tests suppress the continuous drawing loop during virtual clock advances. The layout checks in test.js wait for actual CSS transitions independently of the virtual clock.

## Run

```powershell
$env:VP = '390x844'
$env:BASE = '1'
node demo-3d/app-tests/test.js
node demo-3d/app-tests/start.mjs
node demo-3d/app-tests/sync.mjs
node demo-3d/app-tests/sw.mjs
```

Unset BASE and repeat for the current app. Use VP values 1180x820, 390x844, 820x1180 and 1440x900. Set SHIFT to different offsets such as 10, 20 and 30 for simultaneous runs of the same suite. The service worker simulation is independent of viewport size.

```powershell
Remove-Item Env:BASE -ErrorAction SilentlyContinue
node demo-3d/app-tests/coach.cjs
node demo-3d/app-tests/coach.cjs --rollback
```

The first command checks both presentation surfaces and writes screenshots to the sibling current-WIDTH directory. Use --shots for screenshots alone. The rollback command changes the files served on the same local origin while keeping browser storage and the real service worker alive.

## Contours and native resolution

Run `node demo-3d/app-tests/smooth.cjs --crops` to check isolated shirt and sleeve silhouettes and write full-resolution joint crops to the scratch directory. The test measures local deviations from cubic interpolation on both sides of the projected profile. It excludes occlusions and deliberate corners at hems. Inspect the joint crops separately for blend and seam defects.

See [sharpness](../sharpness/README.md) for pixel comparisons and benchmarks. Run the benchmarks without other render jobs.

## Ship

Only index.html and sw.js need deployment. The coach block includes the runtime, the UI in stage.js and a WebP poster atlas. The surrounding app owns the basic poster fallback. Run `node demo-3d/build.cjs` after edits and `node demo-3d/build.cjs --check` to check the embedded sources. A changed renderer regenerates the posters automatically. Use --posters to force regeneration. The archived 2D metadata comparison uses 723b4f2 via git show.

