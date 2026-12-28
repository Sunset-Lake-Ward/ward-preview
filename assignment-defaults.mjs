const group=x=>x.sub===-1?'':window.plan.names(x)[1];
const matches=(r,x,d)=>r.auxiliary_slug===x.org&&(!group(x)||r.audience_name===group(x))&&
 !r.is_all_day&&r.start?.slice(0,10)===d&&r.start<d+'T'+x.end&&(r.end||d+'T24:00')>d+'T'+x.start;
export function assign(r){
 if(!r||r.status==='published'||r.ward_archived_at||r.source_name==='church-calendar')return r;
 if(r.location?.trim()&&r.location!==r.autoRoom){delete r.autoRoom;return r}
 const d=r.start?.slice(0,10);
 const rooms=d?window.plan.rules.filter(x=>matches(r,x,d)&&window.plan.occurs(x,d)).map(x=>x.room):[];
 r.location=r.autoRoom=[...new Set(rooms)].join(', ');
 return r
}
export function schedule(list,filter,first,to,create){
 const [org,sub]=filter.split('|');
 const rules=window.plan.rules.filter(x=>x.org===org&&(!sub||!group(x)||sub===group(x)));
 if(!rules.length)return list;
 const out=[...list],start=Date.parse(first+'T12:00Z');
 for(let i=0;i<=(to?366:90);i++){
  const day=new Date(start+i*86400000).toISOString().slice(0,10);
  if(to&&day>to)break;
  for(const x of rules){
   if(!window.plan.occurs(x,day))continue;
   const host=sub||group(x);
   if(out.some(r=>!r.genericSlot&&matches(r,x,day)&&(r.audience_name||'')===host))continue;
   const generic=out.findIndex(r=>r.genericSlot&&r.start.startsWith(day));
   if(generic>=0)out.splice(generic,1);
   out.push(create(day,{audience_name:host,start:day+'T'+x.start,end:day+'T'+x.end}));
  }
 }
 return out.sort((a,b)=>a.start.localeCompare(b.start))
}
