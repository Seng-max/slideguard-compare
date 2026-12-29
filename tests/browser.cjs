// Optional browser integration test. Run with playwright available on NODE_PATH.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const fs=require('node:fs/promises');

(async()=>{
 const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'});
 const errors=[];
 try{
  const page=await browser.newPage({viewport:{width:1366,height:912}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  await page.goto(pathToFileURL(process.env.APP_FILE?resolve(process.env.APP_FILE):resolve(__dirname,'../index.html')).href);
  const finish=()=>page.waitForFunction(()=>document.getElementById('notice').textContent.startsWith('已完成'));
  await finish();
  assert.match(await page.innerText('#summary'),/5 组 · 2 待查/);
  await page.waitForSelector('.heat canvas');
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE,fullPage:true});
  await page.click('#inspect');
  assert(await page.isVisible('#magnify'));
  assert.equal(await page.locator('.crops canvas').count(),3);
  const before=await page.innerText('#point');
  await page.keyboard.press('ArrowRight');
  assert.notEqual(await page.innerText('#point'),before);
  await page.locator('#zoomLevel').press('End');
  assert.equal(await page.innerText('#factor'),'8×');
  const box=await page.locator('#locator').boundingBox();
  await page.mouse.move(box.x+5,box.y+5);await page.mouse.down();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.up();
  assert.match(await page.innerText('#point'),/^x 6\d\d/);
  await page.keyboard.press('Escape');
  assert(!await page.isVisible('#magnify'));
  await page.click('[data-view=swipe]');await page.waitForSelector('.slider');
  await page.locator('.slider').press('ArrowRight');
  assert.equal(await page.inputValue('.slider'),'51');
  await page.click('[data-view=pair]');await page.waitForSelector('.pair canvas');
  assert.equal(await page.locator('.pair canvas').count(),2);
  await page.check('#filter');assert.equal(await page.locator('#pages button').count(),2);
  await page.fill('#memo','first <script>bad()</script>');
  await page.selectOption('#decision','需修改');
  assert.equal(await page.locator('#pages button').count(),1);
  assert.match(await page.innerText('#heading'),/第 1 页/);
  await page.fill('#memo','first <script>bad()</script> & after decision');
  const download=page.waitForEvent('download');
  await page.click('#export');
  const html=await fs.readFile(await (await download).path(),'utf-8');
  assert(html.includes('&lt;script&gt;bad()&lt;/script&gt;')&&!html.includes('<script>'));
  assert.equal((html.match(/data:image\/jpeg/g)||[]).length,6);
  const make=async(name,w,h,colour='red')=>{
    const mimeType=name.endsWith('jpg')?'image/jpeg':'image/png';
    const b64=await page.evaluate(({w,h,mimeType,colour})=>{
      const c=document.createElement('canvas');c.width=w;c.height=h;
      const ctx=c.getContext('2d');ctx.fillStyle=colour;ctx.fillRect(0,0,w,h);
      return c.toDataURL(mimeType).split(',')[1];
    },{w,h,mimeType,colour});
    return {name,mimeType,buffer:Buffer.from(b64,'base64')};
  };
  page.on('dialog',dialog=>dialog.accept());
  const left=[await make('幻灯片1.png',800,400),await make('幻灯片2.png',800,400),
   await make('幻灯片3.png',100,100),await make('幻灯片4.png',100,100),
   await make('幻灯片5.png',100,100),await make('幻灯片05.png',100,100),await make('幻灯片6.png',100,100)];
  const right=[await make('Slide1.jpg',400,200),await make('Slide2.png',400,200,'blue'),
   await make('Slide3.png',100,200),await make('Slide5.png',100,100),
   {name:'Slide6.png',mimeType:'image/png',buffer:Buffer.from('broken')}];
  await page.setInputFiles('#left input',left);
  assert(await page.isDisabled('#export'));
  await page.setInputFiles('#right input',right);await finish();
  assert.deepEqual(await page.locator('#pages small').allTextContents(),
   ['无显著差异','100.00% 差异','比例变化 · 无显著差异','现场缺页','页号重复','图片读取失败或尺寸过大']);
  await page.locator('#pages button').nth(3).click();
  assert(await page.isDisabled('#inspect'));
  await page.locator('#pages button').nth(1).click();
  await page.click('#inspect');
  const rgb=await page.evaluate(()=>[...document.querySelectorAll('.crops canvas')].map(c=>[...c.getContext('2d').getImageData(0,0,1,1).data].slice(0,3)));
  assert.deepEqual(rgb,[[255,0,0],[0,0,255],[239,49,42]]);
  await page.click('#zoomClose');
  for(const width of [1440,768,390,320]){
    await page.setViewportSize({width,height:844});
    await page.click('#inspect');
    assert(await page.evaluate(()=>{const d=document.getElementById('magnify');return d.scrollWidth<=d.clientWidth}));
    await page.click('#zoomClose');
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow at '+width);
  }
  assert(!await page.isVisible('#origin'));
  const phone=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
  await phone.goto(page.url());
  await phone.tap('#inspect');
  const start=await phone.innerText('#point');
  await phone.tap('#locator');
  assert.notEqual(await phone.innerText('#point'),start);
  await phone.tap('#zoomClose');await phone.close();
  const sourceImage=id=>make('SG-'+id+'-0001.png',128,72);
  await page.setInputFiles('#left input',await sourceImage('0123456789ab'));
  await page.setInputFiles('#right input',await sourceImage('abcdef012345'));await finish();
  assert(await page.isVisible('#origin'));
  const proof=page.waitForEvent('download');
  await page.click('#export');
  assert((await fs.readFile(await (await proof).path(),'utf-8')).includes('检测到不同源文件'));
  await page.setInputFiles('#right input',await sourceImage('0123456789AB'));await finish();
  assert(!await page.isVisible('#origin'));
  assert.deepEqual(errors,[]);
  console.log('Browser: demo, real files, export, alignment, controls, responsive layout OK');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
