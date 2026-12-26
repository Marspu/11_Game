/* All scene photos are local and loading failure preserves the original scenery. */
const filmAtlases=[new Image(),new Image()];
filmAtlases[0].src="../assets/real-atlas-0.svg";
filmAtlases[1].src="../assets/real-atlas-1.svg";
function filmScene(ctx,atlas,tile,w,h,omitCat=false){
  let im=filmAtlases[atlas];if(!im.complete||!im.naturalWidth||!im.naturalHeight)return false;
  const tw=im.naturalWidth/4,th=im.naturalHeight/4;
  let sx=(tile%4)*tw+1,sy=Math.floor(tile/4)*th+1,sw=tw-2,sh=th-2;
  if(omitCat&&atlas===0)sh*=.76;
  const r=w/h;if(sw/sh>r){const next=sh*r;sx+=(sw-next)/2;sw=next}else{const next=sw/r;sy+=(sh-next)*.42;sh=next}
  ctx.save();ctx.drawImage(im,sx,sy,sw,sh,0,0,w,h);
  const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,"rgba(4,12,22,.10)");g.addColorStop(.4,"rgba(4,12,22,0)");g.addColorStop(1,"rgba(4,12,22,.19)");ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.restore();return true;
}
function modeledTone(ctx,x,y,rx,ry,color){
 if(typeof color!=="string"||!/^#[\da-f]{6}$/i.test(color)||rx<8||ry<8)return color;
 const n=parseInt(color.slice(1),16),v=[n>>16&255,n>>8&255,n&255],mix=(r,t)=>"rgb("+v.map(c=>Math.max(0,Math.min(255,Math.round(c*(1-r)+t*r)))).join(",")+")";
 const g=ctx.createRadialGradient(x-rx*.34,y-ry*.43,Math.max(1,Math.min(rx,ry)*.08),x,y,Math.max(rx,ry)*1.08);
 g.addColorStop(0,mix(.29,255));g.addColorStop(.47,color);g.addColorStop(1,mix(.32,12));return g;
}
