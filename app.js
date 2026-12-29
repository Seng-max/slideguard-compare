'use strict';
const $=id=>document.getElementById(id);
const element=(tag,text)=>{const node=document.createElement(tag);if(text!=null)node.textContent=text;return node};
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
function canvas(w,h){
  const c=element('canvas');c.width=w;c.height=h;return c;
}
function scale(img,w,h){
  const c=canvas(w,h),ctx=c.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,w,h);ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,0,0,w,h);return c;
}
function sample(page,test){
  const c=canvas(1280,720),ctx=c.getContext('2d');
  function rect(x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
  function text(str,x,y,size,col='#14443e',bold=false){
    ctx.font=(bold?'bold ':'')+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
    ctx.fillStyle=col;ctx.fillText(str,x,y)
  }
  const dark='#14443e', sage='#82b4a3', white='#fbf6e8',orange='#e9814f';
  rect(0,0,1280,720,white);
  text('FIELD NOTES    /    0'+page,64,78,27,dark,true);
  text('海岸观察计划',1005,78,26);
  rect(64,107,1152,2,dark);
  const title=['山海之间','风与潮汐','迁徙路径','海岸色谱','下一站'][page-1];
  const subtitle=['沿着海岸，寻找夏日的痕迹','观察潮水涨落的节律','候鸟停靠的三个地点','从日出到日落的色彩','走过一段新的海岸线'][page-1];
  text(title,62,322,92,dark,true);
  text(subtitle,66,test&&page===1?448:398,33);
  rect(66,565,74,9,orange);
  text('COASTAL STUDIES     —     VOL. 01',66,625,22);
  ctx.save();ctx.beginPath();ctx.rect(655,151,560,504);ctx.clip();
  rect(655,151,560,504,['#c4e1d8','#edbe91','#dadab5','#ffcf9f','#b0d6de'][page-1]);
  if(!(test&&page===3)){
    ctx.fillStyle=page===2?white:orange;ctx.beginPath();
    ctx.arc(845+page*32,297,88,0,7);ctx.fill();
  }
  for(let k=0;k<3;k++){
    ctx.fillStyle=[sage,'#308777',dark][k];ctx.beginPath();ctx.moveTo(650,660);
    for(let x=650;x<=1220;x+=2)
      ctx.lineTo(x,392+k*76+Math.sin(x/120+2*k+page)*67+Math.sin(x/31+page)*8);
    ctx.lineTo(1220,660);ctx.fill();
  }
  ctx.restore();
  return c;
}
const demoFiles=t=>[1,2,3,4,5].map(n=>({name:(t?'Slide':'幻灯片')+n+'.png',sample:n,test:t}));
async function decode(file){
  if(file.sample)return sample(file.sample,file.test);
  const sig=new Uint8Array(await file.slice(0,8).arrayBuffer());
  if(!([137,80,78,71,13,10,26,10].every((v,i)=>sig[i]===v)||
      (sig[0]===255&&sig[1]===216&&sig[2]===255)))throw Error('仅支持 PNG 和 JPEG');
  const url=URL.createObjectURL(file);
  try{
    const img=new Image();img.src=url;await img.decode();
    if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>50000000)throw Error('图片超过 5000 万像素');
    return img;
  }finally{URL.revokeObjectURL(url)}
}
let sources=[[],[]],isDemo=false,rows=[],selected=null,view='heat',generation=0,revision=0,busy=false;
let config;
function percent(r){return r.changed&&r.changed/r.total<0.0001?'<0.01%':(100*r.changed/r.total).toFixed(2)+'%'}
function summary(r){
  if(r.problem)return r.problem;
  if(!r.done)return '待分析';
  return (r.ratio?'比例变化 · ':'')+(r.changed?percent(r)+' 差异':'无显著差异');
}
const pending=r=>!!(r.problem||r.changed||r.ratio)&&r.decision==='未复核';
const names=list=>list.map(f=>f.name).join('、')||'缺页';
async function analyse(r,settings){
  const a=await decode(r.x[0]),b=await decode(r.y[0]);
  const ar=a.width/a.height,br=b.width/b.height;
  const factor=Math.min(1,1440/Math.max(a.width,a.height),b.width/a.width,b.height/a.height);
  const w=Math.max(1,Math.round(a.width*factor)),h=Math.max(1,Math.round(a.height*factor));
  const ca=scale(a,w,h),cb=scale(b,w,h);
  const pixels=c=>c.getContext('2d').getImageData(0,0,w,h);
  const result=SG.diff(pixels(ca).data,pixels(cb).data,w,h,settings.threshold,settings.noise);
  const heat=canvas(w,h),ctx=heat.getContext('2d'),im=pixels(cb);
  for(let i=0;i<result.mask.length;i++){
    const j=4*i;
    if(result.mask[i]===2){im.data[j]=239;im.data[j+1]=49;im.data[j+2]=42}
    else for(let k=0;k<3;k++)im.data[j+k]=im.data[j+k]*.7+255*.3;
  }
  ctx.putImageData(im,0,0);ctx.strokeStyle='#aa1714';ctx.lineWidth=Math.max(1,w/520);
  for(const box of result.regions.slice(0,6)){
    ctx.strokeRect(box.x-4,box.y-4,box.r-box.x+9,box.b-box.y+9);
  }
  const info={changed:result.changed,total:w*h,regions:result.regions.length,ratio:Math.abs(ar/br-1)>.005,
    size:a.width+'×'+a.height+' / '+b.width+'×'+b.height+' → '+w+'×'+h};
  return {ca,cb,heat,info,focus:result.regions[0]};
}
function thumb(c,limit){
  const k=Math.min(1,limit/Math.max(c.width,c.height));
  return scale(c,Math.max(1,Math.round(c.width*k)),Math.max(1,Math.round(c.height*k))).toDataURL('image/jpeg',.86)
}
function list(){
  $('summary').textContent=rows.length+' 组 · '+rows.filter(pending).length+' 待查 · '+rows.filter(r=>r.decision==='需修改').length+' 需修改';
  const frag=document.createDocumentFragment();
  for(const r of rows){
    if($('filter').checked&&!pending(r))continue;
    const btn=element('button'),img=element(r.preview?'img':'div');
    if(r.preview){img.src=r.preview;img.alt=''}
    img.className='thumb';
    const label=element('span'),state=element('small',r.decision==='未复核'?summary(r):r.decision);
    state.className=pending(r)||r.decision==='需修改'?'warn':'good';
    label.append(element('strong','第 '+r.id+' 页'),state);btn.append(img,label);
    btn.setAttribute('aria-current',String(selected===r));btn.onclick=()=>select(r);
    frag.append(btn);
  }
  if(!frag.childNodes.length)frag.append(element('p','没有待查页面'));
  $('pages').replaceChildren(frag);
}
function figure(label,c){
  const f=element('figure'),cap=element('figcaption',label);cap.title=label;
  f.append(cap,c);return f;
}
async function select(r){
  selected=r;const version=++revision;
  if($('magnify').open)$('magnify').close();
  $('inspect').disabled=true;$('inspect').onclick=null;
  list();
  $('heading').textContent=r?'第 '+r.id+' 页':'等待导入';
  $('decision').value=r?.decision||'未复核';$('memo').value=r?.memo||'';
  $('decision').disabled=$('memo').disabled=!r||busy;
  $('decision').options[1].disabled=!!r?.problem;
  const scene=$('scene');scene.className='';scene.replaceChildren();
  $('metric').textContent=r?summary(r):'请选择两组图片';
  $('metric').className=r&&(r.problem||r.changed||r.ratio)?'warn':'good';
  $('detail').textContent=r?.size?r.size+' · '+r.regions+' 处区域'+(r.ratio?' · 宽高比不同，已拉伸校正，请复核':''):'';
  if(!r){
    const filtered=rows.length&&$('filter').checked;
    if(filtered)$('metric').textContent='当前没有待查页面';
    scene.textContent=filtered?'取消勾选「仅待查」查看所有页面。':'请选择 A 和 B 两侧导出图，或载入示例。';return
  }
  if(r.problem){
    scene.append(element('p','A：'+names(r.x)),element('p','B：'+names(r.y)));
    for(const file of [r.x[0],r.y[0]])if(file){
      try{const img=await decode(file);if(version!==revision)return;
        const k=Math.min(1,660/Math.max(img.width,img.height));
        scene.append(figure(file.name,scale(img,Math.max(1,Math.round(img.width*k)),Math.max(1,Math.round(img.height*k)))))
      }catch{}
    }
    return;
  }
  if(!r.done){scene.textContent='正在处理…';return}
  try{
    const {ca,cb,heat,focus}=await analyse(r,config);
    if(version!==revision)return;
    $('inspect').disabled=false;
    $('inspect').onclick=()=>magnify(r.id,[ca,cb,heat],focus);
    scene.className=view;
    const a='A · '+r.x[0].name,b='B · '+r.y[0].name;
    if(view==='pair'){scene.append(figure(a,ca),figure(b,cb));return}
    const stage=element('div');stage.className='stage';
    stage.style.maxWidth=(ca.width/ca.height*45)+'vh';
    if(view==='heat'){stage.append(heat);scene.append(figure('红色为变动像素 · '+a+'  /  '+b,stage));return}
    const slider=element('input');slider.type='range';slider.className='slider';slider.value=50;
    slider.setAttribute('aria-label','左右拖动比较 A 与 B');
    slider.oninput=()=>stage.style.setProperty('--pos',slider.value+'%');slider.oninput();
    cb.className='overlay';stage.append(ca,cb,element('i'),slider);
    scene.append(figure('左 '+a+'  /  右 '+b,stage));
  }catch{if(version===revision)scene.textContent='图片读取失败，请重新导入。'}
}
function lock(value){
  busy=value;$('export').disabled=value||!rows.length;
  $('decision').disabled=$('memo').disabled=value||!selected;
}
async function scan(){
  const id=++generation;
  config={mode:$('mode').value,threshold:+$('threshold').value,noise:$('noise').checked};
  $('badge').hidden=!isDemo;$('filter').checked=false;
  $('origin').hidden=!SG.mixedOrigins(sources.flat());
  ['left','right'].forEach((k,i)=>{
    $(k).querySelector('small').textContent=sources[i].length?sources[i].length+' 张 · '+(isDemo?'示例':'已选择'):'支持拖入多张';
  });
  rows=sources.every(s=>s.length)?SG.pair(...sources,config.mode):[];
  rows.forEach(r=>Object.assign(r,{decision:'未复核',memo:''}));
  lock(true);select(null);
  if(!rows.length){$('notice').textContent='请补齐另一侧图片';lock(false);return}
  for(const [i,r] of rows.entries()){
    if(id!==generation)return;
    $('notice').textContent='正在比对 '+(i+1)+' / '+rows.length;
    if(!r.problem){
      try{
        const result=await analyse(r,config);
        if(id!==generation)return;
        Object.assign(r,result.info,{preview:thumb(result.ca,144)});
      }catch{r.problem='图片读取失败或尺寸过大'}
    }
    r.done=true;
    if(id!==generation)return;
    if(!i)select(r);else if(selected===r)select(r);
    if(i%10===0)list();
    await pause();
  }
  if(id!==generation)return;
  lock(false);list();$('notice').textContent='已完成 · '+rows.length+' 组';
  if($('filter').checked&&!selected)select(rows.find(pending));
}
function confirmReset(){
  return !rows.some(r=>r.memo||r.decision!=='未复核')||confirm('重新分析将清除复核结果和备注，继续吗？');
}
function loadDemo(){if(confirmReset()){isDemo=true;sources=[demoFiles(false),demoFiles(true)];scan()}}
['left','right'].forEach((k,i)=>{
  const slot=$(k),input=slot.querySelector('input');
  function choose(files){
    if(!files.length)return;
    if(files.length>300||files.some(f=>!/\.(png|jpe?g)$/i.test(f.name))){alert('每侧请选择 1–300 张 PNG / JPG 图片。');return}
    if(!confirmReset())return;
    if(isDemo)sources=[[],[]];
    isDemo=false;sources[i]=files;scan();
  }
  slot.querySelector('button').onclick=()=>input.click();
  input.onchange=()=>{choose([...input.files]);input.value=''};
  slot.ondragover=e=>{e.preventDefault();slot.classList.add('over')};
  slot.ondragleave=()=>slot.classList.remove('over');
  slot.ondrop=e=>{e.preventDefault();slot.classList.remove('over');choose([...e.dataTransfer.files])};
});
window.ondragover=window.ondrop=e=>e.preventDefault();
$('demo').onclick=loadDemo;
$('guide').onclick=()=>$('help').showModal();$('close').onclick=()=>$('help').close();
$('threshold').oninput=()=>$('level').textContent=$('threshold').value;
for(const key of ['threshold','mode','noise'])$(key).onchange=()=>{
  if(confirmReset())scan();else{
    $('threshold').value=config.threshold;$('threshold').oninput();
    $('noise').checked=config.noise;$('mode').value=config.mode;
  }
};

// The inspection lenses share an integer sample grid. Never resample one side independently.
function magnify(id,sources,focus){
  const dialog=$('magnify'), locator=$('locator'), heat=sources[2], level=$('zoomLevel');
  const panels=[$('cropA'),$('cropB'),$('cropHeat')];
  const {width:w,height:h}=heat;
  let x=focus?(focus.x+focus.r)/2:w/2,y=focus?(focus.y+focus.b)/2:h/2;
  $('zoomTitle').textContent='局部放大 · 第 '+id+' 页';
  locator.width=w;locator.height=h;
  const ctx=locator.getContext('2d');
  function paint(){
    if(!dialog.open)return;
    const factor=+level.value;
    x=Math.min(w-1,Math.max(0,Math.round(x)));
    y=Math.min(h-1,Math.max(0,Math.round(y)));
    const cw=Math.max(1,Math.floor(panels[0].clientWidth/factor));
    const ch=Math.max(1,Math.floor(panels[0].clientHeight/factor));
    const sx=Math.max(0,Math.min(w-cw,x-Math.floor(cw/2)));
    const sy=Math.max(0,Math.min(h-ch,y-Math.floor(ch/2)));
    x=Math.min(w-1,sx+Math.floor(cw/2));y=Math.min(h-1,sy+Math.floor(ch/2));
    $('factor').textContent=factor+'×';
    $('point').textContent='x '+sx+' · y '+sy;
    ctx.drawImage(heat,0,0);
    ctx.fillStyle='rgba(9,36,34,.42)';
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(sx,sy,cw,ch);ctx.fill('evenodd');
    const unit=w/Math.max(1,locator.clientWidth);
    for(const [color,size] of [['white',4],['#006752',2]]){
      ctx.strokeStyle=color;ctx.lineWidth=size*unit;ctx.strokeRect(sx,sy,cw,ch);
    }
    panels.forEach((panel,i)=>{
      panel.width=cw;panel.height=ch;
      panel.getContext('2d').drawImage(sources[i],-sx,-sy);
    });
  }
  function move(e){
    const box=locator.getBoundingClientRect();
    x=(e.clientX-box.left)/box.width*w;
    y=(e.clientY-box.top)/box.height*h;
    paint();
  }
  locator.onpointerdown=e=>{
    locator.focus({preventScroll:true});locator.setPointerCapture(e.pointerId);move(e);
  };
  locator.onpointermove=e=>{if(locator.hasPointerCapture(e.pointerId))move(e)};
  locator.onkeydown=e=>{
    const step=e.shiftKey?24:1;
    switch(e.key){
      case 'Home':x=w/2;y=h/2;break;
      case 'ArrowUp':y-=step;break;
      case 'ArrowDown':y+=step;break;
      case 'ArrowLeft':x-=step;break;
      case 'ArrowRight':x+=step;break;
      default:return;
    }
    e.preventDefault();paint();
  };
  level.oninput=paint;
  $('zoomClose').onclick=()=>dialog.close();
  const observer=new ResizeObserver(paint);
  dialog.onclose=()=>{
    observer.disconnect();locator.onpointerdown=locator.onpointermove=locator.onkeydown=level.oninput=null;
    dialog.onclose=null;
  };
  dialog.showModal();
  // A text shift can leave empty space between the two changed baselines.
  // On small screens start near the first changed line instead of in the gap.
  const cropHeight=panels[0].clientHeight/Number(level.value);
  if(focus&&focus.b-focus.y>cropHeight)y=focus.y+cropHeight*.4;
  locator.focus({preventScroll:true});paint();observer.observe(panels[0]);
}
function activate(mode){
  view=mode;
  document.querySelectorAll('[data-view]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view===mode)));
  select(selected);
}
document.querySelectorAll('[data-view]').forEach(btn=>btn.onclick=()=>activate(btn.dataset.view));
$('filter').onchange=()=>{if($('filter').checked)select(rows.find(pending));else select(selected||rows[0])};
$('decision').onchange=()=>{
  if(!selected)return;
  selected.decision=$('decision').value;
  list();
};
$('memo').oninput=()=>{if(selected)selected.memo=$('memo').value};
activate('heat');loadDemo();

// Build a script-free report; untrusted filenames and notes are inserted as text.
$('export').onclick=async()=>{
  if(busy||!rows.length)return;
  const id=generation,button=$('export');
  lock(true);
  const controls=[...document.querySelectorAll('.settings input,.settings select,.slot button,#demo')];
  controls.forEach(node=>node.disabled=true);
  const content=element('main');
  content.append(element('h1','SlideGuard · 放映前校样'+(isDemo?'（示例）':'')),
    element('p',new Date().toLocaleString('zh-CN')+' · '+$('summary').textContent+' · 人工通过 '+rows.filter(r=>r.decision==='通过').length+' 组'),
    element('p','配对：'+$('mode').selectedOptions[0].textContent+' · 色差容差 '+config.threshold+' · 散点过滤 '+(config.noise?'开':'关')),
    element('p','A 基准图 / B 现场图 / 红色热图。证据图片为有损缩略图。比例来自缩放后的像素，不是错误概率；缺页、冲突与读取失败需人工处理。'));
  if(!$('origin').hidden)content.append(element('b',$('origin').textContent));
  try{
    for(const [i,r] of rows.entries()){
      button.textContent=(i+1)+' / '+rows.length;
      const part=element('article');
      part.append(element('h2','第 '+r.id+' 页 · '+summary(r)+' · '+r.decision),
        element('p','A：'+names(r.x)),element('p','B：'+names(r.y)));
      if(r.memo)part.append(element('b','备注：'+r.memo));
      if(!r.problem&&(r.changed||r.ratio||r.decision==='需修改')){
        const {ca,cb,heat}=await analyse(r,config);
        part.append(element('p',r.size+' · '+r.regions+' 处区域'));
        const strip=element('div');
        for(const [label,c] of [['A 基准图',ca],['B 现场图',cb],['差异热图',heat]]){
          const img=element('img');img.src=thumb(c,640);img.alt=label;
          strip.append(figure(label,img));
        }
        part.append(strip);
      }
      content.append(part);await pause();
      if(id!==generation)return;
    }
    const html='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SlideGuard 校样报告</title><style>body{font:15px/1.6 system-ui,sans-serif;color:#173731;margin:3% auto;max-width:1200px;padding:15px;overflow-wrap:anywhere}article{border-top:1px solid #aaa;break-inside:avoid;margin-top:20px}div{display:grid;gap:12px;grid-template-columns:repeat(3,1fr)}img{width:100%}figure{margin:0;min-width:0}p{margin:6px 0}b{color:#9c3617}h2{font-size:19px}@media screen and (max-width:680px){div{display:block}}</style>'+content.outerHTML+'</html>';
    const link=element('a'),url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
    link.href=url;link.download='SlideGuard-'+new Date().toISOString().slice(0,10)+'.html';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }catch{alert('导出失败。请确认原图仍然可读，或减少一次处理的图片数量。')}
  finally{
    controls.forEach(node=>node.disabled=false);
    button.textContent='导出报告 ↓';if(id===generation)lock(false)
  }
};
