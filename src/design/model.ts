// Free-form design documents: pages hold positioned elements, Canva style.
// Coordinates are in page pixels. A portrait page is 530 × 750 (A4 ratio),
// the same size the existing PDF export uses.

export const PAGE_SIZE={portrait:{w:530,h:750},landscape:{w:750,h:530}} as const;
export type Orientation=keyof typeof PAGE_SIZE;

type Base={id:string;x:number;y:number;w:number;h:number;rotation?:number;opacity?:number;locked?:boolean;
 /** Text or frame that still holds template filler; export warns about it. */
 placeholder?:boolean};
export type FontKind='serif'|'sans';
export type TextElement=Base&{type:'text';text:string;font:FontKind;size:number;weight:400|500|600|700;italic?:boolean;color:string;align:'left'|'center'|'right';lineHeight:number;letterSpacing?:number;uppercase?:boolean;background?:string;padding?:number};
export type ImageElement=Base&{type:'image';asset:string;fit:'cover'|'contain';focusX:number;focusY:number;radius:number;grayscale?:boolean};
export type ShapeKind='rect'|'ellipse'|'line';
export type ShapeElement=Base&{type:'shape';shape:ShapeKind;fill:string;stroke?:string;strokeWidth?:number;radius:number};
export type LogoElement=Base&{type:'logo';variant:'color'|'white'};
export type DesignElement=TextElement|ImageElement|ShapeElement|LogoElement;
export type DesignPage={id:string;orientation:Orientation;background:string;elements:DesignElement[]};
export type DesignDoc={version:1;pages:DesignPage[];assets:Record<string,string>;updatedAt:string};

export const uid=()=>typeof crypto!=='undefined'&&'randomUUID' in crypto?crypto.randomUUID().slice(0,12):Math.random().toString(36).slice(2,14);
export const pageSize=(page:Pick<DesignPage,'orientation'>)=>PAGE_SIZE[page.orientation];

export const BRAND={red:'#8a2018',clay:'#a67461',sand:'#d2b39c',ink:'#252a29',muted:'#5f6462',paper:'#faf8f5',stone:'#f1ece6',line:'#e2dbd3',night:'#13252b',white:'#ffffff'};
export const PALETTE=[BRAND.red,BRAND.clay,BRAND.sand,BRAND.ink,BRAND.muted,BRAND.night,BRAND.stone,BRAND.paper,BRAND.white,'#2f5d50','#c9a227','#3b6ea5'];

export const emptyDoc=():DesignDoc=>({version:1,pages:[],assets:{},updatedAt:new Date().toISOString()});
export const blankPage=(orientation:Orientation='portrait'):DesignPage=>({id:uid(),orientation,background:BRAND.white,elements:[]});

/** Small stable hash, so the same picture is stored once however often it is used. */
export function assetKey(src:string):string{
 let a=0x811c9dc5,b=0x01000193;
 for(let i=0;i<src.length;i++){const c=src.charCodeAt(i);a=Math.imul(a^c,16777619)>>>0;b=Math.imul(b+c,2246822519)>>>0;}
 return `a${a.toString(36)}${b.toString(36)}${src.length.toString(36)}`;
}
export function addAsset(doc:DesignDoc,src:string):{doc:DesignDoc;key:string}{
 const key=assetKey(src);
 if(doc.assets[key]===src)return {doc,key};
 return {doc:{...doc,assets:{...doc.assets,[key]:src}},key};
}
/** Drops pictures no element uses any more, so saved proposals stay small. */
export function pruneAssets(doc:DesignDoc):DesignDoc{
 const used=new Set(doc.pages.flatMap(page=>page.elements.flatMap(el=>el.type==='image'&&el.asset?[el.asset]:[])));
 const keys=Object.keys(doc.assets);
 if(keys.every(key=>used.has(key)))return doc;
 return {...doc,assets:Object.fromEntries(keys.filter(key=>used.has(key)).map(key=>[key,doc.assets[key]]))};
}

export const findElement=(doc:DesignDoc,id:string)=>{for(const page of doc.pages){const el=page.elements.find(item=>item.id===id);if(el)return {page,el};}return undefined;};
export const pageOf=(doc:DesignDoc,elementId:string)=>doc.pages.find(page=>page.elements.some(el=>el.id===elementId));

export function updateElements(doc:DesignDoc,ids:string[],patch:(el:DesignElement)=>DesignElement):DesignDoc{
 const set=new Set(ids);
 return {...doc,pages:doc.pages.map(page=>page.elements.some(el=>set.has(el.id))?{...page,elements:page.elements.map(el=>set.has(el.id)?patch(el):el)}:page)};
}
export function removeElements(doc:DesignDoc,ids:string[]):DesignDoc{
 const set=new Set(ids);
 return pruneAssets({...doc,pages:doc.pages.map(page=>page.elements.some(el=>set.has(el.id))?{...page,elements:page.elements.filter(el=>!set.has(el.id))}:page)});
}
export function insertElements(doc:DesignDoc,pageId:string,elements:DesignElement[]):DesignDoc{
 return {...doc,pages:doc.pages.map(page=>page.id===pageId?{...page,elements:[...page.elements,...elements]}:page)};
}
/** Copies of elements, shifted so they don't sit exactly on the originals. */
export const cloneElements=(elements:DesignElement[],offset=14):DesignElement[]=>elements.map(el=>({...structuredClone(el),id:uid(),x:el.x+offset,y:el.y+offset,locked:false}));

export type LayerMove='front'|'forward'|'backward'|'back';
export function moveLayer(doc:DesignDoc,ids:string[],move:LayerMove):DesignDoc{
 const set=new Set(ids);
 return {...doc,pages:doc.pages.map(page=>{
  if(!page.elements.some(el=>set.has(el.id)))return page;
  const list=[...page.elements];
  if(move==='front')return {...page,elements:[...list.filter(el=>!set.has(el.id)),...list.filter(el=>set.has(el.id))]};
  if(move==='back')return {...page,elements:[...list.filter(el=>set.has(el.id)),...list.filter(el=>!set.has(el.id))]};
  if(move==='forward'){for(let i=list.length-2;i>=0;i--)if(set.has(list[i].id)&&!set.has(list[i+1].id))[list[i],list[i+1]]=[list[i+1],list[i]];}
  else for(let i=1;i<list.length;i++)if(set.has(list[i].id)&&!set.has(list[i-1].id))[list[i],list[i-1]]=[list[i-1],list[i]];
  return {...page,elements:list};
 })};
}

export function movePage(doc:DesignDoc,pageId:string,delta:number):DesignDoc{
 const index=doc.pages.findIndex(page=>page.id===pageId),target=index+delta;
 if(index<0||target<0||target>=doc.pages.length)return doc;
 const pages=[...doc.pages];const [page]=pages.splice(index,1);pages.splice(target,0,page);return {...doc,pages};
}
export function insertPages(doc:DesignDoc,afterPageId:string|null,pages:DesignPage[]):DesignDoc{
 const index=afterPageId?doc.pages.findIndex(page=>page.id===afterPageId):-1;
 const at=index<0?doc.pages.length:index+1;
 return {...doc,pages:[...doc.pages.slice(0,at),...pages,...doc.pages.slice(at)]};
}
export const duplicatePage=(doc:DesignDoc,pageId:string):DesignDoc=>{const page=doc.pages.find(p=>p.id===pageId);if(!page)return doc;return insertPages(doc,pageId,[{...structuredClone(page),id:uid(),elements:page.elements.map(el=>({...structuredClone(el),id:uid()}))}]);};
export const removePage=(doc:DesignDoc,pageId:string):DesignDoc=>pruneAssets({...doc,pages:doc.pages.filter(page=>page.id!==pageId)});

/** Lines of template filler the user has not replaced yet. */
export const placeholderCount=(doc:DesignDoc)=>doc.pages.reduce((sum,page)=>sum+page.elements.filter(el=>el.placeholder).length,0);

/** Accepts what was saved with a proposal; anything unreadable becomes undefined so the editor starts fresh. */
export function readDoc(value:unknown):DesignDoc|undefined{
 if(!value||typeof value!=='object')return undefined;
 const doc=value as Partial<DesignDoc>;
 if(doc.version!==1||!Array.isArray(doc.pages))return undefined;
 return {version:1,pages:doc.pages.filter(page=>page&&Array.isArray(page.elements)).map(page=>({...page,orientation:page.orientation==='landscape'?'landscape':'portrait',background:page.background||BRAND.white})),assets:doc.assets&&typeof doc.assets==='object'?doc.assets:{},updatedAt:doc.updatedAt||new Date(0).toISOString()};
}

// Undo history. Documents are immutable, so a history entry is just a reference.
export type History={past:DesignDoc[];present:DesignDoc;future:DesignDoc[]};
export const HISTORY_LIMIT=80;
export const startHistory=(doc:DesignDoc):History=>({past:[],present:doc,future:[]});
export function record(history:History,next:DesignDoc):History{
 if(next===history.present)return history;
 return {past:[...history.past,history.present].slice(-HISTORY_LIMIT),present:next,future:[]};
}
export const undo=(history:History):History=>history.past.length?{past:history.past.slice(0,-1),present:history.past[history.past.length-1],future:[history.present,...history.future]}:history;
export const redo=(history:History):History=>history.future.length?{past:[...history.past,history.present],present:history.future[0],future:history.future.slice(1)}:history;
