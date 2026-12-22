const norm=s=>(s||'').trim().toLowerCase();
const same=(a,b)=>a===b||a==='gym'&&b.startsWith('gym (')||b==='gym'&&a.startsWith('gym (');
const next=d=>new Date(Date.parse(d)+86400000).toISOString().slice(0,10);
function interval(r){
 if(!r.start)return [];
 const day=r.start.slice(0,10),start=r.is_all_day?day+'T00:00':r.start.slice(0,16);
 let end=r.end?.slice(0,16);
 if(!end||r.is_all_day&&end<=start)end=next(day)+'T00:00';
 return [start,end]
}
export function validTime(r){const [a,b]=interval(r);return !!a&&a<b}
export function conflicts(r,room,rows){
 const key=norm(room),hits=[];
 if(!key||!validTime(r))return hits;
 const [a,b]=interval(r),{rules,occurs,names,orgs}=window.plan;
 for(const x of rows.concat(window.plan.protectedEvent||[])){
  if(x===r||r.key&&x.key===r.key||r.id&&r.id===x.id||x.ward_archived_at||['canceled','cancelled','archived'].includes(x.status)||!same(norm(x.location),key))continue;
  const [start,end]=interval(x);
  if(!(start<b&&end>a))continue;
  const church=x.source_name==='church-calendar',owner=orgs.find(o=>o.slug===x.auxiliary_slug)?.name||'Ward';
  hits.push({church,owner,label:(church?'Church calendar • ':'')+(x.title||'Another activity')+' · '+[owner,x.audience_name].filter(Boolean).join(' / '),id:[x.key,start,end,x.auxiliary_slug,x.audience_name,x.location,church]})
 }
 for(let day=a.slice(0,10);day+'T00:00'<b;day=next(day)){
  for(const x of rules){
   if(!same(norm(x.room),key)||!occurs(x,day)||day+'T'+x.end<=a||day+'T'+x.start>=b)continue;
   const [owner,group]=names(x);
   if(r.auxiliary_slug===x.org&&(x.sub===-1||r.audience_name===group))continue;
   hits.push({owner,label:'Standing assignment · '+owner+' / '+group+' · '+day,id:[day,x]})
  }
 }
 return hits.sort((a,b)=>Number(b.church)-Number(a.church)||a.label.localeCompare(b.label))
}
export function checkSchedule(r,room,rows){
 const hits=conflicts(r,room,rows);
 return hits.length?room+' · '+hits.map(h=>h.label).join(' • '):''
}
