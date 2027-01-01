// Regenerate the self-contained app with node demo-3d/build.cjs.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8').replaceAll('\r\n','\n').trimEnd();
const scripts=['clips.js','rig.js','moves.js','coach.js'].map(read).join('\n');
const hash=require('node:crypto').createHash('sha256').update(scripts).digest('hex');
async function posters(){
  const {requireLaunch,scratch}=require('./app-tests/local.cjs');
  const {chromium}=require(path.join(scratch,'node_modules/playwright-core'));
  const b=await chromium.launch(requireLaunch());
  try{
    const page=await b.newPage();
    await page.goto(pathToFileURL(path.join(__dirname,'look/index-demo.html')).href+'?proof');
    const atlas=await page.evaluate(()=>{
      const keys=Object.keys(clips),out=document.createElement('canvas'),x=out.getContext('2d');
      const w=192,h=144;
      out.width=8*w;out.height=Math.ceil(keys.length/8)*h;
      canvas.width=2*w;canvas.height=2*h;
      keys.forEach((id,i)=>{
        coach.draw(clips[id].i,undefined,undefined,id);
        x.drawImage(canvas,i%8*w,Math.floor(i/8)*h,w,h);
      });
      if(CoachRig.faults.length)throw Error(CoachRig.faults.join());
      return {keys,w,h,url:out.toDataURL('image/webp',.79)};
    });
    assert(atlas.url.startsWith('data:image/webp'));
    return {hash,...atlas};
  }finally{await b.close()}
}
(async()=>{
 const html=read('../index.html'),block=/<!-- coach:start -->[^]*?<!-- coach:end -->/;
 const check=process.argv.includes('--check');
 const old=html.match(/id="coach-stills">(.+?)<\/script>/);
 const stills=old&&JSON.parse(old[1]);
 if(check)assert.equal(stills?.hash,hash,'Stale poster source');
 const data=stills?.hash===hash&&!process.argv.includes('--posters')?stills:await posters();
 const app=html.replace(block,()=>[
   '<!-- coach:start -->','<script type="application/json" id="coach-stills">'+JSON.stringify(data)+'</script>',
   '<script id="coach-runtime">','try {',scripts,'} catch {}','</script>',
   '<script id="coach-ui">',read('stage.js'),'</script>','<!-- coach:end -->'
 ].join('\n'));
 assert(app.includes('id="coach-runtime"'));
 if(check)assert(app===html,'Run node demo-3d/build.cjs');
 else fs.writeFileSync(path.join(__dirname,'../index.html'),app+'\n');
 console.log(Buffer.byteLength(app)+1,'bytes, including',data.url.length,'poster characters');
})();
