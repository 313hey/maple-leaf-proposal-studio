export type ImageDropTarget={kind:'cover'}|{kind:'overview'}|{kind:'day';index:number}|{kind:'attraction';id:string};
export const IMAGE_DRAG_TYPE='application/x-maple-image';
export const ATTRACTION_DRAG_TYPE='application/x-maple-attraction';

/** Where an image dropped on the canvas goes: the element's edit key first, then the page's section. */
export function imageDropTarget(key:string,section?:string):ImageDropTarget|null{
 if(key.startsWith('cover-'))return {kind:'cover'};
 if(key.startsWith('overview-'))return {kind:'overview'};
 const day=/^itinerary:(\d+):/.exec(key);if(day)return {kind:'day',index:Number(day[1])};
 const item=/^attraction:(.+):[a-z]+$/.exec(key);if(item)return {kind:'attraction',id:item[1]};
 if(section==='cover')return {kind:'cover'};
 if(section==='overview')return {kind:'overview'};
 return null;
}

/** An itinerary text slot that an attraction's name can be dropped into. */
export function textDropSlot(key:string):{index:number;field:'title'|'morning'|'afternoon'|'evening'}|null{
 const match=/^itinerary:(\d+):(title|morning|afternoon|evening)$/.exec(key);
 return match?{index:Number(match[1]),field:match[2] as 'title'|'morning'|'afternoon'|'evening'}:null;
}

/** Adds a name to an itinerary slot without repeating it. */
export function appendName(existing:string,name:string,language:'en'|'zh'):string{
 const current=(existing||'').trim(),clean=name.trim();
 if(!clean)return existing;if(!current)return clean;
 if(current.includes(clean))return existing;
 return current+(language==='zh'?'、':', ')+clean;
}

export const imageTargetLabel=(target:ImageDropTarget,attractionName=''):string=>target.kind==='cover'?'封面':target.kind==='overview'?'概览页':target.kind==='day'?`第 ${target.index+1} 天`:`景点「${attractionName}」`;
