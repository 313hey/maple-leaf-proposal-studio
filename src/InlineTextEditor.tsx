import React,{useLayoutEffect,useRef,useState} from 'react';

// Canva-style editing: a text box laid exactly over the text on the page, so the
// user types where the words appear. The proposal data stays the single source of
// truth; the box only commits its text back on blur or Enter.
export function InlineTextEditor({target,container,value,multiline,label,onCommit,onClose}:{target:HTMLElement;container:HTMLElement;value:string;multiline:boolean;label:string;onCommit:(value:string)=>void;onClose:()=>void}){
 const [text,setText]=useState(value);
 const box=useRef<HTMLTextAreaElement>(null);
 const done=useRef(false);
 const [style,setStyle]=useState<React.CSSProperties>({display:'none'});
 useLayoutEffect(()=>{
  const rect=target.getBoundingClientRect(),outer=container.getBoundingClientRect();
  const scale=target.offsetWidth?rect.width/target.offsetWidth:1;
  const css=getComputedStyle(target);
  setStyle({position:'absolute',left:rect.left-outer.left+container.scrollLeft-4,top:rect.top-outer.top+container.scrollTop-4,width:Math.max(rect.width+8,180),minHeight:rect.height+8,fontFamily:css.fontFamily,fontSize:parseFloat(css.fontSize)*scale,fontWeight:css.fontWeight,lineHeight:css.lineHeight==='normal'?1.3:`${parseFloat(css.lineHeight)*scale}px`,letterSpacing:css.letterSpacing==='normal'?undefined:`${parseFloat(css.letterSpacing)*scale}px`,textAlign:css.textAlign as React.CSSProperties['textAlign']});
  const node=box.current;if(node){node.focus();node.setSelectionRange(node.value.length,node.value.length)}
 },[target,container]);
 useLayoutEffect(()=>{const node=box.current;if(node){node.style.height='auto';node.style.height=`${node.scrollHeight}px`}},[text,style]);
 const finish=(save:boolean)=>{if(done.current)return;done.current=true;if(save&&text!==value)onCommit(multiline?text:text.replace(/\s*\n\s*/g,' '));onClose()};
 return <textarea ref={box} className="inline-text-editor" aria-label={label} style={style} value={text} rows={1}
  onChange={event=>setText(event.target.value)}
  onBlur={()=>finish(true)}
  onClick={event=>event.stopPropagation()}
  onKeyDown={event=>{event.stopPropagation();if(event.key==='Escape'){event.preventDefault();finish(false)}else if(event.key==='Enter'&&(!multiline||event.metaKey||event.ctrlKey)){event.preventDefault();finish(true)}}}/>;
}
