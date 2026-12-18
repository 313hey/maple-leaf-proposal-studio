import test from 'node:test';
import assert from 'node:assert/strict';
import {imageDropTarget,textDropSlot,appendName} from '../src/canvas-drop.ts';

test('image drops go to the element under the pointer, then the page',()=>{
 assert.deepEqual(imageDropTarget('cover-title'),{kind:'cover'});
 assert.deepEqual(imageDropTarget('overview-summary'),{kind:'overview'});
 assert.deepEqual(imageDropTarget('itinerary:2:morning'),{kind:'day',index:2});
 assert.deepEqual(imageDropTarget('attraction:abc-1:description'),{kind:'attraction',id:'abc-1'});
 assert.deepEqual(imageDropTarget('','cover'),{kind:'cover'});
 assert.equal(imageDropTarget('','pricing'),null);
});

test('attraction names drop into itinerary text slots only',()=>{
 assert.deepEqual(textDropSlot('itinerary:0:afternoon'),{index:0,field:'afternoon'});
 assert.equal(textDropSlot('itinerary:0:image'),null);
 assert.equal(textDropSlot('cover-title'),null);
});

test('appendName adds once with the right separator',()=>{
 assert.equal(appendName('','The Bund','en'),'The Bund');
 assert.equal(appendName('Yu Garden','The Bund','en'),'Yu Garden, The Bund');
 assert.equal(appendName('豫园','外滩','zh'),'豫园、外滩');
 assert.equal(appendName('豫园、外滩','外滩','zh'),'豫园、外滩');
});
