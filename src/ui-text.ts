// Small display helpers shared by the header, project menu and project list.

const DEFAULT_NAMES=new Set(['','新研学方案','未命名项目']);

// A project still carrying a default name is shown by its proposal title, so the
// project menu doesn't fill up with identical "新研学方案" entries.
export function projectLabel(item:{name?:string;title?:string}):string{
 const name=(item.name||'').trim();
 if(!DEFAULT_NAMES.has(name))return name;
 return (item.title||'').trim()||name||'未命名项目';
}

const NETWORK_ERROR=/failed to fetch|networkerror|network request failed|load failed|fetch failed/i;

// Header text for a save or sync error: short and in plain Chinese. The full
// technical message stays available in the tooltip.
export function syncErrorSummary(message:string):string{
 const text=message.trim();
 if(!text)return '保存或同步失败，请查看详情';
 if(NETWORK_ERROR.test(text))return /本机/.test(text)?'已存在本机，暂时连不上云端':'暂时连不上云端，请检查网络后刷新';
 return text.length>40?`${text.slice(0,38)}…`:text;
}

// The "days changed" reminder only matters once there is a price or a fee clause to recheck.
export function hasPricingContent(fee:string,clauses:Record<string,unknown[]>):boolean{
 return Boolean(fee.trim())||Object.values(clauses).some(list=>Array.isArray(list)&&list.length>0);
}
