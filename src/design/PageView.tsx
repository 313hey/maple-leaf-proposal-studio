import React,{useLayoutEffect,useRef} from 'react';
import {ImagePlus} from 'lucide-react';
import {BRAND_LOGO} from '../brand';
import {pageSize,type DesignElement,type DesignPage,type TextElement} from './model';

export const FONT_STACK={
 serif:"'Libre Baskerville','Songti SC','STSong','Noto Serif SC','SimSun',Georgia,serif",
 sans:"'DM Sans','PingFang SC','Hiragino Sans GB','Microsoft YaHei','Noto Sans SC',Arial,sans-serif",
};

export function textStyle(el:TextElement):React.CSSProperties{
 return {fontFamily:FONT_STACK[el.font],fontSize:el.size,fontWeight:el.weight,fontStyle:el.italic?'italic':'normal',color:el.color,textAlign:el.align,lineHeight:el.lineHeight,letterSpacing:el.letterSpacing?`${el.letterSpacing}em`:undefined,textTransform:el.uppercase?'uppercase':'none',background:el.background||undefined,padding:el.padding||0};
}

const frame=(el:DesignElement,auto=false):React.CSSProperties=>({position:'absolute',left:el.x,top:el.y,width:el.w,height:auto?'auto':el.h,transform:el.rotation?`rotate(${el.rotation}deg)`:undefined,opacity:el.opacity??1});

type Interaction={
 editingId?:string|null;
 selected?:Set<string>;
 onPointerDown?:(event:React.PointerEvent<HTMLElement>,el:DesignElement)=>void;
 onDoubleClick?:(event:React.MouseEvent<HTMLElement>,el:DesignElement)=>void;
 onTextCommit?:(el:TextElement,value:string)=>void;
};

function EditableText({el,onCommit}:{el:TextElement;onCommit:(value:string)=>void}){
 const ref=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const node=ref.current;if(!node)return;
  node.innerText=el.placeholder?'':el.text;node.focus();
  const range=document.createRange();range.selectNodeContents(node);if(el.placeholder)range.collapse(false);
  const selection=window.getSelection();selection?.removeAllRanges();selection?.addRange(range);
 // Only when editing starts: later renders must not move the caret.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[el.id]);
 const finish=()=>{const node=ref.current;if(!node)return;onCommit(node.innerText.replace(/\n$/,''));};
 return <div ref={ref} className="ds-el ds-text is-editing" data-el-id={el.id} data-type="text" contentEditable="plaintext-only" suppressContentEditableWarning spellCheck={false}
  style={{...frame(el,true),...textStyle(el),whiteSpace:'pre-wrap',overflowWrap:'break-word',minHeight:el.size*el.lineHeight}}
  onBlur={finish} onPointerDown={event=>event.stopPropagation()}
  onKeyDown={event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();(event.currentTarget as HTMLElement).blur();}}}
  onPaste={event=>{event.preventDefault();const value=event.clipboardData.getData('text/plain');document.execCommand('insertText',false,value);}}/>;
}

export function ElementView({el,assets,live,interaction}:{el:DesignElement;assets:Record<string,string>;live?:boolean;interaction?:Interaction}){
 const handlers=interaction&&!el.locked?{onPointerDown:(event:React.PointerEvent<HTMLElement>)=>interaction.onPointerDown?.(event,el),onDoubleClick:(event:React.MouseEvent<HTMLElement>)=>interaction.onDoubleClick?.(event,el)}:{};
 const cls=`ds-el ds-${el.type}${el.locked?' is-locked':''}${interaction?.selected?.has(el.id)?' is-selected':''}${el.placeholder?' is-placeholder':''}`;
 if(el.type==='text'){
  if(interaction?.editingId===el.id&&interaction.onTextCommit)return <EditableText el={el} onCommit={value=>interaction.onTextCommit!(el,value)}/>;
  return <div className={cls} data-el-id={el.id} data-type="text" {...handlers} style={{...frame(el,true),...textStyle(el),whiteSpace:'pre-wrap',overflowWrap:'break-word'}}>{el.text||'\u00a0'}</div>;
 }
 if(el.type==='image'){
  const src=el.asset?assets[el.asset]:'';
  return <div className={cls} data-el-id={el.id} data-type="image" {...handlers} style={{...frame(el),borderRadius:el.radius,overflow:'hidden',background:src?undefined:'#ece7e1'}}>
   {src?<img src={src} alt="" draggable={false} style={{width:'100%',height:'100%',objectFit:el.fit,objectPosition:`${el.focusX}% ${el.focusY}%`,filter:el.grayscale?'grayscale(1)':undefined,display:'block'}}/>
    :live?<span className="ds-frame-hint"><ImagePlus size={Math.max(14,Math.min(28,el.w/8))}/><small>拖入图片</small></span>:null}
  </div>;
 }
 if(el.type==='shape'){
  const border=el.stroke&&el.strokeWidth?`${el.strokeWidth}px solid ${el.stroke}`:undefined;
  return <div className={cls} data-el-id={el.id} data-type="shape" {...handlers} style={{...frame(el),background:el.fill,border,borderRadius:el.shape==='ellipse'?'50%':el.radius}}/>;
 }
 return <div className={cls} data-el-id={el.id} data-type="logo" {...handlers} style={frame(el)}><img src={BRAND_LOGO} alt="枫叶教育 Maple Leaf" draggable={false} style={{width:'100%',height:'100%',objectFit:'contain',display:'block',filter:el.variant==='white'?'brightness(0) invert(1)':undefined}}/></div>;
}

/** A page at its real size (530 × 750 for portrait). Scale it with a wrapper. */
export const PageView=React.forwardRef<HTMLDivElement,{page:DesignPage;assets:Record<string,string>;live?:boolean;interaction?:Interaction;className?:string;onPointerDown?:(event:React.PointerEvent<HTMLDivElement>)=>void}>(function PageView({page,assets,live,interaction,className,onPointerDown},ref){
 const size=pageSize(page);
 return <div ref={ref} className={`ds-page${className?` ${className}`:''}`} data-page-id={page.id} onPointerDown={onPointerDown} style={{width:size.w,height:size.h,background:page.background,position:'relative',overflow:'hidden'}}>
  {page.elements.map(el=><ElementView key={el.id} el={el} assets={assets} live={live} interaction={interaction}/>)}
 </div>;
});

/** A page drawn small, for template pickers and page lists. */
export function PageThumb({page,assets,width}:{page:DesignPage;assets:Record<string,string>;width:number}){
 const size=pageSize(page),scale=width/size.w;
 return <div className="ds-thumb" style={{width,height:size.h*scale}}><div style={{transform:`scale(${scale})`,transformOrigin:'0 0',width:size.w,height:size.h,pointerEvents:'none'}}><PageView page={page} assets={assets}/></div></div>;
}
