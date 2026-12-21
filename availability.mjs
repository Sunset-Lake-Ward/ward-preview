export const validTime=r=>!!(r.start&&r.end&&r.start.slice(0,10)===r.end.slice(0,10)&&r.start<r.end&&!r.is_all_day);
const norm=s=>(s||'').trim().toLowerCase();
const same=(a,b)=>a===b||a==='gym'&&b.startsWith('gym (')||b==='gym'&&a.startsWith('gym (');
export function checkSchedule(r,room,rows){
 if(!validTime(r))return '';
 const {rules,occurs,names}=window.plan,day=r.start.slice(0,10),key=norm(room);
 const rule=rules.find(x=>same(norm(x.room),key)&&occurs(x,day)&&r.start.slice(11,16)<x.end&&x.start<r.end.slice(11,16)&&!(r.auxiliary_slug===x.org&&(x.sub===-1||r.audience_name===names(x)[1])));
 if(rule)return room+' · Standing assignment for '+names(rule).join(' / ');
 const other=rows.find(x=>x!==r&&(!r.key||x.key!==r.key)&&(!r.id||r.id!==x.id)&&!x.ward_archived_at&&!['cancelled','archived'].includes(x.status)&&same(norm(x.location),key)&&x.start&&(x.is_all_day?x.start.slice(0,10)<=day&&(!x.end?x.start.slice(0,10)===day:x.end>day+'T00:00'):x.start<r.end&&(x.end||x.start.slice(0,10)+'T23:59')>r.start));
 return other?room+' · '+(other.title||'Another activity'):''
}
