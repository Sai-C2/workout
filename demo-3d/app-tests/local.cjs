const path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process');
const scratch=path.resolve(__dirname,'../../../workout-3d-tools'),repo=path.resolve(__dirname,'../..');
const [width,height]=(process.env.VP||'390x844').split('x').map(Number);
exports.vpDefault={width,height};
exports.scratch=scratch;
exports.base=path.join(scratch,'base723');
exports.root=process.env.BASE?exports.base:repo;
exports.output=path.join(scratch,(process.env.BASE?'baseline':'current')+'-'+width)+'/';
fs.mkdirSync(exports.output,{recursive:true});
process.env.TEMP=process.env.TMP=path.join(scratch,'tmp');
exports.requireLaunch=()=>({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',
 args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1','--disable-background-networking']});
exports.fixture=(hash)=>{
 const file=path.join(scratch,hash+'.html');
 fs.writeFileSync(file,cp.execFileSync('git',['show',hash+':index.html'],{cwd:repo,maxBuffer:4000000}));
 return file;
};
