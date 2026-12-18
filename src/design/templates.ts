// Page templates. Each one lays out real proposal content as free elements
// that can then be moved, resized and restyled like any other element.
import type {ProjectData} from '../project-store.ts';
import type {AttractionSnapshot} from '../attractions-types.ts';
import type {DayData} from '../itinerary.tsx';
import {BRAND,PAGE_SIZE,addAsset,uid,type DesignDoc,type DesignElement,type DesignPage,type ImageElement,type LogoElement,type Orientation,type ShapeElement,type TextElement} from './model.ts';

export type Lang='en'|'zh';
const isCjk=(ch:string)=>/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(ch);

/** Rough rendered height of a text block; good enough to lay out a template. */
export function estimateTextHeight(text:string,width:number,size:number,lineHeight=1.4,font:'serif'|'sans'='sans'):number{
 const latin=font==='serif'?.56:.52;
 let lines=0;
 for(const paragraph of (text||' ').split('\n')){
  let line=0,count=1;
  for(const word of paragraph.split(/(\s+|(?=[\u2e80-\u9fff]))/)){
   if(!word)continue;
   const w=[...word].reduce((sum,ch)=>sum+(isCjk(ch)?size:size*latin),0);
   if(line+w>width&&line>0){count++;line=w;}else line+=w;
  }
  lines+=count;
 }
 return Math.ceil(lines*size*lineHeight)+2;
}
/** The largest font size (down to a floor) at which text fits a box. */
export function fitFontSize(text:string,width:number,height:number,size:number,min=8,lineHeight=1.4,font:'serif'|'sans'='sans'):number{
 let s=size;
 while(s>min&&estimateTextHeight(text,width,s,lineHeight,font)>height)s-=.5;
 return s;
}

type TextOpts=Partial<Omit<TextElement,'type'|'text'>>&{x:number;y:number;w:number};
export function text(value:string,o:TextOpts,placeholderText?:string):TextElement{
 const shown=value.trim()?value:(placeholderText??'');
 const size=o.size??12,font=o.font??'sans',lineHeight=o.lineHeight??(font==='serif'?1.25:1.45);
 return {id:uid(),type:'text',font,size,weight:o.weight??400,color:o.color??BRAND.ink,align:o.align??'left',lineHeight,letterSpacing:o.letterSpacing,uppercase:o.uppercase,italic:o.italic,background:o.background,padding:o.padding,rotation:o.rotation,opacity:o.opacity,locked:o.locked,
  x:o.x,y:o.y,w:o.w,h:o.h??estimateTextHeight(shown,o.w-(o.padding||0)*2,size,lineHeight,font)+(o.padding||0)*2,text:shown,placeholder:!value.trim()&&placeholderText!==undefined?true:undefined};
}
export const kicker=(value:string,o:TextOpts)=>text(value,{size:8,weight:700,letterSpacing:.19,uppercase:true,color:BRAND.clay,...o});
export function image(asset:string,o:Partial<Omit<ImageElement,'type'|'asset'>>&{x:number;y:number;w:number;h:number}):ImageElement{
 return {id:uid(),type:'image',asset,fit:'cover',focusX:50,focusY:50,radius:0,...o,placeholder:asset?undefined:true};
}
export function shape(o:Partial<Omit<ShapeElement,'type'>>&{x:number;y:number;w:number;h:number}):ShapeElement{
 return {id:uid(),type:'shape',shape:'rect',fill:BRAND.stone,radius:0,...o};
}
export function logo(o:Partial<Omit<LogoElement,'type'>>&{x:number;y:number;w:number}):LogoElement{
 return {id:uid(),type:'logo',variant:'color',h:o.w*214/362,...o};
}

export type TemplateContext={project:ProjectData;lang:Lang;doc:DesignDoc};
type Built={doc:DesignDoc;page:DesignPage};
const L=(lang:Lang,en:string,zh:string)=>lang==='zh'?zh:en;
const pad2=(n:number)=>String(n).padStart(2,'0');

/** Registers a picture with the document and returns its key ('' when there is none). */
function asset(ctx:TemplateContext,src:string|undefined):string{
 if(!src)return '';
 const {doc,key}=addAsset(ctx.doc,src);ctx.doc=doc;return key;
}
const page=(orientation:Orientation,background:string,elements:DesignElement[]):DesignPage=>({id:uid(),orientation,background,elements});
const footer=(n:string|number,lang:Lang,dark=false):DesignElement[]=>[
 shape({x:40,y:712,w:450,h:1,fill:dark?'#ffffff55':BRAND.line}),
 text(L(lang,'Maple Leaf Edu-Travel','枫叶研学'),{x:40,y:720,w:250,size:7,letterSpacing:.12,uppercase:true,color:dark?'#ffffffaa':BRAND.muted}),
 text(String(n),{x:410,y:720,w:80,size:7,align:'right',color:dark?'#ffffffaa':BRAND.muted}),
];

const attractionName=(a:AttractionSnapshot,lang:Lang)=>lang==='zh'?a.nameZh||a.nameEn:a.nameEn||a.nameZh;
const attractionText=(a:AttractionSnapshot,lang:Lang)=>lang==='zh'?a.descriptionZh||a.descriptionEn:a.descriptionEn||a.descriptionZh;
const attractionTags=(a:AttractionSnapshot,lang:Lang)=>{const shown=lang==='zh'?a.presentation?.highlightsZh:a.presentation?.highlightsEn;if(shown?.length)return shown;const raw=lang==='zh'?a.learningZh||a.learningEn:a.learningEn||a.learningZh;return raw.split(/[;；\n]|(?:\s*[,，、]\s*)/).map(s=>s.trim()).filter(s=>s&&s.length<=40).slice(0,4);};
const attractionImage=(a:AttractionSnapshot)=>a.images[a.coverIndex]||a.images[0]||'';

// ——— Covers ———
export function coverPhoto(ctx:TemplateContext):DesignPage{
 const p=ctx.project,{lang}=ctx,dur=p.days.length;
 return page('portrait',BRAND.night,[
  image(asset(ctx,p.coverImage),{x:0,y:0,w:530,h:750}),
  shape({x:0,y:0,w:530,h:750,fill:'linear-gradient(180deg,#111d2399 0%,#13252b15 37%,#07151acb 79%,#07151ae8 100%)',locked:true}),
  logo({x:40,y:36,w:104,variant:'white'}),
  text(L(lang,'Study Tour Proposal','研学方案'),{x:290,y:42,w:200,size:8,letterSpacing:.14,uppercase:true,align:'right',color:'#ffffffd9'}),
  shape({x:42,y:338,w:43,h:2,fill:BRAND.sand}),
  text(L(lang,'Programme Proposal','项目方案'),{x:42,y:354,w:300,size:9,letterSpacing:.25,uppercase:true,color:'#e4c7b4'}),
  text(p.title,{x:40,y:378,w:420,font:'serif',size:40,lineHeight:1.12,color:BRAND.white},L(lang,'Programme title','方案标题')),
  text(p.subtitle,{x:42,y:520,w:400,size:13,lineHeight:1.5,color:'#ffffffe6'},L(lang,'A short line about the programme','一句话介绍这个项目')),
  shape({x:42,y:646,w:446,h:1,fill:'#ffffff88'}),
  text(L(lang,'Destinations','目的地'),{x:42,y:662,w:220,size:7,letterSpacing:.18,uppercase:true,color:'#ffffffb3'}),
  text(p.destination,{x:42,y:676,w:250,size:13,weight:600,color:BRAND.white},L(lang,'Destination','目的地')),
  text(L(lang,'Duration','行程'),{x:320,y:662,w:170,size:7,letterSpacing:.18,uppercase:true,color:'#ffffffb3'}),
  text(L(lang,`${dur} days · ${p.nights} nights`,`${dur} 天 ${p.nights} 晚`),{x:320,y:676,w:170,size:13,weight:600,color:BRAND.white}),
 ]);
}
export function coverSplit(ctx:TemplateContext):DesignPage{
 const p=ctx.project,{lang}=ctx;
 return page('portrait',BRAND.red,[
  image(asset(ctx,p.coverImage),{x:200,y:0,w:330,h:750}),
  logo({x:36,y:40,w:110,variant:'white'}),
  text(L(lang,'Study Tour Proposal','研学方案'),{x:36,y:300,w:200,size:8,letterSpacing:.2,uppercase:true,color:'#f1d3c2'}),
  text(p.title,{x:36,y:322,w:300,font:'serif',size:34,lineHeight:1.12,color:BRAND.white,background:BRAND.red,padding:12},L(lang,'Programme title','方案标题')),
  text(p.subtitle,{x:36,y:470,w:150,size:11,lineHeight:1.5,color:'#ffffffde'},L(lang,'A short line about the programme','一句话介绍这个项目')),
  text(p.destination,{x:36,y:660,w:150,size:12,weight:600,color:BRAND.white},L(lang,'Destination','目的地')),
  text(L(lang,`${p.days.length} days · ${p.nights} nights`,`${p.days.length} 天 ${p.nights} 晚`),{x:36,y:682,w:150,size:10,color:'#ffffffcc'}),
 ]);
}
export function coverMinimal(ctx:TemplateContext):DesignPage{
 const p=ctx.project,{lang}=ctx;
 return page('portrait',BRAND.paper,[
  logo({x:40,y:40,w:96}),
  text(L(lang,'Study Tour Proposal','研学方案'),{x:290,y:46,w:200,size:8,letterSpacing:.16,uppercase:true,align:'right',color:BRAND.clay}),
  text(p.title,{x:40,y:130,w:450,font:'serif',size:38,lineHeight:1.12,color:BRAND.ink},L(lang,'Programme title','方案标题')),
  text(p.subtitle,{x:40,y:262,w:420,size:13,lineHeight:1.5,color:BRAND.muted},L(lang,'A short line about the programme','一句话介绍这个项目')),
  image(asset(ctx,p.coverImage),{x:40,y:340,w:450,h:320,radius:4}),
  text(p.destination,{x:40,y:680,w:300,size:11,weight:600,color:BRAND.red},L(lang,'Destination','目的地')),
  text(L(lang,`${p.days.length} days · ${p.nights} nights`,`${p.days.length} 天 ${p.nights} 晚`),{x:340,y:680,w:150,size:11,align:'right',color:BRAND.muted}),
 ]);
}

// ——— Inside pages ———
export function overviewPage(ctx:TemplateContext,n:number|string=2):DesignPage{
 const p=ctx.project,{lang}=ctx,summarySize=fitFontSize(p.summary||' ',450,110,11.5,8);
 const metrics:[string,string][]=[[pad2(p.days.length),L(lang,'Days of discovery','天行程')],[pad2(p.nights),L(lang,'Nights','晚住宿')],...(p.featureValue||p.featureLabel?[[p.featureValue,p.featureLabel] as [string,string]]:[])];
 return page('portrait',BRAND.white,[
  logo({x:40,y:34,w:70}),
  kicker(L(lang,'01 / The programme','01 / 项目概览'),{x:40,y:88,w:300}),
  text(p.overviewHeadline,{x:40,y:106,w:450,font:'serif',size:24,lineHeight:1.25},L(lang,'What this programme is about','这个项目讲什么')),
  text(p.summary,{x:40,y:184,w:450,size:summarySize,lineHeight:1.55,color:BRAND.muted},L(lang,'Describe the programme in two or three sentences.','用两三句话介绍这个项目。')),
  image(asset(ctx,p.overviewImage||p.coverImage),{x:40,y:304,w:450,h:200,radius:2}),
  ...metrics.flatMap(([value,label],i)=>[
   text(value,{x:40+i*152,y:524,w:140,font:'serif',size:28,color:BRAND.red}),
   text(label,{x:40+i*152,y:562,w:140,size:7,letterSpacing:.16,uppercase:true,color:BRAND.muted}),
  ]),
  shape({x:40,y:590,w:450,h:1,fill:BRAND.line}),
  kicker(L(lang,'At a glance','基本信息'),{x:40,y:604,w:200}),
  text([p.destination,L(lang,`${p.days.length} days · ${p.nights} nights`,`${p.days.length} 天 ${p.nights} 晚`),p.audience?L(lang,`For ${p.audience}`,`面向 ${p.audience}`):''].filter(Boolean).join('\n'),{x:40,y:620,w:200,size:10,lineHeight:1.6}),
  kicker(L(lang,'Learning intent','学习方向'),{x:260,y:604,w:230}),
  text(p.learningIntent,{x:260,y:620,w:230,size:fitFontSize(p.learningIntent||' ',230,84,10,7.5),lineHeight:1.55,color:BRAND.muted},L(lang,'What students will learn','学生会学到什么')),
  ...footer(n,lang),
 ]);
}

export function highlightsPage(ctx:TemplateContext,items:ProjectData['highlights'],n:number|string=3):DesignPage{
 const {lang}=ctx,list=items.length?items.slice(0,4):[{num:'01',title:'',text:''},{num:'02',title:'',text:''}];
 const cell=(h:typeof list[number],i:number):DesignElement[]=>{
  const x=40+(i%2)*232,y=150+Math.floor(i/2)*276;
  return [
   image(asset(ctx,h.image),{x,y,w:218,h:130,radius:2}),
   text(h.num||pad2(i+1),{x,y:y+142,w:40,font:'serif',size:18,color:BRAND.red}),
   text(h.title,{x,y:y+168,w:218,size:12,weight:700,lineHeight:1.35},L(lang,'Highlight','亮点标题')),
   text(h.text,{x,y:y+190,w:218,size:fitFontSize(h.text||' ',218,74,9.5,7.5),lineHeight:1.5,color:BRAND.muted},L(lang,'Why it matters for students','为什么值得体验')),
  ];
 };
 return page('portrait',BRAND.white,[
  logo({x:40,y:34,w:70}),
  kicker(L(lang,'02 / Programme highlights','02 / 项目亮点'),{x:40,y:88,w:300}),
  text(L(lang,'Programme Highlights','项目亮点'),{x:40,y:106,w:450,font:'serif',size:24}),
  ...list.flatMap(cell),
  ...footer(n,lang),
 ]);
}

/** One attraction block (photo, name, place, description, tags) inside a box. */
export function attractionBlock(ctx:TemplateContext,a:AttractionSnapshot|undefined,box:{x:number;y:number;w:number;h:number},vertical=false):DesignElement[]{
 const {lang}=ctx,name=a?attractionName(a,lang):'',desc=a?attractionText(a,lang):'',tags=a?attractionTags(a,lang):[],place=a?[a.city,a.country].filter(Boolean).join(' · '):'';
 if(vertical){
  const imgH=Math.round(box.h*.5);
  return [
   image(asset(ctx,a&&attractionImage(a)),{x:box.x,y:box.y,w:box.w,h:imgH,radius:2}),
   text(place,{x:box.x,y:box.y+imgH+14,w:box.w,size:7.5,letterSpacing:.16,uppercase:true,color:BRAND.clay}),
   text(name,{x:box.x,y:box.y+imgH+28,w:box.w,font:'serif',size:20,lineHeight:1.2},L(lang,'Attraction name','景点名称')),
   text(desc,{x:box.x,y:box.y+imgH+64,w:box.w,size:fitFontSize(desc||' ',box.w,box.h-imgH-110,10.5,7.5),lineHeight:1.55,color:BRAND.muted},L(lang,'What students see and do here','学生在这里看什么、做什么')),
   ...(tags.length?[text(tags.join('   ·   '),{x:box.x,y:box.y+box.h-26,w:box.w,size:8.5,weight:600,color:BRAND.red})]:[]),
  ];
 }
 const imgW=Math.round(box.w*.44),tx=box.x+imgW+18,tw=box.w-imgW-18;
 return [
  image(asset(ctx,a&&attractionImage(a)),{x:box.x,y:box.y,w:imgW,h:box.h,radius:2}),
  text(place,{x:tx,y:box.y+2,w:tw,size:7.5,letterSpacing:.16,uppercase:true,color:BRAND.clay}),
  text(name,{x:tx,y:box.y+16,w:tw,font:'serif',size:16,lineHeight:1.2},L(lang,'Attraction name','景点名称')),
  text(desc,{x:tx,y:box.y+48,w:tw,size:fitFontSize(desc||' ',tw,box.h-90,9.5,7),lineHeight:1.5,color:BRAND.muted},L(lang,'What students see and do here','学生在这里看什么、做什么')),
  ...(tags.length?[text(tags.slice(0,3).join('  ·  '),{x:tx,y:box.y+box.h-18,w:tw,size:8,weight:600,color:BRAND.red})]:[]),
 ];
}
export function attractionsPage(ctx:TemplateContext,items:(AttractionSnapshot|undefined)[],n:number|string=4):DesignPage{
 const {lang}=ctx;
 return page('portrait',BRAND.white,[
  logo({x:40,y:34,w:70}),
  kicker(L(lang,'Sites & experiences','景点与体验'),{x:40,y:88,w:300}),
  text(L(lang,'Where we will learn','我们去哪里学习'),{x:40,y:106,w:450,font:'serif',size:24}),
  ...attractionBlock(ctx,items[0],{x:40,y:160,w:450,h:250}),
  ...(items.length>1?attractionBlock(ctx,items[1],{x:40,y:440,w:450,h:250}):[]),
  ...footer(n,lang),
 ]);
}
export const attractionFeaturePage=(ctx:TemplateContext,a:AttractionSnapshot|undefined,n:number|string=4):DesignPage=>page('portrait',BRAND.white,[
 logo({x:40,y:34,w:70}),
 ...attractionBlock(ctx,a,{x:40,y:90,w:450,h:600},true),
 ...footer(n,ctx.lang),
]);

function dayBlock(ctx:TemplateContext,day:DayData|undefined,index:number,y:number):DesignElement[]{
 const {lang}=ctx,d=day||{title:'',morning:'',afternoon:'',evening:''};
 const parts:[string,string][]=([[L(lang,'Morning','上午'),d.morning],[L(lang,'Afternoon','下午'),d.afternoon],[L(lang,'Evening','晚上'),d.evening]] as [string,string][]).filter(([,v])=>v.trim());
 const body=parts.length?parts.map(([label,value])=>`${label}  ${value}`).join('\n'):'';
 const hasImage=Boolean(d.image&&!d.hideImage);
 const tw=hasImage?262:450;
 return [
  text(`${L(lang,'Day','第')} ${pad2(index+1)}${L(lang,'',' 天')}`,{x:40,y,w:120,size:9,weight:700,letterSpacing:.14,uppercase:true,color:BRAND.red}),
  ...(d.city?[text(d.city,{x:160,y,w:tw-120,size:8,letterSpacing:.14,uppercase:true,color:BRAND.clay,align:hasImage?'left':'right'})]:[]),
  text(d.title,{x:40,y:y+18,w:tw,font:'serif',size:17,lineHeight:1.25},L(lang,'Theme of the day','当天主题')),
  text(body,{x:40,y:y+52,w:tw,size:fitFontSize(body||' ',tw,220,10,7),lineHeight:1.6,color:BRAND.muted},L(lang,'Morning, afternoon and evening plans','上午、下午、晚上的安排')),
  ...(hasImage?[image(asset(ctx,d.image),{x:320,y,w:170,h:250,radius:2})]:[]),
 ];
}
export function dayPage(ctx:TemplateContext,days:(DayData|undefined)[],firstIndex:number,n:number|string=5):DesignPage{
 const {lang}=ctx;
 return page('portrait',BRAND.white,[
  logo({x:40,y:34,w:70}),
  kicker(L(lang,'Daily itinerary','每日行程'),{x:40,y:88,w:300}),
  ...dayBlock(ctx,days[0],firstIndex,118),
  ...(days.length>1?[shape({x:40,y:400,w:450,h:1,fill:BRAND.line}),...dayBlock(ctx,days[1],firstIndex+1,424)]:[]),
  ...footer(n,lang),
 ]);
}
export function itineraryListPage(ctx:TemplateContext,days:DayData[],offset:number,total:number,n:number|string=4):DesignPage{
 const {lang}=ctx,twoCols=days.length>9,perCol=twoCols?Math.ceil(days.length/2):days.length;
 const rowH=Math.min(58,Math.floor(540/Math.max(perCol,1)));
 return page('portrait',BRAND.paper,[
  logo({x:40,y:34,w:70}),
  kicker(L(lang,'At a glance','行程一览'),{x:40,y:88,w:300}),
  text(L(lang,`${total} days of discovery`,`${total} 天行程一览`),{x:40,y:106,w:450,font:'serif',size:24}),
  ...days.flatMap((day,i)=>{const col=twoCols&&i>=perCol?1:0,row=col?i-perCol:i,x=40+col*232,y=160+row*rowH,w=twoCols?218:450;return [
   text(pad2(offset+i+1),{x,y,w:30,font:'serif',size:15,color:BRAND.red}),
   text(day.title||[day.morning,day.afternoon].filter(Boolean).join(' / ')||L(lang,'To be confirmed','待定'),{x:x+34,y:y+2,w:w-34,size:fitFontSize(day.title||day.morning||' ',w-34,rowH-12,10.5,7.5),weight:600,lineHeight:1.35}),
   ...(day.city?[text(day.city,{x:x+34,y:y+rowH-22,w:w-34,size:7.5,letterSpacing:.12,uppercase:true,color:BRAND.clay})]:[]),
  ];}),
  ...footer(n,lang),
 ]);
}
export function pricingPage(ctx:TemplateContext,n:number|string=8):DesignPage{
 const p=ctx.project,{lang}=ctx,cl=p.pricingLanguage==='zh'||lang==='zh'?'zh':'en';
 const list=(kind:'included'|'excluded'|'notes')=>(p.clauses?.[kind]||[]).map(c=>(cl==='zh'?c.zh||c.en:c.en||c.zh).trim()).filter(Boolean).map(s=>`•  ${s}`).join('\n');
 const inc=list('included'),exc=list('excluded'),notes=list('notes');
 const group=lang==='zh'?p.groupSizeZh||p.groupSize:p.groupSize||p.groupSizeZh;
 return page('portrait',BRAND.white,[
  logo({x:40,y:34,w:70}),
  kicker(L(lang,'Investment','费用说明'),{x:40,y:88,w:300}),
  text(L(lang,'Programme fee','项目费用'),{x:40,y:106,w:450,font:'serif',size:24}),
  shape({x:40,y:156,w:450,h:96,fill:BRAND.stone,radius:4}),
  text(p.fee?`${p.currency} ${p.fee}`:'',{x:60,y:172,w:250,font:'serif',size:30,color:BRAND.red},L(lang,'Fee per student','每位学生费用')),
  text(L(lang,'per student','每位学生'),{x:60,y:216,w:200,size:8,letterSpacing:.14,uppercase:true,color:BRAND.muted}),
  text(group,{x:300,y:186,w:170,size:10,lineHeight:1.5,align:'right'},L(lang,'Group size','团队人数')),
  kicker(L(lang,'Included','费用包含'),{x:40,y:276,w:215}),
  text(inc,{x:40,y:294,w:215,size:fitFontSize(inc||' ',215,250,9.5,7),lineHeight:1.6},L(lang,'What the fee covers','费用包含的内容')),
  kicker(L(lang,'Not included','费用不含'),{x:275,y:276,w:215}),
  text(exc,{x:275,y:294,w:215,size:fitFontSize(exc||' ',215,250,9.5,7),lineHeight:1.6},L(lang,'What the fee does not cover','费用不含的内容')),
  ...(notes?[kicker(L(lang,'Notes','说明'),{x:40,y:564,w:450}),text(notes,{x:40,y:580,w:450,size:fitFontSize(notes,450,120,8.5,6.5),lineHeight:1.55,color:BRAND.muted})]:[]),
  ...footer(n,lang),
 ]);
}
export const closingPage=(ctx:TemplateContext):DesignPage=>page('portrait',BRAND.red,[
 logo({x:190,y:250,w:150,variant:'white'}),
 text(L(ctx.lang,'Thank you','感谢您的信任'),{x:40,y:380,w:450,font:'serif',size:32,align:'center',color:BRAND.white}),
 text('',{x:90,y:440,w:350,size:11,lineHeight:1.6,align:'center',color:'#ffffffd9'},L(ctx.lang,'Contact name · phone · email','联系人 · 电话 · 邮箱')),
]);
export const blankTemplate=(orientation:Orientation='portrait'):DesignPage=>page(orientation,BRAND.white,[]);

export type TemplateId='cover-photo'|'cover-split'|'cover-minimal'|'overview'|'highlights'|'attractions'|'attraction-feature'|'days'|'itinerary-list'|'pricing'|'closing'|'blank'|'blank-landscape';
export const TEMPLATES:{id:TemplateId;label:string;group:string}[]=[
 {id:'cover-photo',label:'封面 · 满版照片',group:'封面'},
 {id:'cover-split',label:'封面 · 色块分栏',group:'封面'},
 {id:'cover-minimal',label:'封面 · 简洁留白',group:'封面'},
 {id:'overview',label:'项目概览',group:'内页'},
 {id:'highlights',label:'项目亮点（四格）',group:'内页'},
 {id:'attractions',label:'景点（两个一页）',group:'内页'},
 {id:'attraction-feature',label:'景点（大图一页）',group:'内页'},
 {id:'itinerary-list',label:'行程一览',group:'内页'},
 {id:'days',label:'每日行程（两天一页）',group:'内页'},
 {id:'pricing',label:'费用说明',group:'内页'},
 {id:'closing',label:'封底 · 感谢与联系',group:'内页'},
 {id:'blank',label:'空白页（竖版）',group:'空白'},
 {id:'blank-landscape',label:'空白页（横版）',group:'空白'},
];

/** Builds one template page with the project's content (first items where there are several). */
export function buildTemplate(id:TemplateId,project:ProjectData,doc:DesignDoc,lang:Lang):Built{
 const ctx:TemplateContext={project,lang,doc};
 const a=project.attractions||[];
 const pageFor=():DesignPage=>{switch(id){
  case 'cover-photo':return coverPhoto(ctx);
  case 'cover-split':return coverSplit(ctx);
  case 'cover-minimal':return coverMinimal(ctx);
  case 'overview':return overviewPage(ctx);
  case 'highlights':return highlightsPage(ctx,project.highlights.filter(h=>h.title||h.text||h.image));
  case 'attractions':return attractionsPage(ctx,a.length?a.slice(0,2):[undefined,undefined]);
  case 'attraction-feature':return attractionFeaturePage(ctx,a[0]);
  case 'itinerary-list':return itineraryListPage(ctx,project.days.slice(0,20),0,project.days.length);
  case 'days':return dayPage(ctx,project.days.length?project.days.slice(0,2):[undefined],0);
  case 'pricing':return pricingPage(ctx);
  case 'closing':return closingPage(ctx);
  case 'blank-landscape':return blankTemplate('landscape');
  default:return blankTemplate();
 }};
 const built=pageFor();
 return {doc:ctx.doc,page:built};
}

/** A whole proposal from the project's content, in the usual chapter order. */
export function generateProposal(project:ProjectData,lang:Lang,base?:DesignDoc):DesignDoc{
 const ctx:TemplateContext={project,lang,doc:{version:1,pages:[],assets:{...(base?.assets||{})},updatedAt:new Date().toISOString()}};
 const hidden=new Set(project.hiddenSections||[]);
 const pages:DesignPage[]=[coverPhoto(ctx)];
 let n=2;
 if(!hidden.has('overview'))pages.push(overviewPage(ctx,n++));
 const highlights=project.highlights.filter(h=>h.title||h.text||h.image);
 if(highlights.length&&!hidden.has('highlights'))for(let i=0;i<highlights.length;i+=4)pages.push(highlightsPage(ctx,highlights.slice(i,i+4),n++));
 const attractions=project.attractions||[];
 if(attractions.length&&!hidden.has('attractions'))for(let i=0;i<attractions.length;i+=2)pages.push(attractionsPage(ctx,attractions.slice(i,i+2),n++));
 const days=project.days.filter(d=>d.title||d.morning||d.afternoon||d.evening);
 if(days.length&&!(hidden.has('itinerary')&&hidden.has('program'))){
  for(let i=0;i<project.days.length;i+=18)pages.push(itineraryListPage(ctx,project.days.slice(i,i+18),i,project.days.length,n++));
  for(let i=0;i<project.days.length;i+=2)pages.push(dayPage(ctx,project.days.slice(i,i+2),i,n++));
 }
 if(!hidden.has('pricing')&&(project.fee||project.clauses?.included?.length||project.clauses?.excluded?.length))pages.push(pricingPage(ctx,n++));
 pages.push(closingPage(ctx));
 // Keep only pictures the new pages use.
 const used=new Set(pages.flatMap(p=>p.elements.flatMap(el=>el.type==='image'&&el.asset?[el.asset]:[])));
 return {...ctx.doc,pages,assets:Object.fromEntries(Object.entries(ctx.doc.assets).filter(([key])=>used.has(key))),updatedAt:new Date().toISOString()};
}

/** An attraction dropped onto a page: a ready block centred where it landed. */
export function attractionElements(doc:DesignDoc,project:ProjectData,a:AttractionSnapshot,lang:Lang,at:{x:number;y:number},orientation:Orientation):{doc:DesignDoc;elements:DesignElement[]}{
 const ctx:TemplateContext={project,lang,doc};
 const size=PAGE_SIZE[orientation],w=Math.min(450,size.w-80),h=230;
 const x=Math.max(20,Math.min(size.w-w-20,at.x-w/2)),y=Math.max(20,Math.min(size.h-h-20,at.y-h/2));
 const elements=attractionBlock(ctx,a,{x,y,w,h});
 return {doc:ctx.doc,elements};
}
