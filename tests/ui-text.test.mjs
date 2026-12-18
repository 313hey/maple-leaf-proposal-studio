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
