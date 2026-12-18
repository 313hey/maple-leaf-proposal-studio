import {useEffect,useMemo,useRef,useState} from 'react';
import {Check,Copy,ImagePlus,Plus,Search,X} from 'lucide-react';
import {imageFor,type Attraction,type AttractionSnapshot} from './attractions-types';
import {loadAttractionDetails,loadAttractionSummaries,loadLocalAttractions} from './attractions-store';
import {cloudEnabled,loadCloudAttractionImage} from './cloud-store';
import {mergeAttractionSummary,type AttractionSyncItem} from './attraction-sync';
import {ATTRACTION_DRAG_TYPE,IMAGE_DRAG_TYPE,type ImageDropTarget} from './canvas-drop';
import {readImage} from './image-utils';

type Picked={src:string;label:string};
type ProjectImage={src:string;label:string};

export function useCardImage(item:AttractionSyncItem){
 const ref=useRef<HTMLDivElement>(null);const [src,setSrc]=useState('');
 useEffect(()=>{let active=true;const local=item.summaryOnly?'':imageFor(item);setSrc(local||item.previewImage||'');if(local||!cloudEnabled||!item.summaryOnly)return;const load=()=>void loadCloudAttractionImage(item.id).then(image=>{if(active)setSrc(image)}).catch(()=>{});const node=ref.current;if(!node||!('IntersectionObserver'in window)){load();return()=>{active=false}}const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();load()}},{rootMargin:'180px'});observer.observe(node);return()=>{active=false;observer.disconnect()}},[item.id,item.updatedAt,item.summaryOnly,item.previewImage]);
 return {ref,src};
}

const dragImage=(event:React.DragEvent,src:string)=>{event.dataTransfer.setData(IMAGE_DRAG_TYPE,src);event.dataTransfer.effectAllowed='copy'};
const nameOf=(item:Attraction)=>item.nameZh&&item.nameEn?`${item.nameZh} · ${item.nameEn}`:item.nameZh||item.nameEn||'未命名景点';

function AttractionCard({item,added,open,detail,onToggle,onAdd,onPick}:{item:AttractionSyncItem;added:boolean;open:boolean;detail?:Attraction;onToggle:()=>void;onAdd:()=>void;onPick:(picked:Picked)=>void}){
 const {ref,src}=useCardImage(item);const [copied,setCopied]=useState('');
 const copy=(text:string,which:string)=>{void navigator.clipboard?.writeText(text).then(()=>{setCopied(which);window.setTimeout(()=>setCopied(''),1600)}).catch(()=>{})};
 const images=detail?.images||[];
 return <article className={`resource-card${open?' is-open':''}`} draggable onDragStart={event=>{event.dataTransfer.setData(ATTRACTION_DRAG_TYPE,item.id);event.dataTransfer.effectAllowed='copy'}}>
  <button className="resource-card-main" onClick={onToggle} aria-expanded={open}>
   <div className="resource-thumb" ref={ref}>{src?<img src={src} alt="" loading="lazy" draggable onDragStart={event=>{event.stopPropagation();dragImage(event,src)}}/>:<ImagePlus size={18}/>}</div>
   <span><strong>{item.nameZh||item.nameEn||'未命名景点'}</strong><small>{[item.nameZh&&item.nameEn?item.nameEn:'',item.city].filter(Boolean).join(' · ')}</small></span>
  </button>
  <button className={`resource-add${added?' is-added':''}`} disabled={added} onClick={onAdd} title={added?'已在方案的景点页中':'加入方案的景点页'}>{added?<><Check size={13}/>已加入</>:<><Plus size={13}/>加入</>}</button>
  {open&&<div className="resource-detail">
   {!detail?<p className="resource-muted">正在载入介绍和图片…</p>:<>
    {images.length>0&&<div className="resource-images">{images.map((image,i)=><img key={i} src={image} alt="" draggable onDragStart={event=>dragImage(event,image)} onClick={()=>onPick({src:image,label:nameOf(detail)})} title="拖到页面上，或点一下选择放到哪里"/>)}</div>}
    {detail.descriptionZh&&<p>{detail.descriptionZh}</p>}
    {detail.descriptionEn&&<p lang="en">{detail.descriptionEn}</p>}
    {!detail.descriptionZh&&!detail.descriptionEn&&<p className="resource-muted">这个景点还没有介绍。</p>}
    <div className="resource-copy">{detail.descriptionZh&&<button onClick={()=>copy(detail.descriptionZh,'zh')}><Copy size={12}/>{copied==='zh'?'已复制':'复制中文介绍'}</button>}{detail.descriptionEn&&<button onClick={()=>copy(detail.descriptionEn,'en')}><Copy size={12}/>{copied==='en'?'已复制':'复制英文介绍'}</button>}</div>
   </>}
  </div>}
 </article>;
}

export function ResourceDrawer({attractions,projectImages,days,notice,onAdd,onUseImage,onOpenLibrary,onClose}:{attractions:AttractionSnapshot[];projectImages:ProjectImage[];days:number;notice:string;onAdd:(item:Attraction)=>void;onUseImage:(src:string,target:ImageDropTarget)=>void;onOpenLibrary:()=>void;onClose:()=>void}){
 const [tab,setTab]=useState<'attractions'|'images'>('attractions');
 const [items,setItems]=useState<AttractionSyncItem[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [query,setQuery]=useState(''),[open,setOpen]=useState<string|null>(null),[details,setDetails]=useState<Record<string,Attraction>>({});
 const [picked,setPicked]=useState<Picked|null>(null),[uploads,setUploads]=useState<ProjectImage[]>([]);
 useEffect(()=>{
  let active=true;
  void loadLocalAttractions().then(local=>{if(!active)return;setItems(current=>{const merged=new Map(current.map(item=>[item.id,item]));for(const cached of local){const previous=merged.get(cached.id);if(!previous||cached.updatedAt>previous.updatedAt)merged.set(cached.id,cached)}return [...merged.values()]});if(!cloudEnabled||local.length)setLoading(false)}).catch(()=>{if(active)setLoading(false)});
  if(cloudEnabled)void loadAttractionSummaries().then(summaries=>{if(!active)return;setItems(current=>{const byId=new Map(current.map(item=>[item.id,item]));const remote=summaries.map(summary=>mergeAttractionSummary(summary,byId.get(summary.id)));const ids=new Set(summaries.map(s=>s.id));return [...remote,...current.filter(item=>!ids.has(item.id))]});setError('');setLoading(false)}).catch(()=>{if(active){setError('暂时连不上云端资源库，先显示本机已有的景点。');setLoading(false)}});
  return ()=>{active=false};
 },[]);
 const addedIds=useMemo(()=>new Set(attractions.map(a=>a.libraryId).filter(Boolean)),[attractions]);
 const filtered=useMemo(()=>{const q=query.trim().toLowerCase();const list=[...items].sort((a,b)=>(a.nameZh||a.nameEn).localeCompare(b.nameZh||b.nameEn,'zh'));if(!q)return list;return list.filter(item=>[item.nameZh,item.nameEn,item.city,item.category,...(item.tags||[]),...(item.aliases||[])].some(value=>value&&value.toLowerCase().includes(q)))},[items,query]);
 const detailFor=async(id:string):Promise<Attraction|undefined>=>{if(details[id])return details[id];let found:Attraction[]=[];try{found=await loadAttractionDetails([id],false)}catch{/* fall back below */}if(!found.length){try{found=await loadAttractionDetails([id])}catch{/* reported by caller */}}const item=found[0];if(item)setDetails(current=>({...current,[id]:item}));return item};
 const toggle=(id:string)=>{const next=open===id?null:id;setOpen(next);if(next)void detailFor(next)};
 const add=async(id:string)=>{const item=await detailFor(id);if(item)onAdd(item);else setError('这个景点暂时载入不了，请稍后再试。')};
 const libraryImages=useMemo(()=>Object.values(details).flatMap(item=>item.images.map(src=>({src,label:nameOf(item)}))),[details]);
 const allImages=[...uploads,...projectImages,...libraryImages].filter((image,i,list)=>image.src&&list.findIndex(other=>other.src===image.src)===i);
 const upload=async(files:FileList|null)=>{if(!files)return;const next:ProjectImage[]=[];for(const file of Array.from(files)){try{next.push({src:await readImage(file),label:file.name})}catch{/* skip non-images */}}setUploads(current=>[...next,...current]);setTab('images')};
 const use=(target:ImageDropTarget)=>{if(!picked)return;onUseImage(picked.src,target);setPicked(null)};
 return <aside className="resource-drawer" aria-label="资源库">
  <header><div><strong>资源库</strong><small>拖到页面上，或点一下使用</small></div><button aria-label="收起资源库" onClick={onClose}><X size={16}/></button></header>
  <div className="resource-tabs" role="tablist"><button role="tab" aria-selected={tab==='attractions'} className={tab==='attractions'?'active':''} onClick={()=>setTab('attractions')}>景点与介绍</button><button role="tab" aria-selected={tab==='images'} className={tab==='images'?'active':''} onClick={()=>setTab('images')}>图片</button></div>
  {notice&&<p className="resource-notice" role="status">{notice}</p>}
  {tab==='attractions'?<>
   <label className="resource-search"><Search size={14}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="搜索景点、城市或标签" aria-label="搜索资源库"/></label>
   {error&&<p className="resource-muted">{error}</p>}
   <div className="resource-list">{loading&&!items.length?<p className="resource-muted">正在从云端载入资源库…</p>:filtered.length===0?<p className="resource-muted">{items.length?'没有找到相关景点。':'资源库还没有景点。'}</p>:filtered.map(item=><AttractionCard key={item.id} item={item} added={addedIds.has(item.id)} open={open===item.id} detail={details[item.id]} onToggle={()=>toggle(item.id)} onAdd={()=>void add(item.id)} onPick={setPicked}/>)}</div>
   <button className="resource-manage" onClick={onOpenLibrary}>管理资源库（新增、编辑景点）</button>
  </>:<>
   <label className="resource-upload"><ImagePlus size={15}/>上传图片<input type="file" accept="image/*" multiple hidden onChange={event=>{void upload(event.target.files);event.target.value=''}}/></label>
   <div className="resource-image-grid">{allImages.length===0?<p className="resource-muted">这里会显示本方案已用的图片、你上传的图片，以及在「景点与介绍」里打开过的景点图片。</p>:allImages.map(image=><button key={image.src.slice(0,80)+image.label} className={picked?.src===image.src?'is-picked':''} onClick={()=>setPicked(image)} draggable onDragStart={event=>dragImage(event,image.src)} title={image.label}><img src={image.src} alt="" draggable={false}/></button>)}</div>
  </>}
  {picked&&<div className="resource-place"><div><img src={picked.src} alt=""/><span>把这张图片放到：</span><button aria-label="取消选择图片" onClick={()=>setPicked(null)}><X size={14}/></button></div><div className="resource-place-targets"><button onClick={()=>use({kind:'cover'})}>封面</button><button onClick={()=>use({kind:'overview'})}>概览页</button>{Array.from({length:days},(_,i)=><button key={i} onClick={()=>use({kind:'day',index:i})}>第 {i+1} 天</button>)}</div></div>}
 </aside>;
}
