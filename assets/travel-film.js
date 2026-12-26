/* All scene photos are local and loading failure preserves the original scenery. */
const filmAtlases=[new Image(),new Image(),new Image()];
const filmPets=new Image();
filmPets.src="../assets/real-pets.svg";
filmAtlases[0].src="../assets/real-atlas-0.svg";
filmAtlases[1].src="../assets/real-atlas-1.svg";
filmAtlases[2].src="../assets/real-atlas-2.svg";
function filmScene(ctx,atlas,tile,w,h,omitCat=false,motion=0){
  let im=filmAtlases[atlas];if(!im.complete||!im.naturalWidth||!im.naturalHeight)return false;
  const columns=atlas===2?3:4,tw=im.naturalWidth/columns,th=im.naturalHeight/4;
  let sx=(tile%columns)*tw+1,sy=Math.floor(tile/columns)*th+1,sw=tw-2,sh=th-2;
  if(omitCat&&atlas===0)sh*=.76;
  const r=w/h;if(sw/sh>r){const next=sh*r;sx+=(sw-next)/2;sw=next}else{const next=sw/r;sy+=(sh-next)*.42;sh=next}
  if(motion){const dx=sw*.022,dy=sh*.022;sx+=dx*(1+Math.sin(motion*.45));sy+=dy*(1+Math.cos(motion*.36));sw-=2*dx;sh-=2*dy;}
  ctx.save();ctx.drawImage(im,sx,sy,sw,sh,0,0,w,h);
  const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,"rgba(4,12,22,.10)");g.addColorStop(.4,"rgba(4,12,22,0)");g.addColorStop(1,"rgba(4,12,22,.19)");ctx.fillStyle=g;ctx.fillRect(0,0,w,h);ctx.restore();return true;
}
function modeledTone(ctx,x,y,rx,ry,color){
 if(typeof color!=="string"||!/^#[\da-f]{6}$/i.test(color)||rx<8||ry<8)return color;
 const n=parseInt(color.slice(1),16),v=[n>>16&255,n>>8&255,n&255],mix=(r,t)=>"rgb("+v.map(c=>Math.max(0,Math.min(255,Math.round(c*(1-r)+t*r)))).join(",")+")";
 const g=ctx.createRadialGradient(x-rx*.34,y-ry*.43,Math.max(1,Math.min(rx,ry)*.08),x,y,Math.max(rx,ry)*1.08);
 g.addColorStop(0,mix(.29,255));g.addColorStop(.47,color);g.addColorStop(1,mix(.32,12));return g;
}

function filmHasPets(){return filmPets.complete&&filmPets.naturalWidth>0&&filmPets.naturalHeight>0}
function filmPet(ctx,id,x,y,s=1,phase=0){
 if(!filmHasPets())return false;
 const size=(id===2?106:76)*s,cell=256;
 ctx.save();ctx.translate(x,y+(id===2&&phase?Math.sin(phase)*2*s:0));
 if(id===2&&phase){ctx.rotate(Math.sin(phase)*.035);ctx.scale(1+.025*Math.sin(phase),1-.035*Math.sin(phase))}
 ctx.shadowColor="rgba(3,10,15,.44)";ctx.shadowBlur=Math.max(2,5*s);ctx.shadowOffsetY=2*s;
 ctx.drawImage(filmPets,id*cell,0,cell,cell,-size/2,25*s-size*.92,size,size);ctx.restore();return true
}
