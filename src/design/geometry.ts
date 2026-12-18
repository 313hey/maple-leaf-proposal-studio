// Pure geometry for moving, resizing, rotating and snapping elements.
export type Box={x:number;y:number;w:number;h:number;rotation?:number};
export type Guide={axis:'x'|'y';at:number};

const rad=(deg:number)=>deg*Math.PI/180;
const rotate=(x:number,y:number,deg:number)=>{const r=rad(deg),c=Math.cos(r),s=Math.sin(r);return {x:x*c-y*s,y:x*s+y*c};};

/** Axis-aligned bounds of a possibly rotated box. */
export function bounds(box:Box):{x:number;y:number;w:number;h:number}{
 const deg=box.rotation||0;
 if(!deg)return {x:box.x,y:box.y,w:box.w,h:box.h};
 const cx=box.x+box.w/2,cy=box.y+box.h/2;
 const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>rotate(sx*box.w/2,sy*box.h/2,deg));
 const xs=corners.map(p=>cx+p.x),ys=corners.map(p=>cy+p.y);
 const x=Math.min(...xs),y=Math.min(...ys);
 return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y};
}
export function unionBounds(boxes:Box[]){
 const all=boxes.map(bounds);
 const x=Math.min(...all.map(b=>b.x)),y=Math.min(...all.map(b=>b.y));
 return {x,y,w:Math.max(...all.map(b=>b.x+b.w))-x,h:Math.max(...all.map(b=>b.y+b.h))-y};
}
export const intersects=(a:{x:number;y:number;w:number;h:number},b:{x:number;y:number;w:number;h:number})=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;

export type SnapTargets={x:number[];y:number[]};
/** Lines worth snapping to: page edges, centre and margins, plus other elements' edges and centres. */
export function snapTargets(page:{w:number;h:number},others:Box[],margin=36):SnapTargets{
 const x=[0,margin,page.w/2,page.w-margin,page.w],y=[0,margin,page.h/2,page.h-margin,page.h];
 for(const other of others){const b=bounds(other);x.push(b.x,b.x+b.w/2,b.x+b.w);y.push(b.y,b.y+b.h/2,b.y+b.h);}
 return {x,y};
}

function bestSnap(edges:number[],targets:number[],threshold:number):{delta:number;at:number}|null{
 let best:{delta:number;at:number}|null=null;
 for(const edge of edges)for(const target of targets){const delta=target-edge;if(Math.abs(delta)<=threshold&&(!best||Math.abs(delta)<Math.abs(best.delta)))best={delta,at:target};}
 return best;
}

/** Moves a box by (dx,dy), pulling it onto nearby guides. Returns the snapped offset and the guides to draw. */
export function snapMove(box:{x:number;y:number;w:number;h:number},dx:number,dy:number,targets:SnapTargets,threshold=5):{dx:number;dy:number;guides:Guide[]}{
 const x=box.x+dx,y=box.y+dy;
 const sx=bestSnap([x,x+box.w/2,x+box.w],targets.x,threshold);
 const sy=bestSnap([y,y+box.h/2,y+box.h],targets.y,threshold);
 const guides:Guide[]=[];
 if(sx)guides.push({axis:'x',at:sx.at});
 if(sy)guides.push({axis:'y',at:sy.at});
 return {dx:dx+(sx?.delta||0),dy:dy+(sy?.delta||0),guides};
}

/** A handle on a box: -1, 0 or 1 on each axis (0,0 is not a handle). */
export type Handle={hx:-1|0|1;hy:-1|0|1};
export const HANDLES:Handle[]=[{hx:-1,hy:-1},{hx:0,hy:-1},{hx:1,hy:-1},{hx:1,hy:0},{hx:1,hy:1},{hx:0,hy:1},{hx:-1,hy:1},{hx:-1,hy:0}];

/**
 * Resizes a (possibly rotated) box by dragging one handle by (dx,dy) in page
 * pixels. The opposite handle stays where it is. Corners keep the aspect
 * ratio when keepRatio is set.
 */
export function resizeBox(box:Box,handle:Handle,dx:number,dy:number,keepRatio:boolean,minSize=8,targets?:SnapTargets,threshold=5):Box&{guides:Guide[]}{
 const deg=box.rotation||0;
 const local=rotate(dx,dy,-deg);
 let w=handle.hx?box.w+handle.hx*local.x:box.w;
 let h=handle.hy?box.h+handle.hy*local.y:box.h;
 const guides:Guide[]=[];
 // Snap the moving edges of an unrotated box.
 if(!deg&&targets&&!keepRatio){
  if(handle.hx){const edge=handle.hx>0?box.x+w:box.x+box.w-w;const s=bestSnap([edge],targets.x,threshold);if(s){w+=handle.hx*s.delta;guides.push({axis:'x',at:s.at});}}
  if(handle.hy){const edge=handle.hy>0?box.y+h:box.y+box.h-h;const s=bestSnap([edge],targets.y,threshold);if(s){h+=handle.hy*s.delta;guides.push({axis:'y',at:s.at});}}
 }
 if(keepRatio&&handle.hx&&handle.hy){
  const scale=Math.max(w/box.w,h/box.h,minSize/Math.min(box.w,box.h));
  w=box.w*scale;h=box.h*scale;
 }
 w=Math.max(minSize,w);h=Math.max(minSize,h);
 const cx=box.x+box.w/2,cy=box.y+box.h/2;
 const anchor=rotate(-handle.hx*box.w/2,-handle.hy*box.h/2,deg);
 const toCenter=rotate(handle.hx*w/2,handle.hy*h/2,deg);
 const ncx=cx+anchor.x+toCenter.x,ncy=cy+anchor.y+toCenter.y;
 return {x:ncx-w/2,y:ncy-h/2,w,h,rotation:box.rotation,guides};
}

/** Angle in degrees for a pointer at (px,py) rotating a box around its centre; snaps to 15° steps near them. */
export function rotationFor(box:Box,px:number,py:number,free=false):number{
 const cx=box.x+box.w/2,cy=box.y+box.h/2;
 let deg=Math.atan2(py-cy,px-cx)*180/Math.PI+90;
 deg=((deg%360)+360)%360;
 if(!free){const step=Math.round(deg/15)*15;if(Math.abs(step-deg)<4)deg=step;}
 deg=Math.round(deg*10)/10;
 return deg>=359.95?0:deg;
}

export type Align='left'|'center'|'right'|'top'|'middle'|'bottom';
/** New x/y for each box when aligning: to the page for a single box, to the selection otherwise. */
export function alignBoxes(boxes:(Box&{id:string})[],align:Align,page:{w:number;h:number}):Record<string,{x:number;y:number}>{
 const frame=boxes.length===1?{x:0,y:0,w:page.w,h:page.h}:unionBounds(boxes);
 const out:Record<string,{x:number;y:number}>={};
 for(const box of boxes){
  const b=bounds(box);let x=box.x,y=box.y;
  if(align==='left')x+=frame.x-b.x;
  if(align==='center')x+=frame.x+frame.w/2-(b.x+b.w/2);
  if(align==='right')x+=frame.x+frame.w-(b.x+b.w);
  if(align==='top')y+=frame.y-b.y;
  if(align==='middle')y+=frame.y+frame.h/2-(b.y+b.h/2);
  if(align==='bottom')y+=frame.y+frame.h-(b.y+b.h);
  out[box.id]={x:Math.round(x*10)/10,y:Math.round(y*10)/10};
 }
 return out;
}

/** Even horizontal or vertical spacing between three or more boxes. */
export function distributeBoxes(boxes:(Box&{id:string})[],axis:'x'|'y'):Record<string,{x:number;y:number}>{
 const out:Record<string,{x:number;y:number}>={};
 if(boxes.length<3){for(const box of boxes)out[box.id]={x:box.x,y:box.y};return out;}
 const items=boxes.map(box=>({box,b:bounds(box)})).sort((a,b)=>axis==='x'?a.b.x-b.b.x:a.b.y-b.b.y);
 const first=items[0].b,last=items[items.length-1].b;
 const span=axis==='x'?last.x+last.w-first.x:last.y+last.h-first.y;
 const used=items.reduce((sum,item)=>sum+(axis==='x'?item.b.w:item.b.h),0);
 const gap=(span-used)/(items.length-1);
 let cursor=axis==='x'?first.x:first.y;
 for(const {box,b} of items){
  const shift=cursor-(axis==='x'?b.x:b.y);
  out[box.id]=axis==='x'?{x:box.x+shift,y:box.y}:{x:box.x,y:box.y+shift};
  cursor+=(axis==='x'?b.w:b.h)+gap;
 }
 return out;
}

/** Fits a w×h box inside max dimensions, keeping its shape. */
export function fitInside(w:number,h:number,maxW:number,maxH:number){const s=Math.min(1,maxW/w,maxH/h);return {w:w*s,h:h*s};}
