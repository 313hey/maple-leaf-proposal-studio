import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyAttraction } from '../src/attractions-types.ts';
import { applyAttractionSelection, itineraryPosition, orderByItinerary } from '../src/attraction-selection.ts';

const days=[
 {title:'抵达上海',morning:'Arrive in Shanghai',afternoon:'外滩 city walk',evening:''},
 {title:'Museum day',morning:'Shanghai Museum guided visit',afternoon:'',evening:''},
 {title:'苏州',morning:'拙政园 classical garden',afternoon:'',evening:'',notes:''},
];
const museum={...emptyAttraction(),id:'m',nameEn:'Shanghai Museum',nameZh:'上海博物馆'};
const garden={...emptyAttraction(),id:'g',nameEn:'Humble Administrator\'s Garden',nameZh:'拙政园'};
const bund={...emptyAttraction(),id:'b',nameEn:'The Bund',nameZh:'外滩'};
const extra={...emptyAttraction(),id:'x',nameEn:'Shenzhen Bay Park',nameZh:'深圳湾公园'};

test('新选景点按行程中首次出现的顺序排列，行程未提到的保持选择顺序排在最后',()=>{
 const ordered=orderByItinerary([extra,garden,museum,bund],days).map(item=>item.id);
 assert.deepEqual(ordered,['b','m','g','x']);
});

test('别名也能匹配行程；过短的名称不参与匹配',()=>{
 assert.equal(itineraryPosition({...emptyAttraction(),nameEn:'Old Town',aliases:['外滩']},days)<Infinity,true);
 assert.equal(itineraryPosition({...emptyAttraction(),nameEn:'Day',nameZh:'苏'},days),Infinity);
 assert.equal(itineraryPosition(museum,[]),Infinity);
});

test('已在方案里的景点位置不变，只对新加入的一批排序；替换仍只改原位置',()=>{
 const existing=applyAttractionSelection([],[extra]);
 const added=applyAttractionSelection(existing,[garden,bund],null,days);
 assert.deepEqual(added.map(item=>item.libraryId),['x','b','g']);
 const replaced=applyAttractionSelection(added,[museum],added[1].id,days);
 assert.deepEqual(replaced.map(item=>item.libraryId),['x','m','g']);
});
