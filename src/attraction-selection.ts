import {snapshotAttraction,type Attraction,type AttractionSnapshot} from './attractions-types.ts';
import {normalizeAttractionName} from './attraction-recommend.ts';

type ItineraryText={title?:string;morning?:string;afternoon?:string;evening?:string;notes?:string};

// Where an attraction first appears in the itinerary text, or Infinity when it is not mentioned.
export function itineraryPosition(item:Attraction,days:ItineraryText[]):number{
 const text=normalizeAttractionName(days.map(day=>[day.title,day.morning,day.afternoon,day.evening,day.notes].filter(Boolean).join(' ')).join(' '));
 if(!text)return Infinity;
 const aliases=Array.isArray(item.aliases)?item.aliases.filter(value=>typeof value==='string'):[];
 let best=Infinity;
 for(const name of [item.nameZh,item.nameEn,...aliases]){
  const key=normalizeAttractionName(name||'');
  // Very short keys (one Chinese character, a three-letter English word) match too much text.
  if(key.length<2||(/^[a-z0-9]+$/.test(key)&&key.length<4))continue;
  const at=text.indexOf(key);
  if(at>=0&&at<best)best=at;
 }
 return best;
}

// Newly added attractions follow the order in which the itinerary visits them.
// Attractions the itinerary does not mention keep their selection order, after the matched ones.
export function orderByItinerary(selected:Attraction[],days:ItineraryText[]):Attraction[]{
 return selected.map((item,index)=>({item,index,at:itineraryPosition(item,days)})).sort((a,b)=>a.at===b.at?a.index-b.index:a.at-b.at).map(entry=>entry.item);
}

export function applyAttractionSelection(existing:AttractionSnapshot[],selected:Attraction[],replaceId?:string|null,days:ItineraryText[]=[]):AttractionSnapshot[]{
 if(replaceId){if(selected.length!==1)throw new Error('替换时请选择一个景点。');if(!existing.some(a=>a.id===replaceId))throw new Error('原景点已移除，请重新选择。');return existing.map(a=>a.id===replaceId?snapshotAttraction(selected[0]):a)}
 return [...existing,...orderByItinerary(selected,days).map(snapshotAttraction)];
}
