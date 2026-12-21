import {wednesdays,participates} from './activity-report-options.mjs';

export function planRows(list,organization,from,to,today,search,blank){
 const [org,group]=organization.split('|');
 const relevant=list.filter(r=>participates(r,org,group));
 if(search.trim())return relevant;
 const first=from||today;
 const last=to||new Date(Date.parse(first+'T12:00Z')+90*86400000).toISOString().slice(0,10);
 const occupied=new Set(relevant.map(r=>r.start.slice(0,10)));
 const slots=wednesdays(first,last).filter(day=>!occupied.has(day)).map(blank);
 return [...relevant,...slots].sort((a,b)=>a.start.localeCompare(b.start));
}
export function draftRows(list,canEdit){
 return list.filter(r=>r.dirty&&r.status!=='published'&&canEdit(r));
}
