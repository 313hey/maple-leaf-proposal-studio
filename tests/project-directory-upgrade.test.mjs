import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import {blankProject,database,loadLocalProjectDirectory,loadLocalProjectDetail} from '../src/project-store.ts';

test('旧版IndexedDB升级只建立轻量目录，不改动原方案、图片、报价和待同步副本',async()=>{
 const original={...blankProject(),name:'Legacy cache',coverImage:'data:image/png;base64,legacy-original',fee:'1250',currency:'GBP'};
 const db=await new Promise((resolve,reject)=>{const q=indexedDB.open('maple-leaf-proposal-studio',3);q.onupgradeneeded=()=>{for(const name of ['projects','attractions','pending-project-sync'])q.result.createObjectStore(name,{keyPath:'id'})};q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)});
 await new Promise((resolve,reject)=>{const tx=db.transaction(['projects','pending-project-sync'],'readwrite');tx.objectStore('projects').put(original);tx.objectStore('pending-project-sync').put(original);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});db.close();
 const directory=await loadLocalProjectDirectory();assert.equal(directory.length,1);assert.equal(directory[0].coverImage,'');assert.equal(directory[0].fee,'');
 assert.deepEqual(await loadLocalProjectDetail(original.id),original);
 const upgraded=await database();assert.equal(upgraded.version,4);
 const pending=await new Promise(resolve=>{const q=upgraded.transaction('pending-project-sync','readonly').objectStore('pending-project-sync').get(original.id);q.onsuccess=()=>resolve(q.result)});
 assert.deepEqual(pending,original);
});
