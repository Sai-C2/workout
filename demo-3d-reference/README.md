# Reference for the 3D demos (not app code, never merge to main)

- `poses.py`, `fig.py`: source of the original flat drawings (key positions, limb lengths, which muscles light up).
- `2d-positions.txt`: joint positions read out of the animations in the live app, in cm, y up.
- `rig.js`, `moves.js`: an unfinished draft of every move in 3D (x forward, y up, z the person's right), with frame timings, captions and "Not this" mistakes. Never rendered or checked by eye. `node t1.js` lists known reach and floor problems. Treat as hints, not as correct form.
- `app-tests/`: browser tests of the app (paths inside are from another machine).
