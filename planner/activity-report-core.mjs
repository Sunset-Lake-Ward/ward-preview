export const ZONE='America/New_York';
export function localDateTime(value){
 if(!value)return '';
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:ZONE,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value)).map(x=>[x.type,x.value]));
 return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export function toInstant(value){
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value))throw Error('Enter a valid date and time.');
 const wall=Date.parse(value+'Z');if(!Number.isFinite(wall))throw Error('Enter a valid date and time.');
 let result=wall;
 for(let i=0;i<4;i++)result+=wall-Date.parse(localDateTime(result)+'Z');
 if(localDateTime(result)!==value)throw Error('That local time does not exist because the clocks change. Choose another time.');
 return new Date(result).toISOString();
}
export function reportStatus(e,now=Date.now()){
 if(e.ward_archived_at||['archived','cancelled'].includes(e.status))return 'Closed';
 let end=e.ends_at?Date.parse(e.ends_at):null;
 if(!Number.isFinite(end))end=Date.parse(toInstant(localDateTime(e.starts_at).slice(0,10)+'T23:59'))+59999;
 if(Number.isFinite(end)&&end<now)return 'Closed';
 return e.status==='published'?'Published':'Pending';
}
export function closedReason(e){return e.ward_archived_at||e.status==='archived'?'Archived':e.status==='cancelled'?'Cancelled':'Finished';}
export function safeLink(value){
 if(!value)return '';
 const u=new URL(value);if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw Error('Use a complete https:// or http:// link.');return u.href;
}
export function payload(row){
 const start=toInstant(row.is_all_day?row.start.slice(0,10)+'T00:00':row.start);
 const end=row.is_all_day?new Date(Date.parse(toInstant((row.end||row.start).slice(0,10)+'T23:59'))+59999).toISOString():row.end?toInstant(row.end):null;
 if(!row.title.trim())throw Error('Enter an activity name.');
 if(!row.auxiliary_slug)throw Error('Choose an organization.');
 if(end&&Date.parse(end)<Date.parse(start))throw Error('End time must be after the start time.');
 return {id:row.id||null,updated_at:row.updated_at||null,title:row.title.trim(),starts_at:start,ends_at:end,
  auxiliary_slug:row.auxiliary_slug,audience_name:row.audience_name||null,invited_audiences:row.invited_audiences||[],is_all_day:!!row.is_all_day,location:row.location||'',description:row.description||'',
  action_url:safeLink(row.action_url||''),action_label:row.action_label||'',signup_id:row.signup_id||null};
}
