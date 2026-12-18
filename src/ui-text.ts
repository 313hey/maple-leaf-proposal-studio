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

// Message shown when deleting a project fails. A network failure means the
// project was not deleted anywhere, so say that plainly.
export function deleteErrorMessage(message:string):string{
 return NETWORK_ERROR.test(message)?'暂时连不上云端，方案没有被删除。请联网后再试。':'删除失败，方案没有被删除，请稍后再试。';
}

// Tab / Shift+Tab in the itinerary grid: the next cell to edit, moving across a
// row and then on to the next row. Returns null past the first or last cell.
export function nextGridCell(row:number,column:number,rows:number,columns:number,backwards=false):{row:number;column:number}|null{
 if(rows<1||columns<1)return null;
 const index=row*columns+column+(backwards?-1:1);
 if(index<0||index>=rows*columns)return null;
 return {row:Math.floor(index/columns),column:index%columns};
}
