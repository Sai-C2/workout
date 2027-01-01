// Run from any directory with Node. No packages or system Python required.
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join, resolve} from 'node:path';
import {copyFileSync, mkdirSync, readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('.', import.meta.url));
const scratch = resolve(root, '../../workout-3d-tools');
const tmp = join(scratch, 'tmp');
const blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe';
const data = join(scratch, 'coach.json.gz');
const args = process.argv.slice(2);
mkdirSync(tmp, {recursive:true});
mkdirSync(join(root, 'sheets'), {recursive:true});

function run(script, ...flags) {
  return new Promise((ok, fail) => {
    const child = spawn(blender, ['--background','--factory-startup','-t','3',
      '--python-exit-code','1','--python',join(root, script),'--',...flags], {
      cwd:scratch, windowsHide:true, stdio:'inherit',
      env:{...process.env, TEMP:tmp, TMP:tmp}
    });
    child.on('error', fail);
    child.on('exit', code => code === 0 ? ok() : fail(new Error(script + ' exited ' + code)));
  });
}

function verifyExport() {
  const d = JSON.parse(gunzipSync(readFileSync(data)));
  const html = readFileSync(resolve(root,'../index.html'),'utf8');
  const source = JSON.parse(html.split('id="plan-data">')[1].split('</script>')[0]);
  assert.equal(d.fps,15);
  for (const [id,c] of Object.entries(d.clips)) {
    const original = source.fig.clips[id];
    assert.equal(c.n,original.n);
    assert.deepEqual(c.cap,original.cap);
    assert.deepEqual(c.tips,source.tips[id].t);
    assert.equal(c.thumbnail,original.i);
    for (const [bone,key] of Object.entries(c.parts)) {
      const mesh = d.meshes[key], track = c.tracks[bone];
      assert.ok(track.length === 1 || track.length === c.n);
      assert.deepEqual(track[0],track.at(-1));
      assert.equal(mesh.c.length,mesh.f.length);
      assert.ok(mesh.f.every(f => f.length>=3 && f.every(i => mesh.p[i])));
      for (let i=0; i<track.length; i++) {
        assert.ok(Math.abs(Math.hypot(...track[i].slice(3))-32767)<1);
        if (i) assert.ok(track[i].slice(3).reduce((a,x,j) => a+x*track[i-1][j+3],0)>0);
      }
    }
  }
  return Object.keys(d.clips);
}

await run('build.py','--out',data,'--blends',scratch);
const rendering = run('render.py',data);
const ids = verifyExport();
await rendering;
for (const id of ids) {
  const png = readFileSync(join(root,'sheets',id+'.png'));
  assert.equal(png.readUInt32BE(16),1120);
  assert.ok(png.readUInt32BE(20)>1500);
}
if (args.includes('--angles')) await run('render.py',data,...ids,'--angles');
copyFileSync(data, join(root,'coach.json.gz'));
console.log('Checked',ids.join(', '));
