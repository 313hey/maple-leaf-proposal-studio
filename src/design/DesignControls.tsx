import React,{useEffect,useRef,useState} from 'react';
import {AlignCenter,AlignCenterHorizontal,AlignCenterVertical,AlignEndHorizontal,AlignEndVertical,AlignLeft,AlignRight,AlignStartHorizontal,AlignStartVertical,BringToFront,ChevronDown,Copy,Crop,Italic,Lock,LockOpen,Minus,Plus,RectangleHorizontal,RectangleVertical,Replace,SendToBack,Trash2,ArrowUpToLine,ArrowDownToLine,Bold,CaseUpper,Columns3,Rows3} from 'lucide-react';
import {PALETTE,type DesignElement,type DesignPage,type ImageElement,type LayerMove,type ShapeElement,type TextElement} from './model';
import type {Align} from './geometry';

function Popover({label,title,children,className}:{label:React.ReactNode;title:string;children:React.ReactNode;className?:string}){
 const [open,setOpen]=useState(false);const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{if(!open)return;const close=(event:PointerEvent)=>{if(ref.current&&!ref.current.contains(event.target as Node))setOpen(false)};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close)},[open]);
 return <div className={`ds-pop${className?` ${className}`:''}`} ref={ref}><button className={`ds-tool${open?' is-on':''}`} title={title} aria-label={title} aria-expanded={open} onClick={()=>setOpen(!open)}>{label}<ChevronDown size={11}/></button>{open&&<div className="ds-pop-body" onClick={event=>event.stopPropagation()}>{children}</div>}</div>;
}

const isHex=(value:string)=>/^#[0-9a-f]{6}$/i.test(value);
export function ColorControl({value,onChange,title,allowNone}:{value:string|undefined;onChange:(value:string)=>void;title:string;allowNone?:boolean}){
 const shown=value&&!value.includes('gradient')?value:undefined;
 return <Popover title={title} label={<span className="ds-swatch" style={{background:value||'transparent'}} data-empty={!value||undefined}/>}>
  <div className="ds-palette">{PALETTE.map(color=><button key={color} title={color} className={value===color?'is-on':''} style={{background:color}} onClick={()=>onChange(color)}/>)}
   {allowNone&&<button title="无" className={`ds-none${!value?' is-on':''}`} onClick={()=>onChange('')}/>}
  </div>
  <label className="ds-custom-color">自定义颜色<input type="color" value={shown&&isHex(shown.slice(0,7))?shown.slice(0,7):'#8a2018'} onChange={event=>onChange(event.target.value)}/></label>
 </Popover>;
}

function Stepper({value,onChange,step=1,min=1,max=200,title,suffix}:{value:number;onChange:(value:number)=>void;step?:number;min?:number;max?:number;title:string;suffix?:string}){
 const [draft,setDraft]=useState(String(value));
 useEffect(()=>setDraft(String(Math.round(value*10)/10)),[value]);
 const set=(next:number)=>{if(Number.isFinite(next))onChange(Math.min(max,Math.max(min,Math.round(next*10)/10)))};
 return <div className="ds-stepper" title={title}><button aria-label={`减小${title}`} onClick={()=>set(value-step)}><Minus size={12}/></button><input aria-label={title} value={draft} onChange={event=>setDraft(event.target.value)} onBlur={()=>set(Number(draft))} onKeyDown={event=>{event.stopPropagation();if(event.key==='Enter')set(Number(draft))}}/>{suffix&&<span>{suffix}</span>}<button aria-label={`增大${title}`} onClick={()=>set(value+step)}><Plus size={12}/></button></div>;
}

function Slider({label,value,min,max,step=1,onChange}:{label:string;value:number;min:number;max:number;step?:number;onChange:(value:number)=>void}){
 return <label className="ds-slider"><span>{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={event=>onChange(Number(event.target.value))}/><b>{Math.round(value*100)/100}</b></label>;
}

type Patch=(el:DesignElement)=>DesignElement;
export type ContextActions={
 patch:(fn:Patch,live?:boolean)=>void;
 layer:(move:LayerMove)=>void;
 align:(align:Align)=>void;
 distribute:(axis:'x'|'y')=>void;
 duplicate:()=>void;
 remove:()=>void;
 toggleLock:()=>void;
 replaceImage:()=>void;
};

const textPatch=(fn:(el:TextElement)=>Partial<TextElement>):Patch=>el=>el.type==='text'?{...el,...fn(el),placeholder:el.placeholder}:el;
const imagePatch=(fn:(el:ImageElement)=>Partial<ImageElement>):Patch=>el=>el.type==='image'?{...el,...fn(el)}:el;
const shapePatch=(fn:(el:ShapeElement)=>Partial<ShapeElement>):Patch=>el=>el.type==='shape'?{...el,...fn(el)}:el;

export function ContextBar({selected,actions}:{selected:DesignElement[];actions:ContextActions}){
 const first=selected[0];
 const all=(type:DesignElement['type'])=>selected.every(el=>el.type===type);
 const locked=selected.every(el=>el.locked);
 return <div className="ds-context">
  {all('text')&&first.type==='text'&&<>
   <select className="ds-select" aria-label="字体" value={first.font} onChange={event=>actions.patch(textPatch(()=>({font:event.target.value as TextElement['font']})))}><option value="serif">衬线 · 标题风格</option><option value="sans">无衬线 · 正文风格</option></select>
   <Stepper title="字号" value={first.size} min={5} max={160} onChange={size=>actions.patch(textPatch(()=>({size})))}/>
   <ColorControl title="文字颜色" value={first.color} onChange={color=>actions.patch(textPatch(()=>({color})))}/>
   <button className={`ds-tool${first.weight>=600?' is-on':''}`} title="加粗" aria-label="加粗" onClick={()=>actions.patch(textPatch(el=>({weight:el.weight>=600?400:700})))}><Bold size={15}/></button>
   <button className={`ds-tool${first.italic?' is-on':''}`} title="斜体" aria-label="斜体" onClick={()=>actions.patch(textPatch(el=>({italic:!el.italic})))}><Italic size={15}/></button>
   <button className={`ds-tool${first.uppercase?' is-on':''}`} title="英文全大写" aria-label="英文全大写" onClick={()=>actions.patch(textPatch(el=>({uppercase:!el.uppercase})))}><CaseUpper size={15}/></button>
   <div className="ds-seg">{(['left','center','right'] as const).map(align=><button key={align} className={`ds-tool${first.align===align?' is-on':''}`} title={align==='left'?'左对齐':align==='center'?'居中':'右对齐'} aria-label={align==='left'?'文字左对齐':align==='center'?'文字居中':'文字右对齐'} onClick={()=>actions.patch(textPatch(()=>({align})))}>{align==='left'?<AlignLeft size={15}/>:align==='center'?<AlignCenter size={15}/>:<AlignRight size={15}/>}</button>)}</div>
   <Popover title="间距" label={<span className="ds-tool-text">间距</span>}>
    <Slider label="行距" value={first.lineHeight} min={0.9} max={2.4} step={0.05} onChange={lineHeight=>actions.patch(textPatch(()=>({lineHeight})),true)}/>
    <Slider label="字距" value={first.letterSpacing||0} min={-0.05} max={0.4} step={0.01} onChange={letterSpacing=>actions.patch(textPatch(()=>({letterSpacing})),true)}/>
   </Popover>
   <ColorControl title="文字底色" allowNone value={first.background} onChange={background=>actions.patch(textPatch(()=>({background:background||undefined,padding:background?Math.max(6,(first.padding||0)):0})))}/>
  </>}
  {all('image')&&first.type==='image'&&<>
   <button className="ds-tool ds-tool-wide" onClick={actions.replaceImage}><Replace size={14}/>换图片</button>
   <div className="ds-seg"><button className={`ds-tool${first.fit==='cover'?' is-on':''}`} onClick={()=>actions.patch(imagePatch(()=>({fit:'cover'})))}>填满</button><button className={`ds-tool${first.fit==='contain'?' is-on':''}`} onClick={()=>actions.patch(imagePatch(()=>({fit:'contain'})))}>完整显示</button></div>
   <Popover title="调整画面位置" label={<span className="ds-tool-text"><Crop size={14}/>取景</span>}>
    <Slider label="左右" value={first.focusX} min={0} max={100} onChange={focusX=>actions.patch(imagePatch(()=>({focusX})),true)}/>
    <Slider label="上下" value={first.focusY} min={0} max={100} onChange={focusY=>actions.patch(imagePatch(()=>({focusY})),true)}/>
    <p className="ds-pop-note">图片框比照片窄时，用这里决定露出照片的哪一部分。</p>
   </Popover>
   <Popover title="圆角" label={<span className="ds-tool-text">圆角</span>}><Slider label="圆角" value={first.radius} min={0} max={Math.round(Math.min(first.w,first.h)/2)} onChange={radius=>actions.patch(imagePatch(()=>({radius})),true)}/></Popover>
   <button className={`ds-tool${first.grayscale?' is-on':''}`} onClick={()=>actions.patch(imagePatch(el=>({grayscale:!el.grayscale})))}>黑白</button>
  </>}
  {all('shape')&&first.type==='shape'&&<>
   <ColorControl title="填充颜色" value={first.fill} onChange={fill=>actions.patch(shapePatch(()=>({fill})))}/>
   <ColorControl title="边框颜色" allowNone value={first.stroke} onChange={stroke=>actions.patch(shapePatch(el=>({stroke:stroke||undefined,strokeWidth:stroke?Math.max(1,el.strokeWidth||1):0})))}/>
   {first.stroke&&<Stepper title="边框粗细" value={first.strokeWidth||1} min={0} max={20} onChange={strokeWidth=>actions.patch(shapePatch(()=>({strokeWidth})))}/>}
   {first.shape==='rect'&&<Popover title="圆角" label={<span className="ds-tool-text">圆角</span>}><Slider label="圆角" value={first.radius} min={0} max={Math.round(Math.min(first.w,first.h)/2)} onChange={radius=>actions.patch(shapePatch(()=>({radius})),true)}/></Popover>}
  </>}
  {all('logo')&&first.type==='logo'&&<div className="ds-seg"><button className={`ds-tool${first.variant==='color'?' is-on':''}`} onClick={()=>actions.patch(el=>el.type==='logo'?{...el,variant:'color'}:el)}>彩色</button><button className={`ds-tool${first.variant==='white'?' is-on':''}`} onClick={()=>actions.patch(el=>el.type==='logo'?{...el,variant:'white'}:el)}>白色</button></div>}
  <span className="ds-divider"/>
  <Popover title="透明度" label={<span className="ds-tool-text">透明度</span>}><Slider label="透明度" value={first.opacity??1} min={0.05} max={1} step={0.05} onChange={opacity=>actions.patch(el=>({...el,opacity}),true)}/></Popover>
  <Popover title="位置与对齐" label={<span className="ds-tool-text">位置</span>} className="ds-pop-right">
   <p className="ds-pop-title">{selected.length>1?'按选中的元素对齐':'在页面上对齐'}</p>
   <div className="ds-align-grid">
    <button onClick={()=>actions.align('left')}><AlignStartVertical size={15}/>左</button><button onClick={()=>actions.align('center')}><AlignCenterVertical size={15}/>水平居中</button><button onClick={()=>actions.align('right')}><AlignEndVertical size={15}/>右</button>
    <button onClick={()=>actions.align('top')}><AlignStartHorizontal size={15}/>上</button><button onClick={()=>actions.align('middle')}><AlignCenterHorizontal size={15}/>垂直居中</button><button onClick={()=>actions.align('bottom')}><AlignEndHorizontal size={15}/>下</button>
   </div>
   {selected.length>2&&<div className="ds-align-grid two"><button onClick={()=>actions.distribute('x')}><Columns3 size={15}/>水平等距</button><button onClick={()=>actions.distribute('y')}><Rows3 size={15}/>垂直等距</button></div>}
   <p className="ds-pop-title">图层</p>
   <div className="ds-align-grid two"><button onClick={()=>actions.layer('front')}><BringToFront size={15}/>置于顶层</button><button onClick={()=>actions.layer('back')}><SendToBack size={15}/>置于底层</button><button onClick={()=>actions.layer('forward')}><ArrowUpToLine size={15}/>上移一层</button><button onClick={()=>actions.layer('backward')}><ArrowDownToLine size={15}/>下移一层</button></div>
  </Popover>
  <button className="ds-tool" title="复制一份（Ctrl+D）" aria-label="复制一份" onClick={actions.duplicate}><Copy size={15}/></button>
  <button className={`ds-tool${locked?' is-on':''}`} title={locked?'解锁':'锁定（锁定后在页面上点不到，可在图层里解锁）'} aria-label={locked?'解锁':'锁定'} onClick={actions.toggleLock}>{locked?<Lock size={15}/>:<LockOpen size={15}/>}</button>
  <button className="ds-tool ds-danger" title="删除（Delete）" aria-label="删除" onClick={actions.remove}><Trash2 size={15}/></button>
 </div>;
}

export function PageBar({page,onPatch}:{page:DesignPage;onPatch:(patch:Partial<DesignPage>)=>void}){
 return <div className="ds-context">
  <span className="ds-context-label">页面</span>
  <ColorControl title="页面背景色" value={page.background} onChange={background=>onPatch({background:background||'#ffffff'})}/>
  <div className="ds-seg"><button className={`ds-tool${page.orientation==='portrait'?' is-on':''}`} title="竖版" onClick={()=>onPatch({orientation:'portrait'})}><RectangleVertical size={15}/>竖版</button><button className={`ds-tool${page.orientation==='landscape'?' is-on':''}`} title="横版" onClick={()=>onPatch({orientation:'landscape'})}><RectangleHorizontal size={15}/>横版</button></div>
  <span className="ds-context-hint">双击文字修改 · 拖动元素移动 · 拖角缩放 · Delete 删除 · Ctrl+Z 撤销</span>
 </div>;
}
