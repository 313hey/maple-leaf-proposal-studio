import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {addAsset,blankPage,emptyDoc,insertElements,insertPages,moveLayer,movePage,placeholderCount,pruneAssets,readDoc,record,redo,removeElements,removePage,startHistory,undo,duplicatePage,HISTORY_LIMIT} from '../src/design/model.ts';
import {alignBoxes,bounds,distributeBoxes,resizeBox,rotationFor,snapMove,snapTargets} from '../src/design/geometry.ts';
import {TEMPLATES,buildTemplate,generateProposal,attractionElements,fitFontSize,estimateTextHeight} from '../src/design/templates.ts';
import {blankProject} from '../src/project-store.ts';

const IMG_A='data:image/png;base64,AAAA',IMG_B='data:image/png;base64,BBBB';
const shapeEl=(id,x=0,y=0,w=10,h=10)=>({id,type:'shape',shape:'rect',fill:'#000',radius:0,x,y,w,h});

test('图片按内容去重存放，删除最后一个用到它的元素后自动清掉',()=>{
 let doc=emptyDoc();
 const a=addAsset(doc,IMG_A);doc=a.doc;
 const again=addAsset(doc,IMG_A);
 assert.equal(again.key,a.key);assert.equal(Object.keys(again.doc.assets).length,1);
 const b=addAsset(doc,IMG_B);doc=b.doc;assert.notEqual(b.key,a.key);
 const page=blankPage();doc=insertPages(doc,null,[page]);
 doc=insertElements(doc,page.id,[{id:'i1',type:'image',asset:a.key,fit:'cover',focusX:50,focusY:50,radius:0,x:0,y:0,w:10,h:10}]);
 doc=pruneAssets(doc);
 assert.deepEqual(Object.keys(doc.assets),[a.key]);
 doc=removeElements(doc,['i1']);
 assert.deepEqual(doc.assets,{});
});

test('撤销和重做按步骤来回，且历史有上限',()=>{
 const d0=emptyDoc(),d1={...d0,pages:[blankPage()]},d2={...d1,pages:[...d1.pages,blankPage()]};
 let h=record(record(startHistory(d0),d1),d2);
 assert.equal(h.present,d2);h=undo(h);assert.equal(h.present,d1);h=undo(h);assert.equal(h.present,d0);
 assert.equal(undo(h),h);h=redo(h);assert.equal(h.present,d1);
 h=record(h,d0);assert.equal(h.future.length,0);
 let long=startHistory(d0);for(let i=0;i<HISTORY_LIMIT+20;i++)long=record(long,{...d0,updatedAt:String(i)});
 assert.ok(long.past.length<=HISTORY_LIMIT);
});

test('图层上移下移、置顶置底；页面移动、复制和删除',()=>{
 const page={...blankPage(),elements:[shapeEl('a'),shapeEl('b'),shapeEl('c')]};
 let doc=insertPages(emptyDoc(),null,[page]);
 const order=d=>d.pages[0].elements.map(el=>el.id).join('');
 assert.equal(order(moveLayer(doc,['a'],'front')),'bca');
 assert.equal(order(moveLayer(doc,['c'],'back')),'cab');
 assert.equal(order(moveLayer(doc,['a'],'forward')),'bac');
 assert.equal(order(moveLayer(doc,['a'],'backward')),'abc');
 const second=blankPage();doc=insertPages(doc,page.id,[second]);
 assert.equal(doc.pages[1].id,second.id);
 assert.equal(movePage(doc,second.id,-1).pages[0].id,second.id);
 const copied=duplicatePage(doc,page.id);assert.equal(copied.pages.length,3);
 assert.notEqual(copied.pages[1].elements[0].id,'a');
 assert.equal(removePage(doc,page.id).pages.length,1);
});

test('读取保存的设计时拒绝坏数据',()=>{
 assert.equal(readDoc(undefined),undefined);
 assert.equal(readDoc({version:2,pages:[]}),undefined);
 const doc=insertPages(emptyDoc(),null,[blankPage()]);
 assert.equal(readDoc(JSON.parse(JSON.stringify(doc))).pages.length,1);
});

test('拖动会吸附到页面中线和边距，并给出参考线',()=>{
 const targets=snapTargets({w:530,h:750},[]);
 const moved=snapMove({x:100,y:100,w:100,h:50},113,0,targets,5);
 assert.equal(100+moved.dx+50,265);
 assert.ok(moved.guides.some(g=>g.axis==='x'&&g.at===265));
 const far=snapMove({x:100,y:100,w:100,h:50},90,0,targets,5);assert.equal(far.dx,90);
});

test('缩放时对角固定；按住比例时宽高同比；旋转后仍固定对角',()=>{
 const box={x:100,y:100,w:200,h:100};
 const r=resizeBox(box,{hx:1,hy:1},50,20,false);
 assert.deepEqual([r.x,r.y,r.w,r.h],[100,100,250,120]);
 const left=resizeBox(box,{hx:-1,hy:0},30,999,false);
 assert.deepEqual([left.x,left.y,left.w,left.h],[130,100,170,100]);
 const ratio=resizeBox(box,{hx:1,hy:1},100,0,true);
 assert.ok(Math.abs(ratio.w/ratio.h-2)<1e-6);
 const tiny=resizeBox(box,{hx:1,hy:1},-500,-500,false,8);
 assert.ok(tiny.w>=8&&tiny.h>=8);
 // Rotated 90°: dragging the bottom-right handle must keep the top-left corner where it was on screen.
 const rot={...box,rotation:90};
 const corner=(b,sx,sy)=>{const cx=b.x+b.w/2,cy=b.y+b.h/2,a=(b.rotation||0)*Math.PI/180,lx=sx*b.w/2,ly=sy*b.h/2;return [cx+lx*Math.cos(a)-ly*Math.sin(a),cy+lx*Math.sin(a)+ly*Math.cos(a)];};
 const before=corner(rot,-1,-1);const after=resizeBox(rot,{hx:1,hy:1},-20,40,false);const now=corner({...after,rotation:90},-1,-1);
 assert.ok(Math.abs(before[0]-now[0])<1e-6&&Math.abs(before[1]-now[1])<1e-6);
 assert.ok(Math.abs(after.w-240)<1e-6&&Math.abs(after.h-120)<1e-6);
});

test('旋转角度接近 15 度的倍数时吸附；外框计算考虑旋转',()=>{
 const box={x:0,y:0,w:100,h:100};
 assert.equal(rotationFor(box,150,52),90);
 assert.notEqual(rotationFor(box,150,52,true),90);
 assert.equal(rotationFor(box,50,-100),0);
 const b=bounds({x:0,y:0,w:100,h:20,rotation:90});
 assert.ok(Math.abs(b.w-20)<1e-6&&Math.abs(b.h-100)<1e-6);
});

test('对齐和均匀分布',()=>{
 const boxes=[{id:'a',x:10,y:0,w:20,h:10},{id:'b',x:50,y:30,w:40,h:10},{id:'c',x:200,y:60,w:20,h:10}];
 const left=alignBoxes(boxes,'left',{w:530,h:750});
 assert.ok(Object.values(left).every(p=>p.x===10));
 const one=alignBoxes([boxes[0]],'center',{w:530,h:750});assert.equal(one.a.x,255);
 const spread=distributeBoxes(boxes,'x');
 const gap1=spread.b.x-(10+20),gap2=200-(spread.b.x+40);assert.ok(Math.abs(gap1-gap2)<1e-6);
});

test('文字字号会缩小到放得下',()=>{
 const long='Shanghai Museum houses one of the finest collections of ancient Chinese bronzes, ceramics and calligraphy in the world.';
 const size=fitFontSize(long,200,40,20,8);
 assert.ok(size<20&&size>=8);
 assert.ok(estimateTextHeight(long,200,size)<=40+0.01||size===8);
});

const fictional=()=>{
 const p=blankProject();
 return {...p,id:'test-design',name:'虚构测试方案',title:'Discover Testland',subtitle:'A fictional study tour',destination:'Testland',summary:'An invented overview for automated checks.',coverImage:IMG_A,overviewImage:IMG_A,nights:4,
  highlights:[{title:'Old Town',text:'Walk the old streets.',image:IMG_B},{title:'River',text:'',image:''}],
  days:Array.from({length:5},(_,i)=>({title:`Day ${i+1} title`,morning:'Museum visit',afternoon:i===2?'':'Workshop',evening:'Free time'})),
  attractions:[{id:'att1',nameEn:'Fictional Museum',nameZh:'虚构博物馆',city:'Testland',descriptionEn:'A made-up museum.',descriptionZh:'',learningEn:'',learningZh:'',images:[IMG_B,IMG_A]}],
  fee:'',groupSize:''};
};

test('用方案内容生成整套页面：封面到结尾齐全，图片去重，缺的内容标成待填',()=>{
 const project=fictional();
 const doc=generateProposal(project,'en');
 assert.ok(doc.pages.length>=6,`pages ${doc.pages.length}`);
 const allText=doc.pages.flatMap(p=>p.elements).filter(el=>el.type==='text').map(el=>el.text).join('\n');
 assert.match(allText,/Discover Testland/);assert.match(allText,/Fictional Museum/);assert.match(allText,/Day 3 title/);
 assert.equal(Object.keys(doc.assets).length,2);
 for(const page of doc.pages)for(const el of page.elements)if(el.type==='image'&&el.asset)assert.ok(doc.assets[el.asset],'image asset is stored');
 const ids=doc.pages.flatMap(p=>[p.id,...p.elements.map(el=>el.id)]);assert.equal(new Set(ids).size,ids.length);
 assert.ok(placeholderCount(doc)>0);
 const zh=generateProposal(project,'zh');const zhText=zh.pages.flatMap(p=>p.elements).filter(el=>el.type==='text').map(el=>el.text).join('\n');
 assert.match(zhText,/虚构博物馆/);
 const hidden=generateProposal({...project,hiddenSections:['attractions']},'en');
 assert.ok(hidden.pages.length<doc.pages.length);
});

test('每个模板都能用空方案和完整方案生成，元素都在页面范围附近',()=>{
 for(const project of [blankProject(),fictional()])for(const t of TEMPLATES)for(const lang of ['en','zh']){
  const built=buildTemplate(t.id,project,emptyDoc(),lang);
  const size=built.page.orientation==='landscape'?{w:750,h:530}:{w:530,h:750};
  for(const el of built.page.elements){
   assert.ok(Number.isFinite(el.x)&&Number.isFinite(el.y)&&el.w>0&&el.h>=0,`${t.id} ${el.id}`);
   assert.ok(el.x>-size.w&&el.x<size.w*2&&el.y>-size.h&&el.y<size.h*2,`${t.id} element off page`);
  }
 }
});

test('放入一个景点会带上图片、名称和介绍',()=>{
 const project=fictional();
 const {doc,elements}=attractionElements(emptyDoc(),project,project.attractions[0],'en',{x:40,y:40},'portrait');
 assert.ok(elements.some(el=>el.type==='image'&&doc.assets[el.asset]));
 assert.ok(elements.some(el=>el.type==='text'&&el.text.includes('Fictional Museum')));
});
