export const AUDIENCES=[['ward','Entire Ward'],['all-youth','All Youth'],['all-young-women','All Young Women'],['all-young-men','All Young Men'],['relief-society','Relief Society'],['elders-quorum','Elders Quorum'],['primary','Primary'],['sunday-school','Sunday School'],['yw-builders-of-faith','Young Women — Builders of Faith'],['yw-messengers-of-hope','Young Women — Messengers of Hope'],['yw-gatherers-of-light','Young Women — Gatherers of Light'],['ym-deacons','Young Men — Deacons Quorum'],['ym-teachers','Young Men — Teachers Quorum'],['ym-priests','Young Men — Priests Quorum']];
export const HOST_GROUPS={'primary':['Activity Days 1','Activity Days 2','Activity Days 3'],'ward':['Activities Committee'],'young-women':['Builders of Faith','Messengers of Hope','Gatherers of Light'],'young-men':['Deacons Quorum','Teachers Quorum','Priests Quorum']};

for(const org of window.plan.orgs){
 const prior=HOST_GROUPS[org.slug]||[], groupName=org.slug==='ward'?'Entire Ward':org.name;
 if(org.groups.length)HOST_GROUPS[org.slug]=org.groups;
 const row=AUDIENCES.find(a=>a[0]===org.slug);if(row)row[1]=groupName;else if(!['young-men','young-women'].includes(org.slug))AUDIENCES.push([org.slug,org.name]);
 org.groups.forEach((g,i)=>{const label=org.name+' — '+g,old=AUDIENCES.find(a=>prior[i]&&a[1].endsWith(' — '+prior[i]));if(old)old[1]=label;else AUDIENCES.push([org.slug+'-group-'+i,label])})
}
export function invitedNames(row) {
 return (row.invited_audiences||[]).map(key=>AUDIENCES.find(a=>a[0]===key)?.[1]||key).join(', ');
}
export function dateLabel(value) {
 if(!value) return 'Date not set';
 const date=new Date(value+(value.length===10?'T00:00':'')+'Z');
 if(!Number.isFinite(date.getTime()))return value.replace('T',' ');
 return new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric',...(value.length>10?{hour:'numeric',minute:'2-digit'}:{})}).format(date);
}
export function activityDate(row){
 return dateLabel(row.is_all_day?row.start?.slice(0,10):row.start)+(row.is_all_day?' · All day':row.end?' – '+dateLabel(row.end):'');
}
export function reportRows(rows,{view='all',organization='',search='',from='',to='',sort='date_asc',group='none',status=()=>'',orgName=x=>x}={}){
 const [org,subgroup]=organization.split('|');
 const query=search.trim().toLowerCase();
 return rows.filter(r=>!r.id||(
  participates(r,org,subgroup)&&
  (!query||[r.title,r.description,r.location,r.audience_name,orgName(r.auxiliary_slug),invitedNames(r)].join(' ').toLowerCase().includes(query))&&
  (!from||r.start?.slice(0,10)>=from)&&(!to||r.start?.slice(0,10)<=to)&&
  (view==='all'||(view==='closed'?status(r)==='Closed':view==='pending'?status(r)==='Pending':status(r)!=='Closed'))
 )).sort((a,b)=>{
  if(group==='organization'||sort==='organization'){
   const byOrg=orgName(a.auxiliary_slug).localeCompare(orgName(b.auxiliary_slug));
   if(byOrg)return byOrg;
  }
  const d=(a.start||'9999').localeCompare(b.start||'9999');
  return (sort==='date_desc'?-d:d)||(a.title||'').localeCompare(b.title||'');
 });
}
export function groupLabel(row,group,orgName){
 if(group==='month'){
  if(!row.start)return 'Date not set';
  return new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(row.start.slice(0,7)+'-01T00:00:00Z'));
 }
 if(group==='date')return row.start?.slice(0,10)||'Date not set';
 if(group==='organization')return orgName(row.auxiliary_slug);
 return '';
}
export function printableReport(rows,{escape,orgName,status,summary=''}={}){
 const dateFormat=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
 const timeFormat=new Intl.DateTimeFormat('en-US',{timeZone:'UTC',hour:'numeric',minute:'2-digit'});
 const ordered=[...rows].sort((a,b)=>(a.start||'9999').localeCompare(b.start||'9999'));
 let previousMonth='';
 const body=ordered.map(row=>{
  const month=groupLabel(row,'month',orgName);
  const heading=month===previousMonth?'':`<tr class="print-group"><th colspan="6">${escape(month)}</th></tr>`;
  previousMonth=month;
  const date=row.start?dateFormat.format(new Date(row.start.slice(0,10)+'T00:00:00Z')):'';
  const time=row.is_all_day?'All day':row.start?timeFormat.format(new Date(row.start+'Z')):'';
  const cells=[row.title,date,time,row.location,orgName(row.auxiliary_slug),status(row)];
  return heading+'<tr>'+cells.map(cell=>`<td>${escape(cell||'')}</td>`).join('')+'</tr>';
 }).join('');
 const columns=['Activity','Date','Time','Location','Organization','Status'];
 return `<h1>Ward Activity Report</h1><p>${escape([summary,'Eastern time'].filter(Boolean).join(' · '))}</p><table class="compact-print"><thead><tr>${columns.map(column=>`<th scope="col">${column}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>${rows.length?'':'<p>No activities match these filters.</p>'}`;
}

export function participates(r,org,group=''){
 if(!org)return true;
 if(r.auxiliary_slug===org&&(!group||group===r.audience_name||(!r.audience_name&&HOST_GROUPS[org])))return true;
 if(!['young-men','young-women'].includes(org))return (r.invited_audiences||[]).some(k=>k===org||k.startsWith(org+'-group-')&&(!group||HOST_GROUPS[org]?.[Number(k.split('-').pop())]===group));
 const prefix=org==='young-men'?'ym-':'yw-';
 return (r.invited_audiences||[]).some(k=>['ward','all-youth','all-'+org].includes(k)||
   (k.startsWith(prefix)&&(!group||AUDIENCES.find(a=>a[0]===k)?.[1].endsWith(' — '+group))));
}
export function wednesdays(from,to){
 const days=[],d=new Date(from+'T12:00Z');
 d.setUTCDate(d.getUTCDate()+(10-d.getUTCDay())%7);
 while(Number.isFinite(+d)&&d.toISOString().slice(0,10)<=to){
  if(days.length>=53)throw Error('Choose up to one year at a time.');
  days.push(d.toISOString().slice(0,10));d.setUTCDate(d.getUTCDate()+7);
 }
 return days;
}
export function mayEditActivity(member,r){return member&&['admin','publisher','editor'].includes(member.role)&&(['admin','publisher'].includes(member.role)||r.auxiliary_slug===member.auxiliary_slug)&&!r.ward_archived_at&&!['archived','cancelled'].includes(r.status)}
