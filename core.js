'use strict';
const SG = (() => {
  function pair(a,b,mode='number'){
    const collator=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'});
    function group(files) {
      const groups=new Map();
      [...files].sort((x,y)=>collator.compare(x.name,y.name)).forEach((f,i)=>{
        const name=f.name.normalize('NFKC').replace(/\.[^.]*$/,'');
        const m=name.match(/(\d+)\D*$/);
        const id=mode==='order'?String(i+1):m?m[1].replace(/^0+(?=\d)/,''):name.toLowerCase();
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push(f);
      });
      return groups;
    }
    const left=group(a), right=group(b);
    return [...new Set([...left.keys(),...right.keys()])].sort(collator.compare).map(id=>{
      const x=left.get(id)||[],y=right.get(id)||[];
      return {id,x,y,problem:x.length>1||y.length>1?'页号重复':!x.length?'基准缺页':!y.length?'现场缺页':''};
    });
  }

  // RGB max-channel threshold, then suppress sparse changes in a 3x3 neighbourhood.
  function diff(a,b,w,h,threshold,noise){
    const mask=new Uint8Array(w*h), cells=new Map();
    const tile=24, cols=Math.ceil(w/tile);
    let changed=0;
    for(let i=0;i<mask.length;i++){
      const j=i*4;
      mask[i]=Math.max(Math.abs(a[j]-b[j]),Math.abs(a[j+1]-b[j+1]),Math.abs(a[j+2]-b[j+2]))>threshold;
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x;
      if(!mask[i])continue;
      if(noise){
        let count=0;
        for(let r=Math.max(0,y-1);r<=Math.min(h-1,y+1);r++)
          for(let c=Math.max(0,x-1);c<=Math.min(w-1,x+1);c++)count+=mask[r*w+c]>0;
        if(count<4)continue;
      }
      mask[i]=2;
      changed++;
      const key=Math.floor(y/tile)*cols+Math.floor(x/tile);
      if(!cells.has(key))cells.set(key,{x,y,r:x,b:y,n:0});
      const t=cells.get(key);
      t.x=Math.min(t.x,x);t.y=Math.min(t.y,y);t.r=Math.max(t.r,x);t.b=Math.max(t.b,y);t.n++;
    }
    // Connected tile components, prioritised by pixel count.
    const regions=[];
    while(cells.size){
      const first=cells.keys().next().value, box={...cells.get(first),n:0}, stack=[first];
      while(stack.length){
        const k=stack.pop(), t=cells.get(k);
        if(!t)continue;
        cells.delete(k);
        box.x=Math.min(box.x,t.x);box.y=Math.min(box.y,t.y);
        box.r=Math.max(box.r,t.r);box.b=Math.max(box.b,t.b);box.n+=t.n;
        for(let d=-1;d<=1;d++)for(let e=-1;e<=1;e++)
          if(k%cols+e>=0&&k%cols+e<cols)stack.push(k+d*cols+e);
      }
      regions.push(box);
    }
    return {regions:regions.sort((l,r)=>r.n-l.n),changed,mask};
  }
  function mixedOrigins(files){
    const ids=new Set();
    for(const f of files){
      const m=f.name.match(/^SG-([0-9a-f]{12})-[0-9]{4,}\.png$/i);
      if(m)ids.add(m[1].toLowerCase());
    }
    return ids.size>1;
  }
  return {pair,diff,mixedOrigins};
})();
if(typeof module!=='undefined')module.exports=SG;
