import {BRAND_LOGO} from '../brand';
import React,{useEffect,useMemo,useState} from 'react';
import {ArrowDown,ArrowUp,Eye,ImagePlus,Lock,LockOpen,Plus,Search,Sparkles,Type} from 'lucide-react';
import {imageFor,snapshotAttraction,type Attraction,type AttractionSnapshot} from '../attractions-types';
import {loadAttractionDetails,loadAttractionSummaries,loadLocalAttractions} from '../attractions-store';
import {cloudEnabled} from '../cloud-store';
import {mergeAttractionSummary,type AttractionSyncItem} from '../attraction-sync';
import {useCardImage} from '../ResourceDrawer';
import {ATTRACTION_DRAG_TYPE,IMAGE_DRAG_TYPE} from '../canvas-drop';
import type {ProjectData} from '../project-store';
import {PageThumb} from './PageView';
import {buildTemplate,TEMPLATES,type Lang,type TemplateId} from './templates';
import {emptyDoc,type DesignElement,type DesignPage} from './model';
import {elementLabel,SHAPE_PRESETS,TEXT_PRESETS,presetElement,type PresetId} from './presets';

export const PRESET_DRAG_TYPE='application/x-maple-design-preset';
export const TEXT_DRAG_TYPE='application/x-maple-text';
export const SNAPSHOT_DRAG_TYPE='application/x-maple-snapshot';
export const TEMPLATE_DRAG_TYPE='application/x-maple-template';

export type ImageItem={src:string;label:string};
const dragData=(event:React.DragEvent,type:string,value:string)=>{event.dataTransfer.setData(type,value);event.dataTransfer.effectAllowed='copy';};

export function TemplatesPanel({project,lang,setLang,onAdd,onGenerate}:{project:ProjectData;lang:Lang;setLang:(lang:Lang)=>void;onAdd:(id:TemplateId)=>void;onGenerate:()=>void}){
 const key=[project.id,project.title,project.subtitle,project.destination,project.coverImage.length,project.overviewImage.length,project.days.length,project.nights,(project.attractions||[]).length,project.highlights.length,project.fee,project.summary.length,lang].join('|');
 const previews=useMemo(()=>TEMPLATES.map(t=>{const built=buildTemplate(t.id,project,emptyDoc(),lang);return {...t,page:built.page,assets:built.doc.assets};}),
 // Rebuild only when content the templates show has changed.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 [key]);
 const groups=[...new Set(TEMPLATES.map(t=>t.group))];
 return <div className="ds-panel-body">
  <button className="ds-generate" onClick={onGenerate}><Sparkles size={16}/><span><strong>用方案内容生成整套</strong><small>封面、概览、亮点、景点、每日行程、费用一次排好</small></span></button>
  <div className="ds-lang"><span>模板文字</span><button className={lang==='en'?'active':''} onClick={()=>setLang('en')}>English</button><button className={lang==='zh'?'active':''} onClick={()=>setLang('zh')}>中文</button></div>
  {groups.map(group=><section key={group} className="ds-template-group"><h4>{group}</h4><div className="ds-template-grid">
   {previews.filter(t=>t.group===group).map(t=><button key={t.id} className="ds-template" title={`点击加到当前页后面，或拖到画布上`} onClick={()=>onAdd(t.id)} draggable onDragStart={event=>dragData(event,TEMPLATE_DRAG_TYPE,t.id)}>
    <PageThumb page={t.page} assets={t.assets} width={t.page.orientation==='landscape'?128:92}/><span>{t.label}</span>
   </button>)}
  </div></section>)}
  <p className="ds-hint">模板里会自动填上这个方案已有的标题、图片、景点和行程；没填的地方会留示例文字，导出前会提醒你。</p>
 </div>;
}

export function TextPanel({onAdd}:{onAdd:(id:PresetId)=>void}){
 return <div className="ds-panel-body">
  <div className="ds-text-presets">{TEXT_PRESETS.map(p=><button key={p.id} className={`ds-text-preset preset-${p.id}`} onClick={()=>onAdd(p.id)} draggable onDragStart={event=>dragData(event,PRESET_DRAG_TYPE,p.id)}>{p.label}</button>)}</div>
  <p className="ds-hint">点一下加到当前页中间，或直接拖到页面上想放的位置。双击页面上的文字就能改。</p>
 </div>;
}

export function ElementsPanel({onAdd}:{onAdd:(id:PresetId)=>void}){
 return <div className="ds-panel-body"><div className="ds-shape-grid">{SHAPE_PRESETS.map(p=>{const el=presetElement(p.id,0,0);return <button key={p.id} className="ds-shape-btn" onClick={()=>onAdd(p.id)} draggable onDragStart={event=>dragData(event,PRESET_DRAG_TYPE,p.id)} title={p.label}><span className={`ds-shape-swatch swatch-${p.id}`} style={el.type==='shape'?{background:el.fill,borderRadius:el.shape==='ellipse'?'50%':Math.min(el.radius,10),height:el.h<6?3:undefined,marginTop:el.h<6?18:undefined,marginBottom:el.h<6?19:undefined,border:el.stroke&&el.strokeWidth?`2px solid ${el.stroke}`:undefined}:el.type==='image'?{background:'#ece7e1',borderRadius:el.radius>=el.w/2?'50%':4,width:el.radius>=el.w/2?40:54}:el.type==='logo'&&el.variant==='white'?{background:'#8a2018',borderRadius:4}:undefined}>{el.type==='image'&&<ImagePlus size={16}/>}{el.type==='logo'&&<img src={BRAND_LOGO} alt="" draggable={false} style={{width:'80%',height:'80%',objectFit:'contain',filter:el.variant==='white'?'brightness(0) invert(1)':undefined}}/>}</span><small>{p.label}</small></button>;})}</div>
  <p className="ds-hint">图片框先占好位置，之后把照片拖进去就会自动裁切填满。</p>
 </div>;
}

const nameOf=(item:Attraction,lang:Lang)=>lang==='zh'?item.nameZh||item.nameEn||'未命名景点':item.nameEn||item.nameZh||'未命名景点';

function LibraryCard({item,lang,open,detail,onToggle,onAdd,onUseImage,onAddText}:{item:AttractionSyncItem;lang:Lang;open:boolean;detail?:Attraction;onToggle:()=>void;onAdd:()=>void;onUseImage:(src:string)=>void;onAddText:(text:string)=>void}){
 const {ref,src}=useCardImage(item);
 const blurbs=detail?[[detail.descriptionZh,'中文介绍'],[detail.descriptionEn,'英文介绍'],[detail.learningZh,'中文研学要点'],[detail.learningEn,'英文研学要点']].filter(([t])=>t?.trim()) as [string,string][]:[];
 return <article className={`ds-card${open?' is-open':''}`} draggable onDragStart={event=>dragData(event,ATTRACTION_DRAG_TYPE,item.id)}>
  <button className="ds-card-main" onClick={onToggle} aria-expanded={open}>
   <div className="ds-card-thumb" ref={ref}>{src?<img src={src} alt="" loading="lazy" draggable onDragStart={event=>{event.stopPropagation();dragData(event,IMAGE_DRAG_TYPE,src)}}/>:<ImagePlus size={16}/>}</div>
   <span><strong>{nameOf(item,lang)}</strong><small>{[lang==='zh'?item.nameEn:item.nameZh,item.city].filter(Boolean).join(' · ')}</small></span>
  </button>
  <button className="ds-card-add" onClick={onAdd} title="把这个景点整块放进当前页（照片、名称、介绍）"><Plus size={13}/>放入</button>
  {open&&<div className="ds-card-detail">{!detail?<p className="ds-muted">正在载入介绍和图片…</p>:<>
   {detail.images.length>0&&<div className="ds-card-images">{detail.images.map((image,i)=><img key={i} src={image} alt="" draggable onDragStart={event=>dragData(event,IMAGE_DRAG_TYPE,image)} onClick={()=>onUseImage(image)} title="点一下放进页面（选中图片框时会替换它），或拖到页面上"/>)}</div>}
   {blurbs.map(([t,label])=><div key={label} className="ds-blurb" draggable onDragStart={event=>dragData(event,TEXT_DRAG_TYPE,t)}><small>{label}</small><p>{t}</p><button onClick={()=>onAddText(t)}><Type size={12}/>放进页面</button></div>)}
   {!blurbs.length&&<p className="ds-muted">这个景点还没有介绍。</p>}
  </>}</div>}
 </article>;
}

function ProjectAttraction({item,lang,onAdd}:{item:AttractionSnapshot;lang:Lang;onAdd:()=>void}){
 const src=imageFor(item);
 return <button className="ds-mini" onClick={onAdd} draggable onDragStart={event=>dragData(event,SNAPSHOT_DRAG_TYPE,item.id)} title="点一下或拖到页面上">
  <span className="ds-card-thumb">{src?<img src={src} alt="" draggable={false}/>:<ImagePlus size={14}/>}</span><span>{nameOf(item,lang)}</span>
 </button>;
}

export function AttractionsPanel({project,lang,onAddAttraction,onUseImage,onAddText,onDetail,onOpenLibrary}:{project:ProjectData;lang:Lang;onAddAttraction:(item:AttractionSnapshot)=>void;onUseImage:(src:string)=>void;onAddText:(text:string)=>void;onDetail:(item:Attraction)=>void;onOpenLibrary:()=>void}){
 const [items,setItems]=useState<AttractionSyncItem[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [query,setQuery]=useState(''),[open,setOpen]=useState<string|null>(null),[details,setDetails]=useState<Record<string,Attraction>>({});
 useEffect(()=>{
  let active=true;
  void loadLocalAttractions().then(local=>{if(!active)return;setItems(current=>{const merged=new Map(current.map(item=>[item.id,item]));for(const cached of local){const previous=merged.get(cached.id);if(!previous||cached.updatedAt>previous.updatedAt)merged.set(cached.id,cached)}return [...merged.values()]});if(!cloudEnabled||local.length)setLoading(false)}).catch(()=>{if(active)setLoading(false)});
  if(cloudEnabled)void loadAttractionSummaries().then(summaries=>{if(!active)return;setItems(current=>{const byId=new Map(current.map(item=>[item.id,item]));const remote=summaries.map(summary=>mergeAttractionSummary(summary,byId.get(summary.id)));const ids=new Set(summaries.map(s=>s.id));return [...remote,...current.filter(item=>!ids.has(item.id))]});setError('');setLoading(false)}).catch(()=>{if(active){setError('暂时连不上云端资源库，先显示本机已有的景点。');setLoading(false)}});
  return ()=>{active=false};
 },[]);
 const filtered=useMemo(()=>{const q=query.trim().toLowerCase();const list=[...items].sort((a,b)=>(a.nameZh||a.nameEn).localeCompare(b.nameZh||b.nameEn,'zh'));if(!q)return list;return list.filter(item=>[item.nameZh,item.nameEn,item.city,item.category,...(item.tags||[]),...(item.aliases||[])].some(value=>value&&value.toLowerCase().includes(q)))},[items,query]);
 const detailFor=async(id:string):Promise<Attraction|undefined>=>{if(details[id])return details[id];let found:Attraction[]=[];try{found=await loadAttractionDetails([id],false)}catch{/* try the cloud next */}if(!found.length){try{found=await loadAttractionDetails([id])}catch{/* reported below */}}const item=found[0];if(item){setDetails(current=>({...current,[id]:item}));onDetail(item);}return item};
 const toggle=(id:string)=>{const next=open===id?null:id;setOpen(next);if(next)void detailFor(next)};
 const add=async(id:string)=>{const item=await detailFor(id);if(item)onAddAttraction(snapshotAttraction(item));else setError('这个景点暂时载入不了，请稍后再试。')};
 const inProject=project.attractions||[];
 const q=query.trim().toLowerCase();
 const shownProject=q?inProject.filter(a=>[a.nameZh,a.nameEn,a.city].some(v=>v&&v.toLowerCase().includes(q))):inProject;
 return <div className="ds-panel-body">
  <label className="ds-search"><Search size={14}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="搜索景点、城市或标签" aria-label="搜索景点"/></label>
  {shownProject.length>0&&<section><h4>这个方案已选的景点</h4><div className="ds-mini-list">{shownProject.map(item=><ProjectAttraction key={item.id} item={item} lang={lang} onAdd={()=>onAddAttraction(item)}/>)}</div></section>}
  <section><h4>资源库</h4>
   {error&&<p className="ds-muted">{error}</p>}
   <div className="ds-card-list">{loading&&!items.length?<p className="ds-muted">正在从云端载入资源库…</p>:filtered.length===0?<p className="ds-muted">{items.length?'没有找到相关景点。':'资源库还没有景点。'}</p>:filtered.map(item=><LibraryCard key={item.id} item={item} lang={lang} open={open===item.id} detail={details[item.id]} onToggle={()=>toggle(item.id)} onAdd={()=>void add(item.id)} onUseImage={onUseImage} onAddText={onAddText}/>)}</div>
  </section>
  <button className="ds-link" onClick={onOpenLibrary}>管理资源库（新增、编辑景点）</button>
 </div>;
}

export function ImagesPanel({images,replacing,onUpload,onUse}:{images:{title:string;items:ImageItem[]}[];replacing:boolean;onUpload:(files:FileList|null)=>void;onUse:(src:string)=>void}){
 const any=images.some(group=>group.items.length);
 return <div className="ds-panel-body">
  <label className="ds-upload"><ImagePlus size={15}/>上传图片<input type="file" accept="image/*" multiple hidden onChange={event=>{onUpload(event.target.files);event.target.value=''}}/></label>
  {replacing&&<p className="ds-replace-note">已选中一张图片：点下面任意一张就会替换它。</p>}
  {!any&&<p className="ds-muted">这里会显示方案已用的图片、你上传的图片，以及在「景点」里打开过的景点图片。也可以直接把电脑里的图片拖到页面上。</p>}
  {images.filter(group=>group.items.length).map(group=><section key={group.title}><h4>{group.title}</h4><div className="ds-image-grid">{group.items.map(image=><button key={image.src.slice(-60)+image.label} onClick={()=>onUse(image.src)} draggable onDragStart={event=>dragData(event,IMAGE_DRAG_TYPE,image.src)} title={image.label}><img src={image.src} alt="" draggable={false} loading="lazy"/></button>)}</div></section>)}
 </div>;
}

export function LayersPanel({page,selected,onSelect,onToggleLock,onMove}:{page:DesignPage|undefined;selected:Set<string>;onSelect:(id:string,add:boolean)=>void;onToggleLock:(id:string)=>void;onMove:(id:string,delta:1|-1)=>void}){
 if(!page)return <div className="ds-panel-body"><p className="ds-muted">先点一下某一页。</p></div>;
 const list=[...page.elements].reverse();
 return <div className="ds-panel-body">
  <p className="ds-hint">上面的盖在下面的上面。锁定的元素在页面上点不到，可以在这里选中或解锁。</p>
  <ul className="ds-layers">{list.map((el:DesignElement,i)=><li key={el.id} className={selected.has(el.id)?'is-selected':''}>
   <button className="ds-layer-name" onClick={event=>onSelect(el.id,event.shiftKey)}><Eye size={12}/>{elementLabel(el)}</button>
   <button aria-label="上移一层" title="上移一层" disabled={i===0} onClick={()=>onMove(el.id,1)}><ArrowUp size={12}/></button>
   <button aria-label="下移一层" title="下移一层" disabled={i===list.length-1} onClick={()=>onMove(el.id,-1)}><ArrowDown size={12}/></button>
   <button aria-label={el.locked?'解锁':'锁定'} title={el.locked?'解锁':'锁定'} className={el.locked?'is-on':''} onClick={()=>onToggleLock(el.id)}>{el.locked?<Lock size={12}/>:<LockOpen size={12}/>}</button>
  </li>)}</ul>
  {!list.length&&<p className="ds-muted">这一页还是空的。</p>}
 </div>;
}
