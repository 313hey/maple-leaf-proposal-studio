import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Copy,FileDown,Image as ImageIcon,Layers,LayoutTemplate,MapPin,Minus,Plus,Redo2,Shapes,Sparkles,Trash2,Type,Undo2,X,FilePlus2,LoaderCircle} from 'lucide-react';
import type {ProjectData} from '../project-store';
import type {Attraction,AttractionSnapshot} from '../attractions-types';
import {snapshotAttraction} from '../attractions-types';
import {loadAttractionDetails} from '../attractions-store';
import {readImage} from '../image-utils';
import {ATTRACTION_DRAG_TYPE,IMAGE_DRAG_TYPE} from '../canvas-drop';
import {PageView} from './PageView';
import {ContextBar,PageBar,type ContextActions} from './DesignControls';
import {AttractionsPanel,ElementsPanel,ImagesPanel,LayersPanel,TemplatesPanel,TextPanel,PRESET_DRAG_TYPE,SNAPSHOT_DRAG_TYPE,TEMPLATE_DRAG_TYPE,TEXT_DRAG_TYPE,type ImageItem} from './DesignPanels';
import {addAsset,cloneElements,duplicatePage,emptyDoc,findElement,insertElements,insertPages,moveLayer,movePage,pageOf,pageSize,placeholderCount,pruneAssets,readDoc,record,redo,removeElements,removePage,startHistory,undo,updateElements,BRAND,type DesignDoc,type DesignElement,type DesignPage,type History,type TextElement} from './model';
import {HANDLES,alignBoxes,bounds,distributeBoxes,fitInside,intersects,resizeBox,rotationFor,snapMove,snapTargets,unionBounds,type Guide,type Handle} from './geometry';
import {attractionElements,buildTemplate,generateProposal,text as textElement,type Lang,type TemplateId} from './templates';
import {presetElement,type PresetId} from './presets';
import './design.css';

type Tab='templates'|'text'|'elements'|'attractions'|'images'|'layers';
const TABS:{id:Tab;label:string;icon:React.ReactNode}[]=[
 {id:'templates',label:'模板',icon:<LayoutTemplate size={19}/>},
 {id:'text',label:'文字',icon:<Type size={19}/>},
 {id:'elements',label:'元素',icon:<Shapes size={19}/>},
 {id:'attractions',label:'景点',icon:<MapPin size={19}/>},
 {id:'images',label:'图片',icon:<ImageIcon size={19}/>},
 {id:'layers',label:'图层',icon:<Layers size={19}/>},
];
const TAB_TITLE:Record<Tab,string>={templates:'页面模板',text:'文字',elements:'形状与图片框',attractions:'景点与介绍',images:'图片',layers:'这一页的图层'};

type Drag=
 |{kind:'move';pageId:string;startX:number;startY:number;start:DesignDoc;ids:string[];box:{x:number;y:number;w:number;h:number};targets:ReturnType<typeof snapTargets>;moved:boolean;wasOnlySelected:boolean}
 |{kind:'resize';pageId:string;startX:number;startY:number;start:DesignDoc;el:DesignElement;h:number;handle:Handle;targets:ReturnType<typeof snapTargets>}
 |{kind:'rotate';pageId:string;start:DesignDoc;el:DesignElement;h:number}
 |{kind:'marquee';pageId:string;startX:number;startY:number;additive:boolean;base:string[]};

const round=(n:number)=>Math.round(n*2)/2;
const editableTarget=(target:EventTarget|null)=>target instanceof HTMLElement&&(target.isContentEditable||['INPUT','TEXTAREA','SELECT'].includes(target.tagName));
const safeName=(title:string)=>title.trim().replace(/[\\/:*?"<>|]/g,'').replace(/\s+/g,'_').slice(0,70)||'Maple_Leaf_Proposal';
function download(blob:Blob,name:string){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();window.setTimeout(()=>URL.revokeObjectURL(url),60000);}
const imageRatio=(src:string)=>new Promise<number>(resolve=>{const img=new Image();img.onload=()=>resolve(img.naturalWidth&&img.naturalHeight?img.naturalWidth/img.naturalHeight:1.4);img.onerror=()=>resolve(1.4);img.src=src;});

export function DesignStudio({project,onChange,onOpenLibrary}:{project:ProjectData;onChange:(doc:DesignDoc)=>void;onOpenLibrary:()=>void}){
 const [history,setHistory]=useState<History|null>(()=>{const doc=readDoc(project.design);return doc?startHistory(doc):null;});
 const [preview,setPreview]=useState<DesignDoc|null>(null);
 const [selection,setSelection]=useState<string[]>([]);
 const [activePageId,setActivePageId]=useState<string|null>(null);
 const [editingId,setEditingId]=useState<string|null>(null);
 const [guides,setGuides]=useState<{pageId:string;list:Guide[]}|null>(null);
 const [marquee,setMarquee]=useState<{pageId:string;x:number;y:number;w:number;h:number}|null>(null);
 const [heights,setHeights]=useState<Record<string,number>>({});
 const [zoom,setZoom]=useState(1),[autoFit,setAutoFit]=useState(true);
 const [tab,setTab]=useState<Tab>('templates'),[panelOpen,setPanelOpen]=useState(true);
 const [lang,setLang]=useState<Lang>(project.pricingLanguage==='zh'?'zh':'en');
 const [notice,setNotice]=useState<{text:string;undo?:boolean}|null>(null);
 const [uploads,setUploads]=useState<ImageItem[]>([]),[libraryImages,setLibraryImages]=useState<ImageItem[]>([]);
 const [exporting,setExporting]=useState<{done:number;total:number}|null>(null);
 const [dropTarget,setDropTarget]=useState<string|null>(null);
 const drag=useRef<Drag|null>(null);
 const frames=useRef(new Map<string,HTMLDivElement>());
 const canvasRef=useRef<HTMLDivElement>(null);
 const stageRef=useRef<HTMLDivElement>(null);
 const clipboard=useRef<{elements:DesignElement[];assets:Record<string,string>}|null>(null);
 const mergeKey=useRef({key:'',time:0});
 const lastEmitted=useRef<DesignDoc|null>(history?.present||null);
 const pendingEmit=useRef<DesignDoc|null>(null);
 const scrollTo=useRef<string|null>(null);
 const noticeTimer=useRef<number|undefined>(undefined);
 const onChangeRef=useRef(onChange);onChangeRef.current=onChange;

 const doc=preview||history?.present||null;
 const notify=useCallback((text:string,undoable=false)=>{setNotice({text,undo:undoable});window.clearTimeout(noticeTimer.current);noticeTimer.current=window.setTimeout(()=>setNotice(null),undoable?6000:3200);},[]);

 // A different proposal starts its own design.
 const projectId=useRef(project.id);
 useEffect(()=>{
  if(projectId.current===project.id)return;
  projectId.current=project.id;
  const next=readDoc(project.design);
  setHistory(next?startHistory(next):null);lastEmitted.current=next||null;pendingEmit.current=null;
  setSelection([]);setEditingId(null);setPreview(null);setActivePageId(next?.pages[0]?.id||null);
 },[project.id,project.design]);

 // Save after each change (a moment later, so typing and nudging save once).
 useEffect(()=>{
  const present=history?.present;if(!present||present===lastEmitted.current)return;
  pendingEmit.current=present;
  const timer=window.setTimeout(()=>{lastEmitted.current=present;pendingEmit.current=null;onChangeRef.current({...present,updatedAt:new Date().toISOString()});},250);
  return()=>window.clearTimeout(timer);
 },[history?.present]);
 useEffect(()=>()=>{const pending=pendingEmit.current;if(pending)onChangeRef.current({...pending,updatedAt:new Date().toISOString()});},[]);

 /** Applies a change to the saved design and records it for undo. A merge key folds quick repeats (slider drags, nudges) into one step. */
 const commit=useCallback((change:(doc:DesignDoc)=>DesignDoc,merge?:string)=>{
  setHistory(current=>{
   const base=current?.present||emptyDoc();const next=change(base);
   if(!current)return startHistory(next);
   if(next===current.present)return current;
   const now=Date.now();
   if(merge&&mergeKey.current.key===merge&&now-mergeKey.current.time<1500){mergeKey.current.time=now;return {...current,present:next,future:[]};}
   mergeKey.current={key:merge||'',time:merge?now:0};
   return record(current,next);
  });
 },[]);

 const pages=doc?.pages||[];
 const activePage=pages.find(page=>page.id===activePageId)||pages[0];
 useEffect(()=>{if(doc&&doc.pages.length&&!doc.pages.some(page=>page.id===activePageId))setActivePageId(doc.pages[0].id);},[doc,activePageId]);
 const selectedSet=useMemo(()=>new Set(selection),[selection]);
 const selectedEls=useMemo(()=>doc?selection.flatMap(id=>{const found=findElement(doc,id);return found?[found.el]:[]}):[],[doc,selection]);
 useEffect(()=>{if(doc&&selection.some(id=>!findElement(doc,id)))setSelection(current=>current.filter(id=>findElement(doc,id)));},[doc,selection]);
 const heightOf=useCallback((el:DesignElement)=>el.type==='text'?heights[el.id]??el.h:el.h,[heights]);
 const boxOf=useCallback((el:DesignElement)=>({x:el.x,y:el.y,w:el.w,h:heightOf(el),rotation:el.rotation}),[heightOf]);

 // Text boxes grow with their words; measure them so selection boxes and snapping fit.
 const observer=useRef<ResizeObserver|null>(null);
 useEffect(()=>{observer.current=new ResizeObserver(entries=>{setHeights(current=>{let next=current;for(const entry of entries){const node=entry.target as HTMLElement,id=node.dataset.elId;if(!id)continue;const h=node.offsetHeight;if(Math.abs((current[id]??-1)-h)>.5){if(next===current)next={...current};next[id]=h;}}return next;});});return()=>observer.current?.disconnect();},[]);
 useLayoutEffect(()=>{const ro=observer.current,canvas=canvasRef.current;if(!ro||!canvas)return;ro.disconnect();canvas.querySelectorAll<HTMLElement>('.ds-page [data-type="text"]').forEach(node=>ro.observe(node));});

 // Fit the page width to the canvas unless the user picked a zoom.
 const maxPageWidth=pages.some(page=>page.orientation==='landscape')?750:530;
 useEffect(()=>{const canvas=canvasRef.current;if(!canvas||!autoFit)return;const fit=()=>{const byWidth=(canvas.clientWidth-110)/maxPageWidth,byHeight=(canvas.clientHeight-90)/750;setZoom(Math.max(.35,Math.min(1.3,Math.floor(Math.max(Math.min(byWidth,byHeight),Math.min(byWidth,.6))*100)/100)));};fit();const ro=new ResizeObserver(fit);ro.observe(canvas);return()=>ro.disconnect();},[autoFit,maxPageWidth,Boolean(doc)]);
 useEffect(()=>{const id=scrollTo.current;if(!id)return;scrollTo.current=null;window.setTimeout(()=>frames.current.get(id)?.closest('.ds-page-block')?.scrollIntoView({behavior:'smooth',block:'start'}),40);});

 const zoomRef=useRef(zoom);zoomRef.current=zoom;
 const pageCoords=(pageId:string,clientX:number,clientY:number)=>{const frame=frames.current.get(pageId);if(!frame)return {x:0,y:0};const rect=frame.getBoundingClientRect();return {x:(clientX-rect.left)/zoomRef.current,y:(clientY-rect.top)/zoomRef.current};};
 const centreOf=(page:DesignPage|undefined)=>{const size=page?pageSize(page):{w:530,h:750};return {x:size.w/2,y:size.h/2};};

 // ——— Adding things ———
 const addElements=(pageId:string|undefined,elements:DesignElement[],assets:Record<string,string>={})=>{
  if(!elements.length)return;
  commit(current=>{let next=current;if(!pageId||!next.pages.some(p=>p.id===pageId)){const page={id:crypto.randomUUID().slice(0,12),orientation:'portrait' as const,background:BRAND.white,elements:[]};next=insertPages(next,null,[page]);pageId=page.id;}
   next={...next,assets:{...next.assets,...assets}};return insertElements(next,pageId,elements);});
  setSelection(elements.map(el=>el.id));if(pageId)setActivePageId(pageId);setEditingId(null);
 };
 const addPreset=(id:PresetId,pageId=activePage?.id,at?:{x:number;y:number})=>{const page=pages.find(p=>p.id===pageId);const c=at||centreOf(page);addElements(pageId,[presetElement(id,c.x,c.y)]);};
 const addText=(value:string,pageId=activePage?.id,at?:{x:number;y:number})=>{const page=pages.find(p=>p.id===pageId);const c=at||centreOf(page);const el=textElement(value,{x:0,y:0,w:300,size:10.5,lineHeight:1.6,color:BRAND.muted});addElements(pageId,[{...el,x:Math.round(Math.max(10,c.x-150)),y:Math.round(Math.max(10,c.y-el.h/2))}]);};
 const addAttraction=(item:AttractionSnapshot,pageId=activePage?.id,at?:{x:number;y:number})=>{
  if(!doc)return;const page=pages.find(p=>p.id===pageId);
  if(!page){const built=attractionElements(doc,project,item,lang,{x:265,y:375},'portrait');addElements(undefined,built.elements,built.doc.assets);return;}
  const built=attractionElements(doc,project,item,lang,at||centreOf(page),page.orientation);addElements(page.id,built.elements,built.doc.assets);
  notify(`已把「${lang==='zh'?item.nameZh||item.nameEn:item.nameEn||item.nameZh}」放进第 ${pages.indexOf(page)+1} 页`);
 };
 const replaceImage=(elementId:string,src:string)=>{commit(current=>{const added=addAsset(current,src);return pruneAssets(updateElements(added.doc,[elementId],el=>el.type==='image'?{...el,asset:added.key,placeholder:undefined}:el));});notify('图片已换好');};
 const addImage=async(src:string,pageId=activePage?.id,at?:{x:number;y:number})=>{
  const page=pages.find(p=>p.id===pageId);const c=at||centreOf(page);const ratio=await imageRatio(src);const size=fitInside(ratio*300,300,320,320);
  const key=addAsset(emptyDoc(),src).key;
  addElements(pageId,[{id:crypto.randomUUID().slice(0,12),type:'image',asset:key,fit:'cover',focusX:50,focusY:50,radius:0,x:Math.round(c.x-size.w/2),y:Math.round(c.y-size.h/2),w:Math.round(size.w),h:Math.round(size.h)}],{[key]:src});
 };
 const selectedImage=selectedEls.length===1&&selectedEls[0].type==='image'?selectedEls[0]:undefined;
 const pickImage=(src:string)=>{if(selectedImage)replaceImage(selectedImage.id,src);else void addImage(src);};
 const addTemplate=(id:TemplateId,afterPageId:string|null=activePage?.id||null)=>{
  const built=buildTemplate(id,project,history?.present||emptyDoc(),lang);
  commit(current=>insertPages({...current,assets:{...current.assets,...built.doc.assets}},afterPageId,[built.page]));
  setActivePageId(built.page.id);scrollTo.current=built.page.id;setSelection([]);
 };
 const generate=()=>{
  if(doc&&doc.pages.some(page=>page.elements.length)&&!window.confirm('会用方案里现有的内容重新排一整套页面，替换现在画布上的所有页。替换后可以按「撤销」恢复。继续吗？'))return;
  const next=generateProposal(project,lang,doc||undefined);
  if(!history){setHistory(startHistory(next));lastEmitted.current=null;}else commit(()=>next);
  setSelection([]);setActivePageId(next.pages[0]?.id||null);notify(`已排好 ${next.pages.length} 页，点任意文字或图片就能改`);
  window.setTimeout(()=>canvasRef.current?.scrollTo({top:0,behavior:'smooth'}),40);
 };
 const startBlank=(template?:TemplateId)=>{const base=emptyDoc();const built=template?buildTemplate(template,project,base,lang):{doc:base,page:{id:crypto.randomUUID().slice(0,12),orientation:'portrait' as const,background:BRAND.white,elements:[]}};const next={...built.doc,pages:[built.page]};setHistory(startHistory(next));lastEmitted.current=null;setActivePageId(built.page.id);setTab('templates');setPanelOpen(true);};

 // ——— Changing the selection ———
 const patchSelected=(fn:(el:DesignElement)=>DesignElement,live=false)=>{if(!selection.length)return;commit(current=>updateElements(current,selection,fn),live?`patch:${selection.join(',')}`:undefined);};
 const removeSelected=()=>{if(!selection.length)return;const count=selection.length;commit(current=>removeElements(current,selection));setSelection([]);setEditingId(null);notify(count>1?`已删除 ${count} 个元素`:'已删除',true);};
 const duplicateSelected=()=>{if(!doc||!selection.length)return;const page=pageOf(doc,selection[0]);if(!page)return;const copies=cloneElements(page.elements.filter(el=>selectedSet.has(el.id)));commit(current=>insertElements(current,page.id,copies));setSelection(copies.map(el=>el.id));};
 const toggleLock=(ids=selection)=>{if(!doc||!ids.length)return;const lock=!ids.every(id=>findElement(doc,id)?.el.locked);commit(current=>updateElements(current,ids,el=>({...el,locked:lock||undefined})));if(lock)notify('已锁定：在页面上点不到它，可在「图层」里解锁');};
 const align=(how:Parameters<typeof alignBoxes>[1])=>{if(!doc||!selection.length)return;const page=pageOf(doc,selection[0]);if(!page)return;const moves=alignBoxes(selectedEls.map(el=>({...boxOf(el),id:el.id})),how,pageSize(page));commit(current=>updateElements(current,Object.keys(moves),el=>({...el,...moves[el.id]})));};
 const distribute=(axis:'x'|'y')=>{const moves=distributeBoxes(selectedEls.map(el=>({...boxOf(el),id:el.id})),axis);commit(current=>updateElements(current,Object.keys(moves),el=>({...el,...moves[el.id]})));};
 const actions:ContextActions={patch:patchSelected,layer:move=>commit(current=>moveLayer(current,selection,move)),align,distribute,duplicate:duplicateSelected,remove:removeSelected,toggleLock:()=>toggleLock(),replaceImage:()=>{setTab('images');setPanelOpen(true);}};
 const commitText=(el:TextElement,value:string)=>{
  setEditingId(null);
  if(!value.trim()){if(!el.placeholder){commit(current=>removeElements(current,[el.id]));setSelection([]);}return;}
  if(value===el.text&&!el.placeholder)return;
  commit(current=>updateElements(current,[el.id],item=>item.type==='text'?{...item,text:value,placeholder:undefined}:item));
 };

 // ——— Pointer interactions ———
 const onElementDown=(event:React.PointerEvent<HTMLElement>,el:DesignElement)=>{
  if(event.button!==0||!doc)return;
  event.stopPropagation();
  if(editingId){(document.activeElement as HTMLElement|null)?.blur();if(editingId===el.id)return;}
  const page=pageOf(doc,el.id);if(!page)return;
  setActivePageId(page.id);
  const samePage=selection.filter(id=>page.elements.some(item=>item.id===id));
  if(event.shiftKey){setSelection(samePage.includes(el.id)?samePage.filter(id=>id!==el.id):[...samePage,el.id]);return;}
  const wasOnlySelected=selection.length===1&&selection[0]===el.id;
  const ids=samePage.includes(el.id)?samePage:[el.id];
  setSelection(ids);
  event.preventDefault();
  const start=pageCoords(page.id,event.clientX,event.clientY);
  const moving=page.elements.filter(item=>ids.includes(item.id)&&!item.locked);
  if(!moving.length)return;
  drag.current={kind:'move',pageId:page.id,startX:start.x,startY:start.y,start:doc,ids:moving.map(item=>item.id),box:unionBounds(moving.map(boxOf)),targets:snapTargets(pageSize(page),page.elements.filter(item=>!ids.includes(item.id)).map(boxOf)),moved:false,wasOnlySelected};
 };
 const onElementDouble=(event:React.MouseEvent<HTMLElement>,el:DesignElement)=>{event.stopPropagation();if(el.type==='text'){setSelection([el.id]);setEditingId(el.id);}else if(el.type==='image'){setSelection([el.id]);setTab('images');setPanelOpen(true);}};
 const onHandleDown=(event:React.PointerEvent,el:DesignElement,handle:Handle)=>{if(!doc)return;event.stopPropagation();event.preventDefault();const page=pageOf(doc,el.id);if(!page)return;const start=pageCoords(page.id,event.clientX,event.clientY);drag.current={kind:'resize',pageId:page.id,startX:start.x,startY:start.y,start:doc,el,h:heightOf(el),handle,targets:snapTargets(pageSize(page),page.elements.filter(item=>item.id!==el.id).map(boxOf))};};
 const onRotateDown=(event:React.PointerEvent,el:DesignElement)=>{if(!doc)return;event.stopPropagation();event.preventDefault();const page=pageOf(doc,el.id);if(!page)return;drag.current={kind:'rotate',pageId:page.id,start:doc,el,h:heightOf(el)};};
 const onPageDown=(event:React.PointerEvent<HTMLDivElement>,page:DesignPage)=>{
  if(event.button!==0)return;
  if(editingId)(document.activeElement as HTMLElement|null)?.blur();
  setActivePageId(page.id);
  const start=pageCoords(page.id,event.clientX,event.clientY);
  if(!event.shiftKey)setSelection([]);
  drag.current={kind:'marquee',pageId:page.id,startX:start.x,startY:start.y,additive:event.shiftKey,base:event.shiftKey?selection:[]};
 };

 const latest=useRef({doc,zoom,heightOf,preview,selection});latest.current={doc,zoom,heightOf,preview,selection};
 useEffect(()=>{
  const move=(event:PointerEvent)=>{
   const s=drag.current;if(!s)return;
   const p=pageCoords(s.pageId,event.clientX,event.clientY);
   const threshold=6/latest.current.zoom;
   if(s.kind==='move'){
    let dx=p.x-s.startX,dy=p.y-s.startY;
    if(!s.moved&&Math.hypot(dx,dy)<3/latest.current.zoom)return;
    s.moved=true;
    let list:Guide[]=[];
    if(!event.ctrlKey&&!event.metaKey){const snapped=snapMove(s.box,dx,dy,s.targets,threshold);dx=snapped.dx;dy=snapped.dy;list=snapped.guides;}
    if(event.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0;}
    setPreview(updateElements(s.start,s.ids,el=>({...el,x:round(el.x+dx),y:round(el.y+dy)})));
    setGuides({pageId:s.pageId,list});
   }else if(s.kind==='resize'){
    const el=s.el,dx=p.x-s.startX,dy=p.y-s.startY;
    const corner=Boolean(s.handle.hx&&s.handle.hy);
    const keep=el.type==='logo'||(corner&&(el.type==='text'||(el.type==='image'?!event.shiftKey:event.shiftKey)));
    const r=resizeBox({x:el.x,y:el.y,w:el.w,h:s.h,rotation:el.rotation},s.handle,dx,dy,keep,el.type==='shape'&&el.shape==='line'?1:8,s.targets,threshold);
    let next:DesignElement;
    if(el.type==='text'){
     const scale=corner?r.w/el.w:1;
     next={...el,x:round(r.x),y:round(r.y),w:round(r.w),size:Math.max(4,Math.round(el.size*scale*10)/10),padding:el.padding?Math.round(el.padding*scale):el.padding,h:round(r.h)};
    }else next={...el,x:round(r.x),y:round(r.y),w:round(r.w),h:round(r.h),...(el.type==='image'&&el.radius>=Math.min(el.w,el.h)/2-1?{radius:Math.round(Math.min(r.w,r.h)/2)}:{})};
    setPreview(updateElements(s.start,[el.id],()=>next));
    setGuides({pageId:s.pageId,list:r.guides});
   }else if(s.kind==='rotate'){
    const el=s.el;const rotation=rotationFor({x:el.x,y:el.y,w:el.w,h:s.h},p.x,p.y,event.shiftKey);
    setPreview(updateElements(s.start,[el.id],item=>({...item,rotation:rotation||undefined})));
   }else{
    const x=Math.min(s.startX,p.x),y=Math.min(s.startY,p.y),w=Math.abs(p.x-s.startX),h=Math.abs(p.y-s.startY);
    if(w<2&&h<2)return;
    setMarquee({pageId:s.pageId,x,y,w,h});
   }
  };
  const up=(event:PointerEvent)=>{
   const s=drag.current;if(!s)return;drag.current=null;
   const {preview:live,doc:current,heightOf:measure}=latest.current;
   setGuides(null);
   if(s.kind==='marquee'){
    setMarquee(null);
    const p=pageCoords(s.pageId,event.clientX,event.clientY);
    const rect={x:Math.min(s.startX,p.x),y:Math.min(s.startY,p.y),w:Math.abs(p.x-s.startX),h:Math.abs(p.y-s.startY)};
    if(rect.w<3&&rect.h<3)return;
    const page=current?.pages.find(item=>item.id===s.pageId);if(!page)return;
    const hit=page.elements.filter(el=>!el.locked&&intersects(rect,bounds({x:el.x,y:el.y,w:el.w,h:measure(el),rotation:el.rotation}))).map(el=>el.id);
    setSelection([...new Set([...s.base,...hit])]);
    return;
   }
   if(s.kind==='move'&&!s.moved){
    setPreview(null);
    const only=s.ids.length===1?findElement(s.start,s.ids[0])?.el:undefined;
    if(s.wasOnlySelected&&only?.type==='text')setEditingId(only.id);
    return;
   }
   if(!live){setPreview(null);return;}
   // Dropped over another page: the elements move there.
   if(s.kind==='move'){
    const over=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('[data-frame-id]')?.dataset.frameId;
    if(over&&over!==s.pageId){
     const target=pageCoords(over,event.clientX,event.clientY);
     const moving=s.start.pages.find(page=>page.id===s.pageId)!.elements.filter(el=>s.ids.includes(el.id));
     const moved=moving.map(el=>({...el,x:round(target.x+(el.x-s.startX)),y:round(target.y+(el.y-s.startY))}));
     commit(base=>insertElements({...base,pages:base.pages.map(page=>page.id===s.pageId?{...page,elements:page.elements.filter(el=>!s.ids.includes(el.id))}:page)},over,moved));
     setPreview(null);setActivePageId(over);setSelection(moved.map(el=>el.id));
     return;
    }
   }
   commit(()=>live);setPreview(null);
  };
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  return()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);};
 // pageCoords reads refs only; the handlers read the rest from `latest`.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[commit]);

 // ——— Keyboard and clipboard ———
 const keyRef=useRef<(event:KeyboardEvent)=>void>(()=>{});
 keyRef.current=(event:KeyboardEvent)=>{
  if(editableTarget(event.target)||!doc)return;
  const mod=event.metaKey||event.ctrlKey,key=event.key.toLowerCase();
  if(mod&&key==='z'){event.preventDefault();setPreview(null);setHistory(h=>h?(event.shiftKey?redo(h):undo(h)):h);return;}
  if(mod&&key==='y'){event.preventDefault();setHistory(h=>h?redo(h):h);return;}
  if(mod&&key==='a'&&activePage){event.preventDefault();setSelection(activePage.elements.filter(el=>!el.locked).map(el=>el.id));return;}
  if(mod&&key==='d'){event.preventDefault();duplicateSelected();return;}
  const copy=()=>{const els=selectedEls.map(el=>structuredClone(el));clipboard.current={elements:els,assets:Object.fromEntries(els.flatMap(el=>el.type==='image'&&el.asset&&doc.assets[el.asset]?[[el.asset,doc.assets[el.asset]]]:[]))};};
  if(mod&&key==='c'&&selection.length){copy();return;}
  if(mod&&key==='x'&&selection.length){copy();removeSelected();return;}
  if(event.key==='Escape'){setSelection([]);return;}
  if(!selection.length)return;
  if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();removeSelected();return;}
  if(event.key==='Enter'&&selectedEls.length===1&&selectedEls[0].type==='text'){event.preventDefault();setEditingId(selectedEls[0].id);return;}
  const step=event.shiftKey?10:1;
  const delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key];
  if(delta){event.preventDefault();commit(current=>updateElements(current,selection,el=>el.locked?el:({...el,x:el.x+delta[0],y:el.y+delta[1]})),`nudge:${selection.join(',')}`);}
 };
 useEffect(()=>{const handler=(event:KeyboardEvent)=>keyRef.current(event);window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[]);
 const pasteRef=useRef<(event:ClipboardEvent)=>void>(()=>{});
 pasteRef.current=(event:ClipboardEvent)=>{
  if(editableTarget(event.target)||!doc)return;
  const file=Array.from(event.clipboardData?.files||[]).find(f=>f.type.startsWith('image/'));
  if(file){event.preventDefault();void readImage(file).then(src=>pickImage(src)).catch(()=>notify('这张图片读不了，请换一张'));return;}
  const copied=clipboard.current;
  if(copied&&activePage){event.preventDefault();const els=cloneElements(copied.elements,selection.length?14:0);addElements(activePage.id,els,copied.assets);}
 };
 useEffect(()=>{const handler=(event:ClipboardEvent)=>pasteRef.current(event);window.addEventListener('paste',handler);return()=>window.removeEventListener('paste',handler);},[]);

 // ——— Drops from the panels and the computer ———
 const DROP_TYPES=[IMAGE_DRAG_TYPE,ATTRACTION_DRAG_TYPE,PRESET_DRAG_TYPE,TEXT_DRAG_TYPE,SNAPSHOT_DRAG_TYPE,TEMPLATE_DRAG_TYPE,'Files'];
 const imageUnder=(target:EventTarget|null)=>(target as HTMLElement|null)?.closest?.<HTMLElement>('[data-type="image"]')?.dataset.elId;
 const onDragOver=(event:React.DragEvent<HTMLDivElement>)=>{if(!Array.from(event.dataTransfer.types).some(type=>DROP_TYPES.includes(type)))return;event.preventDefault();event.dataTransfer.dropEffect='copy';const types=event.dataTransfer.types;setDropTarget((types.includes(IMAGE_DRAG_TYPE)||types.includes('Files'))?imageUnder(event.target)||null:null);};
 const onDrop=async(event:React.DragEvent<HTMLDivElement>,page:DesignPage)=>{
  event.preventDefault();setDropTarget(null);setActivePageId(page.id);
  const at=pageCoords(page.id,event.clientX,event.clientY),data=event.dataTransfer;
  const template=data.getData(TEMPLATE_DRAG_TYPE);if(template){addTemplate(template as TemplateId,page.id);return;}
  const preset=data.getData(PRESET_DRAG_TYPE);if(preset){addPreset(preset as PresetId,page.id,at);return;}
  const words=data.getData(TEXT_DRAG_TYPE);if(words){addText(words,page.id,at);return;}
  const snapshot=data.getData(SNAPSHOT_DRAG_TYPE);if(snapshot){const item=(project.attractions||[]).find(a=>a.id===snapshot);if(item)addAttraction(item,page.id,at);return;}
  const libraryId=data.getData(ATTRACTION_DRAG_TYPE);
  if(libraryId){let found:Attraction[]=[];try{found=await loadAttractionDetails([libraryId],false)}catch{/* try the cloud next */}if(!found.length){try{found=await loadAttractionDetails([libraryId])}catch{/* reported below */}}if(!found[0]){notify('这个景点暂时载入不了，请稍后再试');return;}addAttraction(snapshotAttraction(found[0]),page.id,at);return;}
  let src=data.getData(IMAGE_DRAG_TYPE);
  const file=Array.from(data.files).find(f=>f.type.startsWith('image/'));
  if(!src&&file){try{src=await readImage(file);setUploads(current=>[{src,label:file.name},...current]);}catch{notify('这张图片读不了，请换一张');return;}}
  if(!src)return;
  const frame=imageUnder(event.target);
  if(frame){replaceImage(frame,src);setSelection([frame]);return;}
  void addImage(src,page.id,at);
 };
 const upload=async(files:FileList|null)=>{if(!files)return;const next:ImageItem[]=[];for(const file of Array.from(files)){try{next.push({src:await readImage(file),label:file.name})}catch{/* skip files that are not pictures */}}if(!next.length){notify('没有读到图片文件');return;}setUploads(current=>[...next,...current]);if(next.length===1)pickImage(next[0].src);else notify(`已上传 ${next.length} 张，点一下或拖到页面上使用`);};

 // ——— Pages ———
 const pageAction=(page:DesignPage,action:'up'|'down'|'copy'|'delete'|'add')=>{
  const index=pages.indexOf(page);
  if(action==='up')commit(current=>movePage(current,page.id,-1));
  if(action==='down')commit(current=>movePage(current,page.id,1));
  if(action==='copy'){commit(current=>duplicatePage(current,page.id));notify(`已复制第 ${index+1} 页`);}
  if(action==='delete'){commit(current=>removePage(current,page.id));setSelection([]);notify(`已删除第 ${index+1} 页`,true);}
  if(action==='add'){setActivePageId(page.id);setTab('templates');setPanelOpen(true);notify('在左边选一个模板，会加在这一页后面');}
 };
 const patchPage=(patch:Partial<DesignPage>)=>{if(activePage)commit(current=>({...current,pages:current.pages.map(page=>page.id===activePage.id?{...page,...patch}:page)}),patch.background?`bg:${activePage.id}`:undefined);};

 // ——— Export ———
 const exportPdf=()=>{
  if(!doc||!doc.pages.length)return;
  const left=placeholderCount(doc);
  if(left&&!window.confirm(`还有 ${left} 处示例文字或空图片框没有替换（页面上带虚线的地方）。仍然导出吗？`))return;
  setSelection([]);setEditingId(null);setExporting({done:0,total:doc.pages.length});
 };
 useEffect(()=>{
  if(!exporting||exporting.done>0)return;
  let active=true;
  const run=async()=>{
   await new Promise(resolve=>window.setTimeout(resolve,60));
   const nodes=Array.from(stageRef.current?.querySelectorAll<HTMLElement>('.ds-page')||[]);
   try{const {designPdf}=await import('./pdf');const blob=await designPdf(nodes,(done,total)=>{if(active)setExporting({done:Math.max(done,1),total})});download(blob,`${safeName(project.title||project.name)}.pdf`);notify('PDF 已导出');}
   catch(error){notify(`导出没有成功：${error instanceof Error?error.message:String(error)}`);}
   finally{if(active)setExporting(null);}
  };
  void run();
  return()=>{active=false};
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[exporting===null]);

 // ——— Images for the Images panel ———
 const nameOf=(a:AttractionSnapshot)=>lang==='zh'?a.nameZh||a.nameEn:a.nameEn||a.nameZh;
 const imageGroups=useMemo(()=>{
  const seen=new Set<string>();const keep=(items:ImageItem[])=>items.filter(item=>item.src&&!seen.has(item.src)&&seen.add(item.src));
  const projectItems=[...(project.coverImage?[{src:project.coverImage,label:'封面图片'}]:[]),...(project.overviewImage?[{src:project.overviewImage,label:'概览图片'}]:[]),...project.highlights.flatMap(h=>h.image?[{src:h.image,label:h.title||'亮点图片'}]:[]),...project.days.flatMap((d,i)=>d.image&&d.imageSource!=='sample'?[{src:d.image,label:`第 ${i+1} 天`}]:[]),...(project.attractions||[]).flatMap(a=>a.images.map(src=>({src,label:nameOf(a)})))];
  return [{title:'刚上传的',items:keep(uploads)},{title:'设计里已用的',items:keep(Object.values(doc?.assets||{}).map(src=>({src,label:'已用图片'})))},{title:'方案里的图片',items:keep(projectItems)},{title:'打开过的景点图片',items:keep(libraryImages)}];
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[uploads,libraryImages,doc?.assets,project.coverImage,project.overviewImage,project.highlights,project.days,project.attractions,lang]);
 const onDetail=useCallback((item:Attraction)=>setLibraryImages(current=>[...item.images.map(src=>({src,label:item.nameZh||item.nameEn})),...current.filter(old=>!item.images.includes(old.src))]),[]);

 const canUndo=Boolean(history?.past.length),canRedo=Boolean(history?.future.length);
 const rail=<nav className="ds-rail" aria-label="设计工具">{TABS.map(t=><button key={t.id} className={panelOpen&&tab===t.id?'active':''} onClick={()=>{if(panelOpen&&tab===t.id)setPanelOpen(false);else{setTab(t.id);setPanelOpen(true);}}}>{t.icon}<span>{t.label}</span></button>)}</nav>;

 if(!doc)return <div className="design-studio is-start">
  <div className="ds-start">
   <span className="ds-start-badge">新版设计画布</span>
   <h2>像 Canva 一样排方案：每个文字、图片都能自由拖动和缩放</h2>
   <p>这里是单独的设计稿，存在同一个方案里，不会改动旧版页面。</p>
   <div className="ds-lang"><span>模板文字</span><button className={lang==='en'?'active':''} onClick={()=>setLang('en')}>English</button><button className={lang==='zh'?'active':''} onClick={()=>setLang('zh')}>中文</button></div>
   <div className="ds-start-options">
    <button className="primary" onClick={generate}><Sparkles size={22}/><strong>用方案内容生成整套</strong><small>把已经填好的标题、图片、景点、行程和费用排成一整套页面，再逐页微调。</small></button>
    <button onClick={()=>startBlank('cover-photo')}><LayoutTemplate size={22}/><strong>从封面开始一页页搭</strong><small>先放一张封面，再从左边的模板里挑需要的页面。</small></button>
    <button onClick={()=>startBlank()}><FilePlus2 size={22}/><strong>空白开始</strong><small>一张白纸，自己放文字、图片和景点。</small></button>
   </div>
  </div>
 </div>;

 return <div className="design-studio">
  {rail}
  {panelOpen&&<aside className="ds-panel" aria-label={TAB_TITLE[tab]}>
   <header><strong>{TAB_TITLE[tab]}</strong><button aria-label="收起面板" onClick={()=>setPanelOpen(false)}><X size={16}/></button></header>
   {tab==='templates'&&<TemplatesPanel project={project} lang={lang} setLang={setLang} onAdd={id=>addTemplate(id)} onGenerate={generate}/>}
   {tab==='text'&&<TextPanel onAdd={id=>addPreset(id)}/>}
   {tab==='elements'&&<ElementsPanel onAdd={id=>addPreset(id)}/>}
   {tab==='attractions'&&<AttractionsPanel project={project} lang={lang} onAddAttraction={item=>addAttraction(item)} onUseImage={pickImage} onAddText={value=>addText(value)} onDetail={onDetail} onOpenLibrary={onOpenLibrary}/>}
   {tab==='images'&&<ImagesPanel images={imageGroups} replacing={Boolean(selectedImage)} onUpload={files=>void upload(files)} onUse={pickImage}/>}
   {tab==='layers'&&<LayersPanel page={activePage} selected={selectedSet} onSelect={(id,add)=>{setSelection(current=>add?(current.includes(id)?current.filter(x=>x!==id):[...current,id]):[id]);}} onToggleLock={id=>toggleLock([id])} onMove={(id,delta)=>commit(current=>moveLayer(current,[id],delta>0?'forward':'backward'))}/>}
  </aside>}
  <div className="ds-main">
   <div className="ds-topbar">
    <div className="ds-history"><button className="ds-tool" title="撤销（Ctrl+Z）" aria-label="撤销" disabled={!canUndo} onClick={()=>setHistory(h=>h?undo(h):h)}><Undo2 size={16}/></button><button className="ds-tool" title="重做（Ctrl+Shift+Z）" aria-label="重做" disabled={!canRedo} onClick={()=>setHistory(h=>h?redo(h):h)}><Redo2 size={16}/></button></div>
    {selectedEls.length?<ContextBar selected={selectedEls} actions={actions}/>:activePage?<PageBar page={activePage} onPatch={patchPage}/>:<div className="ds-context"/>}
    <div className="ds-zoom"><button className="ds-tool" aria-label="缩小" onClick={()=>{setAutoFit(false);setZoom(z=>Math.max(.25,Math.round((z-.1)*100)/100))}}><Minus size={14}/></button><button className="ds-zoom-value" title="适合宽度" onClick={()=>setAutoFit(true)}>{Math.round(zoom*100)}%</button><button className="ds-tool" aria-label="放大" onClick={()=>{setAutoFit(false);setZoom(z=>Math.min(3,Math.round((z+.1)*100)/100))}}><Plus size={14}/></button></div>
    <button className="ds-export" onClick={exportPdf} disabled={Boolean(exporting)}>{exporting?<LoaderCircle size={15} className="ds-spin"/>:<FileDown size={15}/>}{exporting?`导出中 ${exporting.done}/${exporting.total}`:'导出 PDF'}</button>
   </div>
   <div className="ds-canvas" ref={canvasRef} onPointerDown={event=>{if(event.target===event.currentTarget){setSelection([]);if(editingId)(document.activeElement as HTMLElement|null)?.blur();}}} onWheel={event=>{if(event.ctrlKey||event.metaKey){event.preventDefault();setAutoFit(false);setZoom(z=>Math.min(3,Math.max(.25,Math.round((z-event.deltaY*.002)*100)/100)));}}}>
    {pages.map((page,index)=>{
     const size=pageSize(page),active=page.id===activePage?.id;
     const sel=page.elements.filter(el=>selectedSet.has(el.id));
     const single=sel.length===1&&!editingId?sel[0]:undefined;
     return <section key={page.id} className={`ds-page-block${active?' is-active':''}`}>
      <header className="ds-page-head" style={{width:size.w*zoom}}>
       <span>第 {index+1} 页{page.orientation==='landscape'?' · 横版':''}</span>
       <div>
        <button title="上移" aria-label={`第 ${index+1} 页上移`} disabled={index===0} onClick={()=>pageAction(page,'up')}><ArrowUp size={14}/></button>
        <button title="下移" aria-label={`第 ${index+1} 页下移`} disabled={index===pages.length-1} onClick={()=>pageAction(page,'down')}><ArrowDown size={14}/></button>
        <button title="复制这一页" aria-label={`复制第 ${index+1} 页`} onClick={()=>pageAction(page,'copy')}><Copy size={14}/></button>
        <button title="删除这一页" aria-label={`删除第 ${index+1} 页`} onClick={()=>pageAction(page,'delete')}><Trash2 size={14}/></button>
        <button title="在后面加一页" aria-label={`在第 ${index+1} 页后面加一页`} onClick={()=>pageAction(page,'add')}><Plus size={14}/></button>
       </div>
      </header>
      <div className={`ds-frame${active?' is-active':''}`} data-frame-id={page.id} ref={node=>{if(node)frames.current.set(page.id,node);else frames.current.delete(page.id);}} style={{width:size.w*zoom,height:size.h*zoom}} onDragOver={onDragOver} onDragLeave={()=>setDropTarget(null)} onDrop={event=>void onDrop(event,page)}>
       <div className="ds-scaler" style={{transform:`scale(${zoom})`,['--zoom' as string]:zoom}}>
        <PageView page={page} assets={doc.assets} live interaction={{editingId,selected:selectedSet,onPointerDown:onElementDown,onDoubleClick:onElementDouble,onTextCommit:commitText}} onPointerDown={event=>onPageDown(event,page)} className={dropTarget?'is-dropping':undefined}/>
       </div>
       <div className="ds-overlay">
        {dropTarget&&(()=>{const el=page.elements.find(item=>item.id===dropTarget);return el?<div className="ds-drop-frame" style={{left:el.x*zoom,top:el.y*zoom,width:el.w*zoom,height:el.h*zoom,transform:el.rotation?`rotate(${el.rotation}deg)`:undefined}}><span>放到这里替换</span></div>:null;})()}
        {sel.length>1&&(()=>{const b=unionBounds(sel.map(boxOf));return <div className="ds-group-box" style={{left:b.x*zoom,top:b.y*zoom,width:b.w*zoom,height:b.h*zoom}}/>;})()}
        {sel.filter(el=>el.id!==editingId).map(el=>{const h=heightOf(el);return <div key={el.id} className={`ds-sel${el.locked?' is-locked':''}`} style={{left:el.x*zoom,top:el.y*zoom,width:el.w*zoom,height:h*zoom,transform:el.rotation?`rotate(${el.rotation}deg)`:undefined}}>
         {single?.id===el.id&&!el.locked&&<>
          {HANDLES.filter(handle=>el.type==='text'?handle.hx!==0:el.type==='logo'?handle.hx!==0&&handle.hy!==0:!(el.type==='shape'&&el.shape==='line'&&handle.hy!==0)).map(handle=><span key={`${handle.hx}${handle.hy}`} className={`ds-handle h${handle.hx}${handle.hy}${handle.hx&&handle.hy?' corner':handle.hx?' side-x':' side-y'}`} style={{left:`${(handle.hx+1)*50}%`,top:`${(handle.hy+1)*50}%`}} onPointerDown={event=>onHandleDown(event,el,handle)}/>)}
          <span className="ds-rotate" title="旋转（按住 Shift 可任意角度）" onPointerDown={event=>onRotateDown(event,el)}>↻</span>
          {preview&&drag.current&&drag.current.kind!=='marquee'&&<span className="ds-size-tip">{drag.current.kind==='rotate'?`${Math.round(el.rotation||0)}°`:`${Math.round(el.w)} × ${Math.round(h)}`}</span>}
         </>}
        </div>;})}
        {guides?.pageId===page.id&&guides.list.map((guide,i)=><div key={i} className={`ds-guide ${guide.axis}`} style={guide.axis==='x'?{left:guide.at*zoom}:{top:guide.at*zoom}}/>)}
        {marquee?.pageId===page.id&&<div className="ds-marquee" style={{left:marquee.x*zoom,top:marquee.y*zoom,width:marquee.w*zoom,height:marquee.h*zoom}}/>}
       </div>
      </div>
     </section>;
    })}
    <button className="ds-add-page" style={{width:maxPageWidth*zoom}} onClick={()=>{setActivePageId(pages[pages.length-1]?.id||null);setTab('templates');setPanelOpen(true);notify('在左边选一个模板，会加在最后');}}><Plus size={16}/>添加页面</button>
   </div>
  </div>
  {notice&&<div className="ds-toast" role="status">{notice.text}{notice.undo&&canUndo&&<button onClick={()=>{setHistory(h=>h?undo(h):h);setNotice(null);}}>撤销</button>}</div>}
  {exporting&&<div className="ds-export-stage" ref={stageRef} aria-hidden>{pages.map(page=><PageView key={page.id} page={page} assets={doc.assets}/>)}</div>}
 </div>;
}
