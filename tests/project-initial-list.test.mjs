import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {blankProject,hasPendingProject,loadAllProjectsForBackup,loadCachedProjectDirectory,loadLocalProjects,loadLocalProjectsForBackup,loadProjectDetail,loadProjectList,projectListItem,saveProjectLocally,saveProjects} from '../src/project-store.ts';
import {makeProjectBackup,parseProjectBackup} from '../src/project-backup.ts';
import {pendingSyncDecision,reconcileProjectDirectory} from '../src/project-reconcile.ts';

test('历史方案目录只显示摘要，完整图片和报价仍留在本机方案中',async()=>{
 const project={...blankProject(),name:'Historical programme',programmeType:'school',coverImage:'data:image/png;base64,preserved',fee:'8200',days:[{title:'',morning:'Campus',afternoon:'',evening:''}]};
 await saveProjectLocally(project);
 const cached=await loadLocalProjects();
 const list=await loadProjectList(cached);
 const row=list.find(item=>item.id===project.id);
 assert.equal(row.name,project.name);
 assert.equal(row.programmeType,'school');
 assert.equal(row.summaryOnly,true);
 assert.equal(row.coverImage,'');
 assert.equal(row.fee,'');
 assert.deepEqual(await loadProjectDetail(project.id),project);
});

test('方案摘要对象不包含其他项目的内容',()=>{
 const first={...blankProject(),name:'First',coverImage:'first-image'};
 const second={...blankProject(),name:'Second',coverImage:'second-image'};
 assert.equal(projectListItem(first).coverImage,'');
 assert.equal(projectListItem(second).coverImage,'');
 assert.notEqual(projectListItem(first).id,projectListItem(second).id);
});

test('轻量本机目录缓存保留列表信息，不复制图片、报价或行程',async()=>{
 const previous=globalThis.localStorage,values=new Map();
 globalThis.localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,String(value))};
 try{
  const project={...blankProject(),name:'Cached list entry',destination:'Shenzhen',startDate:'2026-12-10',nights:5,audience:'Secondary school',groupSize:'18 students',fee:'8900',coverImage:'data:image/png;base64,large',days:Array.from({length:6},(_,i)=>({title:'',morning:i===0?'Long itinerary':'',afternoon:'',evening:''}))};
  await saveProjectLocally(project,false);
  const [row]=loadCachedProjectDirectory();
  assert.equal(row.id,project.id);assert.equal(row.destination,'Shenzhen');assert.equal(row.startDate,'2026-12-10');assert.equal(row.nights,5);assert.equal(row.groupSize,'18 students');
  assert.equal(row.coverImage,'');assert.equal(row.fee,'');assert.equal(row.days[0].morning,'');
  const encoded=values.get('maple-leaf-project-directory-v1');
  assert.equal(encoded.includes('base64'),false);assert.equal(encoded.includes('Long itinerary'),false);
  await saveProjectLocally({...project,name:'Renamed cached entry',updatedAt:new Date(Date.now()+1000).toISOString()},false);
  assert.equal(loadCachedProjectDirectory()[0].name,'Renamed cached entry');
  const other={...blankProject(),name:'Unrelated proposal'};
  await saveProjects([other]);
  assert.equal(new Set(loadCachedProjectDirectory().map(item=>item.id)).size,2);
 }finally{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous}
});

test('云端已删除的旧方案从目录移除，但未同步的本机编辑与新方案保留',()=>{
 const old={...blankProject(),name:'Deleted remotely'};
 const edited={...blankProject(),name:'Pending offline edit',coverImage:'data:image/png;base64,kept'};
 const created={...blankProject(),name:'Created offline'};
 const result=reconcileProjectDirectory([old,edited,created],[],new Set([edited.id,created.id]),new Set([old.id,edited.id]),true);
 assert.deepEqual(result.remoteDeletedIds,[old.id]);
 assert.deepEqual(new Set(result.items.map(item=>item.id)),new Set([edited.id,created.id]));
 assert.equal(result.items.find(item=>item.id===edited.id).coverImage,edited.coverImage);
});

test('远端更新不能覆盖本机待同步版本；旧本机数据在首次迁移前保留',()=>{
 const local={...blankProject(),updatedAt:'2026-11-19T10:00:00.000Z',title:'Offline version'};
 const summary={id:local.id,updatedAt:'2026-11-19T11:00:00.000Z',name:'Cloud version',title:'Cloud version',destination:'',createdAt:local.createdAt,programmeType:'',isDemo:false};
 const pending=reconcileProjectDirectory([local],[summary],new Set([local.id]),new Set([local.id]),true);
 assert.equal(pending.items[0].title,'Offline version');
 const clean=reconcileProjectDirectory([local],[summary],new Set(),new Set([local.id]),true);
 assert.equal(clean.items[0].title,'Cloud version');
 const legacy=reconcileProjectDirectory([local],[],new Set(),new Set(),false);
 assert.equal(legacy.items[0].id,local.id);
 assert.deepEqual(reconcileProjectDirectory([local],[],new Set(),new Set(),true).remoteDeletedIds,[local.id]);
});

test('远端删除只隐藏本机缓存，完整备份仍可恢复原项目和图片',async()=>{
 const project={...blankProject(),name:'Recoverable deleted cloud record',coverImage:'data:image/png;base64,preserved'};
 await saveProjectLocally(project);
 const values=new Map([['maple-leaf-remote-deleted-project-ids-v1',JSON.stringify([project.id])]]);
 const previous=globalThis.localStorage;
 globalThis.localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 try{
  assert.equal((await loadLocalProjects()).some(item=>item.id===project.id),false);
  const backup=await loadAllProjectsForBackup();
  assert.equal(backup.find(item=>item.id===project.id)?.coverImage,project.coverImage);
 }finally{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous}
});

test('本机恢复备份保留隐藏的方案、图片和待同步编辑，可再次导入',async()=>{
 const project={...blankProject(),name:'Offline recovery',coverImage:'data:image/png;base64,preserved',fee:'9000',days:[{title:'',morning:'Edited offline',afternoon:'',evening:''}]};
 const pendingProject={...blankProject(),name:'Pending offline',coverImage:'data:image/png;base64,queued'};
 await saveProjectLocally(project,false);
 await saveProjectLocally(pendingProject,true);
 const values=new Map([['maple-leaf-remote-deleted-project-ids-v1',JSON.stringify([project.id])]]);
 const previous=globalThis.localStorage;
 globalThis.localStorage={getItem:key=>values.get(key)||null,setItem:(key,value)=>values.set(key,value)};
 try{
  assert.equal((await loadLocalProjects()).some(item=>item.id===project.id),false);
  assert.equal(await hasPendingProject(pendingProject.id),true);
  const local=await loadLocalProjectsForBackup();
  assert.deepEqual(local.find(item=>item.id===project.id),project);
  assert.deepEqual(local.find(item=>item.id===pendingProject.id),pendingProject);
  const restored=parseProjectBackup(await (await makeProjectBackup(local)).text());
  assert.deepEqual(restored.find(item=>item.id===project.id),project);
  assert.deepEqual(restored.find(item=>item.id===pendingProject.id),pendingProject);
 }finally{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous}
});

test('本机与完整备份等待已排队的自动保存，避免漏掉刚编辑的方案',async()=>{
 const first=Array.from({length:25},(_,i)=>({...blankProject(),name:`Queued local ${i}`,coverImage:'data:image/png;base64,latest'}));
 const localWrites=first.map(item=>saveProjectLocally(item,false));
 const localBackup=await loadLocalProjectsForBackup();
 await Promise.all(localWrites);
 assert.equal(first.filter(item=>localBackup.some(saved=>saved.id===item.id&&saved.coverImage===item.coverImage)).length,first.length);

 const second=Array.from({length:25},(_,i)=>({...blankProject(),name:`Queued complete ${i}`,fee:'12500'}));
 const completeWrites=second.map(item=>saveProjectLocally(item,false));
 const completeBackup=await loadAllProjectsForBackup();
 await Promise.all(completeWrites);
 assert.equal(second.filter(item=>completeBackup.some(saved=>saved.id===item.id&&saved.fee===item.fee)).length,second.length);
});

test('空库离线创建可在本机保存，并留下待同步记录',async()=>{
 const project={...blankProject(),name:'Offline starter',title:'Edited while offline'};
 await saveProjectLocally(project,true);
 assert.equal((await loadLocalProjects()).find(item=>item.id===project.id)?.title,'Edited while offline');
 assert.equal(await hasPendingProject(project.id),true);
});

test('重连时仅安全版本可自动同步；远端删除与并发修改保留本机待处理副本',()=>{
 assert.equal(pendingSyncDecision(undefined,undefined,false),'insert');
 assert.equal(pendingSyncDecision('2026-11-19T09:00:00Z','2026-11-19T09:00:00Z',false),'update');
 assert.equal(pendingSyncDecision('2026-11-19T09:00:00Z',undefined,false),'conflict');
 assert.equal(pendingSyncDecision('2026-11-19T09:00:00Z','2026-11-19T10:00:00Z',false),'conflict');
 assert.equal(pendingSyncDecision(undefined,'2026-11-19T10:00:00Z',false),'conflict');
 assert.equal(pendingSyncDecision(undefined,undefined,true),'conflict');
});

test('IndexedDB目录与完整内容原子保存，超过500条仍可枚举，LocalStorage损坏或禁用不丢数据',async()=>{
 const {loadLocalProjectDirectory,loadLocalProjectDetail,removeProject,getActiveProjectId,setActiveProjectId}=await import('../src/project-store.ts');
 const previous=globalThis.localStorage;
 globalThis.localStorage={getItem:()=>'{broken',setItem:()=>{throw new Error('Quota exceeded')}};
 try{
  const rows=Array.from({length:501},(_,i)=>({...blankProject(),name:`Directory stress ${i}`,coverImage:'data:image/png;base64,original',fee:'1250'}));
  await saveProjects(rows);
  const directory=await loadLocalProjectDirectory();
  assert.equal(rows.every(row=>directory.some(item=>item.id===row.id)),true);
  assert.equal(directory.find(item=>item.id===rows[0].id).coverImage,'');
  assert.deepEqual(await loadLocalProjectDetail(rows[0].id),rows[0]);
  await removeProject(rows[0].id);
  assert.equal((await loadLocalProjectDirectory()).some(item=>item.id===rows[0].id),false);
  await saveProjects([rows[0]]);
  assert.deepEqual(await loadProjectDetail(rows[0].id),rows[0]);
  globalThis.localStorage={getItem:()=>{throw new Error('Storage blocked')},setItem:()=>{throw new Error('Storage blocked')}};
  assert.equal(getActiveProjectId(),null);assert.doesNotThrow(()=>setActiveProjectId(rows[1].id));
  assert.equal((await loadLocalProjectDetail(rows[1].id)).fee,'1250');
 }finally{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous}
});

test('明确恢复同ID方案后清除本机删除标记，原图及报价可重新打开',async()=>{
 const previous=globalThis.localStorage,values=new Map();globalThis.localStorage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,String(v))};
 try{
  const {removeProject}=await import('../src/project-store.ts');const p={...blankProject(),name:'Restore deleted',coverImage:'data:image/png;base64,original',fee:'9876'};
  await saveProjectLocally(p,false);await removeProject(p.id);assert.equal(await loadProjectDetail(p.id),undefined);
  await saveProjects([p]);assert.deepEqual(await loadProjectDetail(p.id),p);
 }finally{if(previous===undefined)delete globalThis.localStorage;else globalThis.localStorage=previous}
});
