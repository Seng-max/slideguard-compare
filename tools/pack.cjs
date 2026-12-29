// Standalone build: no bundler or third-party package required.
const {readFileSync,writeFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {createHash}=require('node:crypto');
const read=name=>readFileSync(resolve(__dirname,'..',name),'utf8').replace(/\r\n/g,'\n');
let html=read('index.html').replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>');
const hashes=[];
for(const name of ['core.js','app.js']){
  const js=read(name);
  if(/<\/script/i.test(js))throw new Error('Unsafe script terminator');
  const tag='<script src="'+name+'"></script>';
  if(!html.includes(tag))throw new Error('Missing '+tag);
  hashes.push("'sha256-"+createHash('sha256').update(js).digest('base64')+"'");
  html=html.replace(tag,()=>'<script>'+js+'</script>');
}
html=html.replace("script-src 'self'","script-src "+hashes.join(' '));
writeFileSync(process.argv[2]||'SlideGuard.html',html);
