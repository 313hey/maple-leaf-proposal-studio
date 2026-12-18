// Ready-made elements for the Text and Elements panels.
import {BRAND,uid,type DesignElement} from './model.ts';
import {image,logo,shape,text} from './templates.ts';

export type PresetId='heading'|'subheading'|'body'|'kicker'|'number'|'quote'|'rect'|'rounded'|'circle'|'line'|'band'|'fade'|'frame'|'frame-round'|'logo'|'logo-white';
export const TEXT_PRESETS:{id:PresetId;label:string;sample:string}[]=[
 {id:'heading',label:'添加标题',sample:'标题'},
 {id:'subheading',label:'添加副标题',sample:'副标题'},
 {id:'body',label:'添加正文',sample:'正文'},
 {id:'kicker',label:'添加小标签',sample:'SECTION'},
 {id:'number',label:'大数字',sample:'08'},
 {id:'quote',label:'引用',sample:'“引用”'},
];
export const SHAPE_PRESETS:{id:PresetId;label:string}[]=[
 {id:'frame',label:'图片框'},
 {id:'frame-round',label:'圆形图片框'},
 {id:'rect',label:'矩形'},
 {id:'rounded',label:'圆角矩形'},
 {id:'circle',label:'圆形'},
 {id:'line',label:'分隔线'},
 {id:'band',label:'品牌色块'},
 {id:'fade',label:'照片渐变遮罩'},
 {id:'logo',label:'枫叶标志'},
 {id:'logo-white',label:'白色标志'},
];

/** A new element of a preset kind, centred on (cx, cy). */
export function presetElement(id:PresetId,cx:number,cy:number):DesignElement{
 const make=():DesignElement=>{switch(id){
  case 'heading':return text('',{x:0,y:0,w:380,font:'serif',size:28,lineHeight:1.2},'双击输入标题');
  case 'subheading':return text('',{x:0,y:0,w:320,size:15,weight:600,lineHeight:1.35},'双击输入副标题');
  case 'body':return text('',{x:0,y:0,w:300,size:10.5,lineHeight:1.6,color:BRAND.muted},'双击输入正文。拖动左右边缘可以调整宽度，拖动四个角可以整体放大缩小。');
  case 'kicker':return text('',{x:0,y:0,w:220,size:8,weight:700,letterSpacing:.19,uppercase:true,color:BRAND.clay},'SECTION LABEL');
  case 'number':return text('',{x:0,y:0,w:120,font:'serif',size:40,color:BRAND.red,lineHeight:1.1},'08');
  case 'quote':return text('',{x:0,y:0,w:320,font:'serif',size:16,italic:true,lineHeight:1.5},'“在这里写一句老师或学生的话。”');
  case 'rect':return shape({x:0,y:0,w:180,h:110,fill:BRAND.stone});
  case 'rounded':return shape({x:0,y:0,w:180,h:110,fill:BRAND.stone,radius:14});
  case 'circle':return shape({x:0,y:0,w:120,h:120,fill:BRAND.sand,shape:'ellipse'});
  case 'line':return shape({x:0,y:0,w:240,h:1.5,fill:'#cfc6bc',shape:'line'});
  case 'band':return shape({x:0,y:0,w:450,h:120,fill:BRAND.red});
  case 'fade':return shape({x:0,y:0,w:530,h:320,fill:'linear-gradient(180deg,#07151a00 0%,#07151acc 100%)'});
  case 'frame':return image('',{x:0,y:0,w:240,h:170});
  case 'frame-round':return image('',{x:0,y:0,w:150,h:150,radius:75});
  case 'logo':return logo({x:0,y:0,w:110});
  case 'logo-white':return logo({x:0,y:0,w:110,variant:'white'});
 }};
 const el=make();
 return {...el,id:uid(),x:Math.round(cx-el.w/2),y:Math.round(cy-el.h/2)};
}

export const elementLabel=(el:DesignElement):string=>el.type==='text'?(el.text.trim().split('\n')[0].slice(0,18)||'文字'):el.type==='image'?(el.asset?'图片':'图片框'):el.type==='logo'?'标志':el.shape==='ellipse'?'圆形':el.shape==='line'?'线条':'形状';
