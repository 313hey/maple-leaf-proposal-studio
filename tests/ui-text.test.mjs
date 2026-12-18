import test from 'node:test';
import assert from 'node:assert/strict';
import { hasPricingContent, projectLabel, syncErrorSummary } from '../src/ui-text.ts';

test('默认名称的方案在菜单里显示方案标题，自定义名称保持不变',()=>{
 assert.equal(projectLabel({name:'新研学方案',title:'Shanghai Discovery'}),'Shanghai Discovery');
 assert.equal(projectLabel({name:'',title:'  '}),'未命名项目');
 assert.equal(projectLabel({name:'新研学方案',title:''}),'新研学方案');
 assert.equal(projectLabel({name:'Dewey 上海 7天',title:'Shanghai Discovery'}),'Dewey 上海 7天');
});

test('网络错误在顶栏显示为简短中文，其他错误保留原文',()=>{
 assert.equal(syncErrorSummary('本机副本已保存；云端同步失败：保存至云端失败：TypeError: Failed to fetch'),'已存在本机，暂时连不上云端');
 assert.equal(syncErrorSummary('读取方案目录失败：TypeError: Failed to fetch'),'暂时连不上云端，请检查网络后刷新');
 assert.equal(syncErrorSummary(''),'保存或同步失败，请查看详情');
 assert.equal(syncErrorSummary('2 份方案尚未同步至云端，本机副本仍保留。'),'2 份方案尚未同步至云端，本机副本仍保留。');
});

test('只有填了报价或费用条款时才提醒重新核对',()=>{
 assert.equal(hasPricingContent('',{notes:[],included:[],excluded:[]}),false);
 assert.equal(hasPricingContent('2500',{notes:[],included:[],excluded:[]}),true);
 assert.equal(hasPricingContent(' ',{notes:[],included:[{}],excluded:[]}),true);
});

test('Tab 跳到右边的格子，行末跳到下一行，Shift+Tab 反向',async()=>{
 const {nextGridCell}=await import('../src/ui-text.ts');
 assert.deepEqual(nextGridCell(0,0,3,4),{row:0,column:1});
 assert.deepEqual(nextGridCell(0,3,3,4),{row:1,column:0});
 assert.deepEqual(nextGridCell(1,0,3,4,true),{row:0,column:3});
 assert.equal(nextGridCell(2,3,3,4),null);
 assert.equal(nextGridCell(0,0,3,4,true),null);
});

test('删除失败时说清方案没有被删除',async()=>{
 const {deleteErrorMessage}=await import('../src/ui-text.ts');
 assert.equal(deleteErrorMessage('删除云端记录失败：TypeError: Failed to fetch'),'暂时连不上云端，方案没有被删除。请联网后再试。');
 assert.equal(deleteErrorMessage('其他错误'),'删除失败，方案没有被删除，请稍后再试。');
});
