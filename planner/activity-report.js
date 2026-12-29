import {plannerDesk} from './planner-desk.mjs?v=reminders24';
import {assign as standing,schedule} from './assignment-defaults.mjs?v=14';
import {browse,attach,setRooms} from './ward-picker.mjs?v=roster23';
import {unavailable} from './ward-catalog.mjs';
import {checkSchedule,validTime,conflicts} from './ward-availability.mjs';
import {configure,plan} from './ward-catalog.mjs';
import {rooms, reservationNote, roomSuggestion} from './meetinghouse-rooms.mjs';
import {planRows,draftRows} from './youth-grid.mjs';
import {mayEditActivity,participates,AUDIENCES,HOST_GROUPS,reportRows,groupLabel,printableReport,invitedNames,activityDate} from './activity-report-options.mjs';
import {possibleDuplicates} from './activity-duplicates.mjs';
const client={auth:{getSession:async()=>({data:{session:{user:{id:'demo'}}}}),onAuthStateChange(){}}};
const model={admin:true,ward:true,manage:true,me:'demo',requests:[],people:[{id:'demo',name:'Avery',email:'avery@example.org',role:'admin',org:'ward'},{id:'example',name:'Riley',email:'riley@example.org',org:'young-men',role:'editor'}],proposals:[],cohosts:[],youth:[],pages:[{id:'example',title:'Announcements'}],pageUsers:[]};
let inactive=[];
const eventList=window.sample.events;
for(const e of eventList)e.updated_at=new Date().toISOString();
const church=window.plan.protectedEvent;
eventList.push({...eventList[0],id:'church-demo',title:church.title,source_name:'church-calendar',location:church.location});
async function api(path,{body}={}){
const {op,args:a={}}=body||{},id=crypto.randomUUID(),stamp=new Date().toISOString();
if(path==='rpc/ward_spaces')return {rules:window.plan.rules};
if(path==='rpc/ward_activity_write'){
 const b=body.p_event,prior=eventList.find(e=>e.id===b.id),n={...prior,...b,id:b.id||id,updated_at:stamp,status:body.p_action==='publish'?'published':'submitted'};
 if(prior)Object.assign(prior,n);else eventList.push(n);
 if(b.cohosts)model.cohosts=model.cohosts.filter(x=>x.event_id!==n.id).concat(b.cohosts.map(([org,team])=>({event_id:n.id,org,team})));
 const req=model.requests.find(t=>t.id===b.room_ticket);if(req){req.saved=true;req.body=n}
 return n
}
if(path==='rpc/planner_leader_change'){
 if(op==='inactive')return inactive;
 const person=[...model.people,...inactive].find(p=>p.id===a.id);if(!person||person.id==='demo')throw Error('Choose a sample editor.');
 if(op==='remove'){inactive.push(person);model.people=model.people.filter(p=>p!==person)}
 else{Object.assign(person,a);if(op==='restore'){inactive=inactive.filter(p=>p!==person);model.people.push(person)}}return true
}
if(path==='rpc/ward_planning'){
 if(op==='groups')return Object.fromEntries(window.plan.orgs.map(o=>[o.slug,o.groups]));
 if(op==='desk')return model;
 if(op==='directory'){let o=window.plan.orgs.find(o=>o.slug===a.org);if(!o){o={slug:id};window.plan.orgs.push(o)}Object.assign(o,{name:a.name,groups:a.groups});localStorage.setItem('wardPreviewGroups2',JSON.stringify(window.plan.orgs));return true}
 if(op==='inspectSaved')return {claims:['sample']};
 if(op==='request'||op==='sharedSaved'){let saved=op==='sharedSaved';let t={id,can:true,owners:[a.body?.location?.includes("Gym")?"young-men":"ward"],mine:true,created:stamp,claims:[],saved,body:saved?eventList.find(e=>e.id===a.id):a.body,note:a.note||'',state:saved?'Approved':'Pending'};if(!t.body)throw Error('Save this sample activity first.');model.requests.unshift(t);return t}
 if(op==='decide'||op==='alternative'){const t=model.requests.find(t=>t.id===a.id);t.state=a.decision||'Alternative suggested';if(a.room)t.note=a.room;return true}
 if(op==='addEditor')model.people.push({...a,id,role:'editor'});
 else if(op==='addPage')model.pageUsers.push({...a,id,title:'Announcements'});
 else if(op==='removePage')model.pageUsers=model.pageUsers.filter(p=>p.id!==a.id);
 else if(op==='access'&&a.kind==='Youth'){model.youth=model.youth.filter(y=>y.email!==a.email);if(!a.remove)model.youth.push(a)}
 else if(op==='access')Object.assign(model.people.find(p=>p.id===a.id),a,{manager:a.manage});
 else throw Error('This action requires the private site.');
 return true
}
return structuredClone(window.sample[path.split('?')[0]]||[])
}
import {ZONE,localDateTime,toInstant,reportStatus,closedReason,safeLink,payload} from './activity-report-core.mjs';
const dashboard=document.getElementById('dashboardCard'),nav=dashboard?.querySelector('.workspace-tabs');
if(nav)setup();
function setup(){
 const tab=document.createElement('button');tab.type='button';tab.className='workspace-tab';tab.textContent='Activity Report';tab.dataset.panel='activityReportPanel';tab.hidden=true;nav.prepend(tab);const calendarTab=document.createElement('button');calendarTab.type='button';calendarTab.className='workspace-tab';calendarTab.textContent='Calendar';calendarTab.dataset.calendarShortcut="";calendarTab.hidden=true;tab.after(calendarTab);
 const panel=document.createElement('section');panel.id='activityReportPanel';panel.className='workspace-panel';panel.hidden=true;
 panel.innerHTML=`<div class="manager-heading"><h2 tabindex="-1">Activity Report</h2><button class="button secondary" type="button" data-refresh>Refresh</button></div>
 <p><a href="manage.html#assign">Manage Rooms, Room Assignments and building map</a></p><small data-access-note></small><p class="activity-report-help">Select activities to edit or publish. Open an activity to change its details. Times are Eastern. Website edits do not change Church Calendar reservations.</p>
 <div class="activity-toolbar"><label>Layout<select data-layout><option value="compact">Spreadsheet</option><option value="detailed">Detailed</option></select></label><label>Show<select data-view><option value="upcoming">Upcoming</option><option value="pending">Pending</option><option value="closed">Past &amp; archived</option><option value="all">All activities</option></select></label><label>Organization<select data-org></select></label><label>From<input type="date" data-from></label><label>Through<input type="date" data-to></label><label>Sort<select data-sort><option value="month">By Month</option><option value="date_asc">Earliest First</option><option value="date_desc">Latest First</option><option value="organization">By Auxiliary</option></select></label><label>Search<input data-search placeholder="Activity or details"></label><button class="button" type="button" data-new>Add activity</button><button class="button secondary" type="button" data-sync-review>Calendar matches</button><button class="button secondary" type="button" data-review>Review duplicates</button><button class="button secondary" type="button" data-add>Bulk add activities</button><button type="button" class="button secondary" data-pattern>Select by pattern</button><button type="button" class="button secondary" data-fill-room hidden></button><button type="button" class="button secondary" data-clear-rows hidden>Clear selection</button><button class="button secondary" type="button" data-edit-selected>Edit selected</button><button class="button secondary" type="button" data-save>Save all changes</button><button class="button" type="button" data-publish>Publish selected</button><button class="button secondary" type="button" data-archive-checked>Archive checked</button><button class="button secondary" type="button" data-print>Print report</button></div>
 <div class="leader-calendar" hidden><div class="leader-month-controls"><button type="button" class="button secondary" data-month-prev aria-label="Previous month">Previous</button><h3 data-month-title></h3><button type="button" class="button secondary" data-month-next aria-label="Next month">Next</button></div><p>Choose a date to add an activity, or an event to edit its details. Unpublished activities stay private until published.</p><div data-month-grid class="leader-month-grid"></div></div><p role="status" aria-live="polite" data-status></p><div class="calendar-key"><strong>Key</strong><span>Blank = Website</span><span class="origin-church">● Church = Church calendar</span><span>↔ Linked = both calendars</span><span>⚠ Review = tap for details</span></div><div class="activity-table-wrap"><table class="activity-table"><thead><tr><th><input type="checkbox" data-all aria-label="Select visible activities"></th><th>Activity</th><th>Information</th><th>Links</th><th>Status &amp; actions</th></tr></thead><tbody></tbody></table></div>
 <dialog class="activity-detail calendar-review" data-sync-panel><form method="dialog"><button class="button">Close</button></form><h3>Calendar matches</h3><p>Linked listings use website details and fill gaps from the Church calendar. Reservations stay on the Church calendar. Drafts remain private.</p><p role="status" data-sync-message></p><div data-sync-items></div></dialog>
 <dialog class="activity-detail" data-audit><form method="dialog"><button class="button">Close</button><h3>Possible duplicates</h3><p>Similar titles on the same date may be separate activities. Check both before archiving a copy in the report. This does not cancel a Church reservation.</p><div data-pairs></div></form></dialog>
 <dialog class="activity-bulk activity-detail"><form method="dialog"><h3>Bulk add activities</h3><p>Drag ↓ down a column to copy a value, or tap it to replace all values below. Times are Eastern.</p><div class="bulk-scroll"><div class="bulk-head"><span>#</span><span>Activity</span><span>Start</span><span>End</span><span>Host</span><span>Location / notes</span><span>More</span></div><div data-bulk-rows></div></div><p role="status" data-bulk-status></p><button type="button" class="button secondary" data-bulk-more>Add another row</button><div class="activity-dialog-actions"><button formnovalidate value="cancel" class="button secondary">Cancel</button><button type="button" class="button" data-bulk-apply>Add all to report</button></div></form></dialog>
 <dialog class="activity-detail" data-edit-dialog><form method="dialog"><button type="button" class="button secondary" data-detail-back>← Back</button><h3>Activity details</h3><p data-detail-title></p><label>Activity<input data-detail-name maxlength="200"></label><label>Organization<select data-detail-org></select></label><label>Hosting subgroup<select data-detail-host></select></label><details data-cohost><summary>Co-hosts</summary><div></div></details><details class="activity-invitations"><summary>Who is invited?</summary><div data-invited></div></details><label>Location / public notes<input data-detail-location list="meetinghouseRoomChoices" maxlength="2000" aria-describedby="meetinghouseLocationHelp"></label><datalist id="meetinghouseRoomChoices">${rooms.map(([name])=>`<option value="${name}"></option>`).join("")}</datalist><p id="meetinghouseLocationHelp">Choose a room or type another location. ${reservationNote} <a href="manage.html#assign" target="_blank" rel="noopener">Building map</a></p><button type="button" class="button secondary" data-use-room hidden></button><div class="activity-detail-dates"><label>Start (Eastern)<input data-detail-start type="datetime-local"></label><label>End (Eastern)<input data-detail-end type="datetime-local"></label></div><label class="activity-all-day"><input data-detail-all-day type="checkbox"> All day</label><label>Description<textarea data-description maxlength="20000"></textarea></label><details class="extras"><summary>Signup, flyer and links</summary><label>Connected signup<select data-detail-signup></select></label><label>Event flyer or image<input data-event-flyer type="file" accept="image/jpeg,image/png,image/webp,application/pdf"><small>JPG, PNG, WebP, or PDF up to 10 MB. Flyers appear publicly when the event is published.</small></label><a data-current-flyer target="_blank" rel="noopener noreferrer" hidden>View attached flyer</a><label>Link<input data-url type="url" placeholder="https://..."></label><label>Link label<input data-label maxlength="120" placeholder="More information"></label><p>These details appear with the event on the website after publication. Avoid private coordination notes.</p></details><div class="activity-duplicate-warning" role="status" data-duplicate-warning hidden></div><p role="status" data-dialog-status></p><div class="activity-dialog-actions"><button type="button" class="button secondary" data-detail-archive>Archive</button><button class="button secondary" value="cancel">Cancel</button><button class="button secondary" type="button" data-detail-apply>Apply to row</button><button class="button" type="button" data-detail-save>Save event</button><button class="button secondary" type="button" data-detail-unpublish>Unpublish</button><button class="button" type="button" data-detail-publish>Publish event</button></div></form></dialog>`;
 dashboard.append(panel);const $=s=>panel.querySelector(s),tbody=$('tbody'),status=$('[data-status]'),dialog=$('[data-edit-dialog]'),bulk=$('.activity-bulk');
 let editQueue=[],roomDefaults=[],member=null,orgs=[],signups=[],rows=[],busy=false,loaded=false,generation=0,detailKey=null,calendarView=false,month=new Date(new Date().getFullYear(),new Date().getMonth(),1),handledRequest=false;
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const rowStatus=r=>r.id?reportStatus(r):'Pending';
 const publishable=()=>member?.publish===true||['admin','publisher'].includes(member?.role),allowedOrg=o=>['admin','publisher'].includes(member?.role)||o.slug===member?.auxiliary_slug;
 const compact=document.createElement('style');compact.textContent=`
 #activityReportPanel dialog[data-edit-dialog]{width:min(940px,96vw);max-width:96vw;max-height:92dvh;padding:14px;box-sizing:border-box;overflow:auto}
 #activityReportPanel [data-edit-dialog] form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start;gap:8px 12px}
 #activityReportPanel [data-edit-dialog] form>*{margin:0;min-width:0}
 #activityReportPanel [data-edit-dialog] :is(label,p,summary){font-size:14px;line-height:1.3;gap:3px}
 #activityReportPanel [data-edit-dialog] summary{padding:9px;background:#e4f1ee;cursor:pointer;font-weight:bold}
 #activityReportPanel [data-edit-dialog] :is(select,input:not([type=checkbox]),textarea){padding:6px;min-height:36px;width:100%;box-sizing:border-box;margin:0}
 #activityReportPanel [data-edit-dialog] textarea{height:64px;min-height:54px}
 #activityReportPanel [data-edit-dialog] [data-cohost] label{display:flex;align-items:center;gap:6px;padding:5px}
 #activityReportPanel [data-edit-dialog] :is([data-detail-title],p:empty){display:none}
 #activityReportPanel [data-edit-dialog] :is(details[open],.activity-dialog-actions,.activity-detail-dates,[role=status],.extras){grid-column:1/-1}
 #activityReportPanel [data-edit-dialog] .activity-dialog-actions{position:sticky;bottom:-14px;padding:7px;background:#fffaf1;display:flex;flex-wrap:wrap;gap:5px;z-index:3}
 #activityReportPanel [data-edit-dialog] button{min-height:36px;padding:6px 10px;width:auto;justify-self:start}
 @media(max-width:650px){#activityReportPanel [data-edit-dialog] form{grid-template-columns:minmax(0,1fr)}#activityReportPanel [data-edit-dialog] .activity-dialog-actions button{font-size:13px}}
 `;document.head.append(compact);
 const warnings=document.createElement('div');status.after(warnings);
 const canEdit=r=>mayEditActivity(member,r);
 function open(asCalendar=false){calendarView=asCalendar;for(const p of dashboard.querySelectorAll('.workspace-panel'))p.hidden=p!==panel;for(const b of nav.querySelectorAll('.workspace-tab'))b.classList.toggle('active',b===(calendarView?calendarTab:tab));panel.hidden=false;if(!loaded)load();else render();}
 tab.addEventListener('click',()=>open(false));calendarTab.addEventListener('click',()=>open(true));
 window.addEventListener('hashchange',()=>{if(['#activity-report','#calendar'].includes(location.hash)&&!tab.hidden)open(location.hash==='#calendar');});
 async function pages(path){let all=[];for(let offset=0;offset<10000;offset+=500){const part=await api(path+'&limit=500&offset='+offset);all.push(...part);if(part.length<500)return all;}throw Error('This report has more than 10,000 activities. Narrow the report before loading.');}
 const call=(op,args={})=>api('rpc/ward_planning',{method:'POST',body:{op,args}});
 function assign(r){
  standing(r);
  if(!r.id&&!r.location&&!r.placeholder&&!r.manualRoom)r.location=r.autoRoom=roomSuggestion(roomDefaults,r.auxiliary_slug,r.audience_name);
  return r
 }
 function checkRoom(){
  const d=document.createElement('dialog');d.className='activity-detail';d.style.cssText='width:min(94vw,430px);padding:20px;box-sizing:border-box';d.setAttribute('aria-label','Check a room');
  d.innerHTML='<form><h2>Check a room</h2><p>Check known reservations in Eastern time. This lookup does not reserve a room.</p><label>Date<input type="date" name="day" required></label><label>Start<input type="time" name="begin" value="19:00" required></label><label>End<input type="time" name="finish" value="20:00" required></label><p role="status"></p><button type="button" class="button secondary">Close</button> <button class="button" type="submit">Check availability</button></form>';
  document.body.append(d);const f=d.querySelector('form'),{day,begin,finish}=f.elements;
  day.value=$('[data-from]').value||localDateTime(Date.now()).slice(0,10);
  f.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();
  f.onsubmit=e=>{e.preventDefault();const note=f.querySelector('[role=status]');note.textContent='';
   if(finish.value<=begin.value){note.textContent='Choose an end time after the start.';return}
   browse({lookup:true,targets:[{start:day.value+'T'+begin.value,end:day.value+'T'+finish.value,auxiliary_slug:'__lookup__'}],rows});
  };d.showModal()
 }
 const desk=plannerDesk({panel,checkRoom,call,request:async()=>({mode:'preview',rows:model.people.map(p=>({label:p.name,email:p.email.toLowerCase(),org:p.org,level:p.role,login:p.id==='demo'?new Date().toISOString():null}))}),
 changeLeader:(op,args={})=>api('rpc/planner_leader_change',{method:'POST',body:{op,args}}),
 issueCode:async()=>{throw Error('Codes are disabled in the public preview.')},groups:HOST_GROUPS,orgs:()=>orgs,rows:()=>rows,resume(t){
  const b=t.body;let r=b.id?rows.find(x=>x.id===b.id):rows.find(x=>!x.id&&x.ticket===t.id);
  if(b.id&&(!r||!canEdit(r)||r.updated_at!==b.updated_at))throw Error('The activity changed. Refresh and request a new review.');
  if(!r)r=addRow();
  if(r.dirty&&r.ticket!==t.id)throw Error('Save or undo existing edits on this row first.');
  Object.assign(r,{title:b.title,start:localDateTime(b.starts_at),end:localDateTime(b.ends_at),is_all_day:b.is_all_day,location:b.location,auxiliary_slug:b.auxiliary_slug,audience_name:b.audience_name||'',invited_audiences:b.invited_audiences||[],description:b.description,action_url:b.action_url,action_label:b.action_label,ticket:t.id,approvedBody:b,dirty:true});
  render();openDetails(r)
 },review(p){
  const r=rows.find(x=>x.id===p.event_id);
  if(!r||!canEdit(r)||r.dirty)throw Error('The host leader must review this on a clean activity row.');
  openDetails(r);$('[data-detail-name]').value=p.title;$('[data-description]').value=p.details||'';
 }});
 function fromEvent(e){return {...e,key:e.id,start:localDateTime(e.starts_at),end:localDateTime(e.ends_at),description:e.description||'',location:e.location||'',action_url:e.action_url||'',action_label:e.action_label||'',dirty:false,selected:false,message:''};}
 let pairData=[],pairsById=new Map(),calendarPairs=[],pairError=false;
 async function readPairs(){
  try{const data=await pages('ward_calendar_pairs?select=*&order=website,church');pairError=false;return data;}
  catch{pairError=true;return [];}
 }
 function indexPairs(){
  const byId=new Map(rows.filter(r=>r.id).map(r=>[r.id,r]));
  pairsById=new Map();calendarPairs=[];
  function add(p){
   const w=byId.get(p.website),c=byId.get(p.church);
   if(!w||!c||[w,c].some(r=>rowStatus(r)==='Closed'))return;
   const entry={...p,w,c};
   calendarPairs.push(entry);
   if(p.decision==='separate')return;
   for(const r of [w,c]){
    if(!pairsById.has(r.id))pairsById.set(r.id,[]);
    pairsById.get(r.id).push(entry);
   }
  }
  pairData.forEach(add);
  const churches=rows.filter(r=>r.source_name==='church-calendar'&&r.status==='published');
  for(const w of rows.filter(r=>r.id&&!r.source_name&&rowStatus(r)==='Pending')){
   for(const c of churches){
    if(w.start.slice(0,10)!==c.start.slice(0,10))continue;
    if(w.title.trim().toLowerCase()===c.title.trim().toLowerCase()||
       (w.start===c.start&&w.auxiliary_slug===c.auxiliary_slug&&
       ((w.location&&w.location===c.location)||/^(young (men|women)|ym|yw|youth|combined|mutual)( activity| activities| night)?$/i.test(c.title.trim()))))
     add({website:w.id,church:c.id,draft:true,reason:'Website draft overlaps a Church entry. Review before publishing.'});
   }
  }
  const count=calendarPairs.filter(p=>!p.linked&&p.decision!=='separate').length;
  $('[data-sync-review]').textContent=pairError?'Retry calendar check':count?'Needs review ('+count+')':'Calendar matches';
 }
 const reviewDialog=$('[data-sync-panel]');
 function showMatches(id){
  const selected=calendarPairs.filter(p=>!id||p.website===id||p.church===id);
  const line=(name,r)=>'<div><b>'+name+'</b> · '+esc(r.title)+'<br>'+esc([activityDate(r),orgName(r.auxiliary_slug),r.audience_name,r.location||'No room listed',rowStatus(r)].filter(Boolean).join(' · '))+'</div>';
  const item=p=>{
   const index=calendarPairs.indexOf(p);
   const button=(value,label)=>'<button class="button secondary" type="button" data-choice="'+value+'" data-pair="'+index+'">'+label+'</button>';
   let actions='';
   if(!p.draft&&['admin','publisher'].includes(member?.role)){
    if(p.decision)actions=button('reset','Undo decision');
    else actions=(p.linked?'':button('link','Link · use website details'))+button('separate','Keep separate');
   }
   return '<article><strong>'+esc(p.decision==='separate'?'Kept separate':p.linked?'Linked · website first':p.reason)+'</strong>'+line('Website',p.w)+line('Church',p.c)+actions+'</article>';
  };
  const pending=selected.filter(p=>!p.linked&&p.decision!=='separate'),done=selected.filter(p=>!pending.includes(p));
  $('[data-sync-items]').innerHTML=pending.map(item).join('')+(!pending.length&&!id?'<p>Nothing needs clarification.</p>':'')+(done.length?'<details '+(id?'open':'')+'><summary>Linked or kept separate ('+done.length+')</summary>'+done.map(item).join('')+'</details>':'');
  $('[data-sync-message]').textContent='';
  reviewDialog.showModal();
 }
 $('[data-sync-review]').onclick=async()=>{
  if(pairError){pairData=await readPairs();indexPairs();render();if(pairError){status.textContent='Calendar check unavailable. Try Refresh.';return;}}
  showMatches();
 };
 tbody.addEventListener('click',e=>{const el=e.target.closest('[data-origin]');if(el)showMatches(el.dataset.origin);});
 $('[data-sync-items]').onclick=async e=>{
  const btn=e.target.closest('[data-choice]');if(!btn||busy)return;
  const p=calendarPairs[+btn.dataset.pair],message=$('[data-sync-message]');
  if(rows.some(r=>r.dirty)){message.textContent='Save your changes first.';return;}
  if(!confirm(btn.textContent+'? This changes the website calendar only. Both original entries are retained.'))return;
  btn.disabled=true;
  try{
   await api('rpc/ward_choose_calendar_pair',{method:'POST',body:{p_web:p.w.id,p_church:p.c.id,p_decision:btn.dataset.choice,p_web_time:p.w.updated_at,p_church_time:p.c.updated_at}});
   pairData=await readPairs();indexPairs();render();reviewDialog.close();status.textContent='Calendar decision saved.';
  }catch(err){message.textContent=err.message;btn.disabled=false;}
 };
 async function load(){
  if(busy)return;if(rows.some(r=>r.dirty)&&!confirm('Refresh will discard unsaved changes in this report. Continue?'))return;
  const priorFilter=loaded?$('[data-org]').value:null;const g=++generation;status.textContent='Loading activities…';
  try{const {data}=await client.auth.getSession();if(!data?.session)throw Error('Please sign in to the Leadership Portal.');
   const ms=await api('site_members?select=user_id,role,auxiliary_slug,active&user_id=eq.'+encodeURIComponent(data.session.user.id));member=ms.find(m=>m.active);
   if(!member||!['admin','publisher','editor'].includes(member.role))throw Error('Your assignment does not allow activity editing.');
   const directory=await call('groups');
   if(directory&&!Array.isArray(directory))Object.assign(HOST_GROUPS,directory);
   const settings=await api('rpc/ward_spaces',{method:'POST',body:{}});
   const [revisions,links,os,es,ss]=await Promise.all([api("rpc/planner_revisions",{method:"POST",body:{}}),readPairs(),api('auxiliaries?select=slug,name&is_active=eq.true&order=display_order'),pages('events?select=*&is_practice=eq.false&order=starts_at.desc,id.asc'),pages('signup_sheets?select=id,slug,title,auxiliary_slug,status,visibility&is_practice=eq.false&order=title.asc,id.asc')]);
   const defaults=[];
   if(member.role==='editor')member.publish=(await call('publishRight').catch(()=>false))===true;
   if(g!==generation)return;configure(settings,os);roomDefaults=defaults;orgs=os;signups=ss;const drafts=new Map(revisions.map(d=>[d.id,d]));
   rows=es.map(e=>fromEvent(drafts.has(e.id)?{...e,...drafts.get(e.id),status:'submitted'}:e)).map(assign).map(remember);pairData=links;indexPairs();loaded=true;await desk.refresh().catch(()=>{});if(g!==generation)return;
   $('[data-org]').innerHTML='<option value="">All available organizations</option>'+orgs.map(o=>`<option value="${esc(o.slug)}">${esc(o.name)}</option>`+(HOST_GROUPS[o.slug]||[]).map(g=>`<option value="${esc(o.slug+'|'+g)}">${esc(o.name+' / '+g)}</option>`).join('')).join('');
   $('[data-org]').value=priorFilter??(member.auxiliary_slug||'');$('[data-publish]').hidden=!publishable();status.textContent=`${rows.length} activities loaded. Save keeps edits unpublished. Existing public versions stay visible until you publish changes.`;render();handleEntry();if(new URLSearchParams(location.search).has('priests')){$('[data-org]').value='young-men|Priests Quorum';render()}
  }catch(e){status.textContent=e.message;}
 }
 function orgName(slug){return orgs.find(o=>o.slug===slug)?.name||slug||'Ward-wide';}
 const compactView=()=>!calendarView&&$('[data-layout]').value==='compact';
 function group(){if(compactView())return 'month';const sort=$('[data-sort]').value;return sort==='month'?'month':sort==='organization'?'organization':'none';}
 function visible(){return reportRows(rows.filter(r=>r.dirty||!pairsById.get(r.id)?.some(p=>p.linked&&p.church===r.id)),{view:$('[data-view]').value,organization:$('[data-org]').value,search:$('[data-search]').value,from:$('[data-from]').value,to:$('[data-to]').value,sort:compactView()?'month':$('[data-sort]').value,group:group(),status:rowStatus,orgName});}

 const slots=new Map();
 const sheetMode=()=>compactView();
 const youthMode=()=>compactView()&&['young-men','young-women'].includes($('[data-org]').value.split('|')[0])&&allowedOrg({slug:$('[data-org]').value.split('|')[0]});
 const draftList=()=>sheetRows.filter(r=>r.dirty&&canEdit(r));
 let sheetRows=[],anchor=null;
 const signatureOf=r=>JSON.stringify([r.cohosts,r.title,r.start,r.end,r.location||'',r.auxiliary_slug,r.audience_name||'',r.description||'',r.action_url||'',r.action_label||'',r.signup_id||'',!!r.is_all_day,[...(r.invited_audiences||[])].sort()]);
 const originals=new WeakMap();
 function remember(r){
  r.savedValues=signatureOf(r);
  originals.set(r,{...r,invited_audiences:[...(r.invited_audiences||[])]});
  return r;
 }
 function undo(r,refresh=true){
  const saved=originals.get(r);
  if(!saved||saved.placeholder)rows=rows.filter(x=>x!==r);
  else Object.assign(r,saved,{cohosts:saved.cohosts,dirty:false,message:'',request:null,error:false,pendingFlyer:null,uploadedFlyer:null});
  if(!refresh)return;render();status.textContent='Row changes undone.';
 }
 function markChanged(r){
  assign(r);
  r.dirty=!!r.pendingFlyer||r.savedValues!==signatureOf(r);
  r.message=r.dirty?'Unsaved changes':'';
  if(!r.dirty&&r.placeholder&&!r.id&&rows.includes(r)){
   rows=rows.filter(x=>x!==r);slots.set(r.key,r);
  }
 }
 const chosen=()=>sheetRows.filter(r=>r.selected&&canEdit(r));
 const ready=r=>canEdit(r)&&!!r.start&&!slots.has(r.key);
 const eligible=r=>publishable()&&ready(r)&&!!r.title?.trim()&&r.title.trim().toLowerCase()!=='untitled activity'&&!r.ward_archived_at&&!['archived','cancelled','canceled'].includes(r.status)&&r.source_name!=='church-calendar';
 const pendingSelection=()=> (chosen().length?chosen():draftList()).filter(eligible);
 const dock=document.createElement('div');
 dock.className='gridDock';dock.hidden=true;
 dock.innerHTML='<strong aria-live="polite"></strong><button type="button" data-revert title="Undo unsaved edits" aria-label="Undo unsaved edits">↶</button>';
 $('.activity-table-wrap').after(dock);
 for(const k of ['edit-selected','save','publish','clear-rows'])dock.append($('[data-'+k+']'));
 const clear=$('[data-clear-rows]');
 clear.textContent='×';clear.title='Clear selection';clear.setAttribute('aria-label',clear.title);
 $('[data-revert]').onclick=()=>{
  const list=draftList();
  if(!list.length||busy)return;
  if(list.length>1&&!confirm('Undo all '+list.length+' unsaved rows in this view?'))return;
  for(const r of list)undo(r,false);
  render();status.textContent='Unsaved edits undone.';
 };
 function publishRows(list){
  if(busy||!list.length||!list.every(eligible))return;
  const summary=list.map(r=>r.start.slice(0,10)+' · '+r.title+(r.status==='published'&&!r.dirty?' (already published)':'')).join('\n');
  if(confirm('Save and publish on the public ward calendar?\n\n'+summary))saveRows(list,'publish');
 }
 function controls(){
  if(!sheetMode())return;
  const changes=draftList(),targets=pendingSelection(),selected=chosen();
  const save=$('[data-save]'),publish=$('[data-publish]'),edit=$('[data-edit-selected]');
  const n=changes.length,m=selected.length,skip=(m||n)-targets.length;
  dock.hidden=!n&&!m;
  dock.querySelector('strong').textContent=[m&&m+' selected',n&&n+' unsaved',skip&&publishable()&&skip+' cannot publish'].filter(Boolean).join(' · ');
  save.hidden=!n;save.disabled=busy||!n;save.textContent=n>1?'Save all drafts':'Save draft';
  const revert=$('[data-revert]');revert.hidden=!n;revert.disabled=busy;
  revert.title=n>1?'Undo all unsaved edits in this view':'Undo unsaved edit';
  revert.setAttribute('aria-label',revert.title);
  edit.hidden=!m;edit.disabled=busy;edit.textContent='Edit selected';
  clear.hidden=!m;clear.disabled=busy;
  publish.hidden=!publishable()||!targets.length;
  publish.disabled=busy||!targets.length;
  publish.textContent=(targets.some(r=>r.dirty)?'Save & publish':targets.every(r=>r.status==='published')?'Republish':'Publish')+(m?' selected':'')+(targets.length>1?' ('+targets.length+')':'');
  publish.title=m?'Publish only highlighted activities':'Publish edited activities in this view';
 }
 function reflect(r,tr){
  markChanged(r);
  const room=tr.querySelector('[data-inline=location]');if(room&&room.value!==r.location)room.value=r.location;
  tr.classList.toggle('activity-dirty',r.dirty);
  tr.querySelector('.activity-row-status').textContent=r.dirty?'Unsaved':r.status==='published'?'Published':'Unpublished';
  controls();
  status.textContent=draftList().length?'Save changes keeps drafts unpublished.':'No unsaved draft changes.';
 }
 function paintSelection(){
  quick.hidden=true;
  for(const box of tbody.querySelectorAll('[data-pick]')){
   const r=sheetRows[Number(box.dataset.pick)];
   box.setAttribute('aria-pressed',String(!!r.selected));
   box.closest('tr').classList.toggle('picked-row',!!r.selected);
  }
  controls();
 }
 function clearPicks(){for(const r of [...rows,...sheetRows])r.selected=false;anchor=null;}
 $('[data-clear-rows]').onclick=()=>{clearPicks();paintSelection();};
 tbody.addEventListener('click',e=>{
  const box=e.target.closest('[data-pick]');
  if(!box||busy)return;
  const i=Number(box.dataset.pick),r=sheetRows[i];
  if(!canEdit(r))return;
  if(e.shiftKey&&anchor!==null){
   if(!e.ctrlKey&&!e.metaKey)for(const item of sheetRows)item.selected=false;
   for(const item of sheetRows.slice(Math.min(i,anchor),Math.max(i,anchor)+1))if(canEdit(item))item.selected=true;
  }else{r.selected=!r.selected;anchor=i;}
  paintSelection();
 });
 panel.addEventListener('keydown',e=>{
  if(!sheetMode()||busy||panel.querySelector('dialog[open]'))return;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
   e.preventDefault();$('[data-save]').click();
  }
  if(e.key==='Escape'){clearPicks();paintSelection();}
 });
 function marker(r){
  const pairs=pairsById.get(r.id)||[], linked=pairs.some(p=>p.linked),review=pairs.length>0;
  const source=r.source_name==='church-calendar'?'Church calendar':r.source_name;
  const dot=source?`<span class="origin-church" role="img" aria-label="${esc(source)}" title="${esc(source)}">●</span>`:'';
  const label=linked?'Linked entries':'Review possible match';
  return dot+(review?`<button type="button" class="origin-btn" data-origin="${esc(r.id)}" aria-label="${label}" title="${label}">${linked?'↔':'⚠'}</button>`:'');
 }
 function clockLabel(value){
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))return '—';
  const hour=Number(value.slice(0,2));
  return (hour%12||12)+value.slice(2)+(hour<12?' AM':' PM');
 }
 const groupMenu=document.createElement('dialog');
 groupMenu.className='sheet-groups';
 groupMenu.setAttribute('aria-labelledby','sheet-group-heading');
 panel.append(groupMenu);
 function groupCell(r,kind,name){
  if(!canEdit(r))return esc(name||'—');
  return `<button type="button" class="sheet-group-toggle" data-group-picker="${kind}" aria-haspopup="dialog" aria-label="${esc(kind+' for '+(r.title||r.start.slice(0,10))+': '+(name||'None'))}" title="${esc(name||'Choose groups')}" ${busy?'disabled':''}><span>${esc(name||'—')}</span><span aria-hidden="true">▾</span></button>`;
 }
 tbody.addEventListener('click',event=>{
  const trigger=event.target.closest('[data-group-picker]');
  if(!trigger||busy)return;
  const tr=trigger.closest('tr'),key=tr.dataset.key;
  const r=slots.get(key)||rows.find(x=>x.key===key);
  if(!r||!canEdit(r))return;
  const host=trigger.dataset.groupPicker==='Host';
  const original=r.auxiliary_slug+'|'+(r.audience_name||'');
  const invited=r.invited_audiences||[];
  const signup=r.signup_id||/\/signup(?:\.html)?\?slug=/.test(r.action_url||'');
  const options=host?orgs.filter(o=>allowedOrg(o)&&(!signup||o.slug===r.auxiliary_slug)).flatMap(o=>
    [...new Set(['',...(HOST_GROUPS[o.slug]||[]),...(o.slug===r.auxiliary_slug&&r.audience_name?[r.audience_name]:[])])].map(g=>[o.slug+'|'+g,o.name+(g?' / '+g:'')])):AUDIENCES;
  groupMenu.innerHTML=`<strong id="sheet-group-heading">${host?'Host · choose one':'Invited · choose any'}</strong>
   ${host&&signup?'<small>To switch organizations, change the linked signup in Details first.</small>':''}
   <div class="group-options">${options.map(([value,name])=>`<label><input type="${host?'radio':'checkbox'}" name="group" value="${esc(value)}" ${(host?original===value:invited.includes(value))?'checked':''}><span>${esc(name)}</span></label>`).join('')}</div>
   <div class="group-actions">${host?'':'<button type="button" class="button secondary" data-clear-invited>Clear all</button>'}<button type="button" class="button secondary" data-dismiss>Cancel</button><button type="button" class="button" data-use>Apply</button></div>`;
  if(!host)groupMenu.querySelector('[data-clear-invited]').onclick=()=>groupMenu.querySelectorAll('input').forEach(i=>i.checked=false);
  groupMenu.querySelector('[data-dismiss]').onclick=()=>groupMenu.close();
  groupMenu.querySelector('[data-use]').onclick=async()=>{
   if(busy||!canEdit(r)||(!rows.includes(r)&&!slots.has(key)))return groupMenu.close();
   const selected=[...groupMenu.querySelectorAll('input:checked')].map(el=>el.value);
   if(host){
    if(!selected.length||selected[0]===original)return groupMenu.close();
    [r.auxiliary_slug,r.audience_name]=selected[0].split('|');
   }else{
    if(selected.length===invited.length&&selected.every(v=>invited.includes(v)))return groupMenu.close();
    r.invited_audiences=selected;
   }
   if(slots.delete(key))rows.push(r);
   r.dirty=true;r.error=false;r.message='Unsaved changes';r.request=null;
   groupMenu.close();
   markChanged(r);
   const org=$('[data-org]');
   if(host&&!participates(r,...org.value.split('|'))){org.value=r.auxiliary_slug;render();}
   else {
    trigger.querySelector('span').textContent=host?selected[0].split('|')[1]||orgName(r.auxiliary_slug):invitedNames(r)||'—';
    trigger.title=trigger.querySelector('span').textContent;
    trigger.setAttribute('aria-label',trigger.dataset.groupPicker+' for '+(r.title||r.start.slice(0,10))+': '+trigger.title);
    tr.classList.add('activity-dirty');
    tr.querySelector('.activity-row-status').textContent='Unsaved';
   }
   reflect(r,tr);
  };
  const rect=trigger.getBoundingClientRect();
  groupMenu.showModal();
  groupMenu.style.left=Math.max(8,Math.min(rect.left,innerWidth-groupMenu.offsetWidth-8))+'px';
  groupMenu.style.top=Math.max(8,Math.min(rect.bottom+3,innerHeight-groupMenu.offsetHeight-8))+'px';
 });
 groupMenu.addEventListener('click',e=>{
  const box=groupMenu.getBoundingClientRect();
  if(e.target===groupMenu&&(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom))groupMenu.close();
 });
 function sheetRow(r,index){
  const editable=canEdit(r)&&!busy;
  const date=r.start.slice(0,10);
  const label=date?new Date(date+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric'}):'Set date';
  const cell=(key,value,placeholder,type='text')=>editable?
    `<input data-inline="${key}" type="${type}" aria-label="${esc(placeholder+' '+label)}" placeholder="${esc(placeholder)}" value="${esc(value)}">`:
    esc(value||'—');
  const clock=r.start.slice(11,16);
  const displayTime=editable?`<label class="sheet-clock"><span aria-hidden="true">${clockLabel(clock)}</span>${cell('time',clock,'Time','time')}</label>`:clockLabel(clock);
  const state=r.dirty?'Unsaved':slots.has(r.key)?(r.genericSlot?'Unpublished':'Room held'):rowStatus(r)==='Pending'?'Unpublished':rowStatus(r)==='Closed'?closedReason(r):rowStatus(r);
  const host=(r.auxiliary_slug==='young-men'?'YM':r.auxiliary_slug==='young-women'?'YW':orgName(r.auxiliary_slug))+(r.audience_name?' / '+r.audience_name:'');
  return `<tr data-key="${esc(r.key)}" class="${r.dirty?'activity-dirty':''}">
   <td title="${esc(date)}"><button class="pick-date" type="button" data-pick="${index}" aria-label="Select ${esc(label)} ${esc(r.title)}" ${canEdit(r)&&!busy?'':'disabled'}><span>${esc(label)}</span></button></td>
   <td data-column="Activity"><div class="sheet-title"><span title="${esc(r.title)}">${cell('title',r.title,'Activity')}</span>${marker(r)}</div></td>
   <td>${r.is_all_day?'All day':displayTime}</td>
   <td>${cell('location',r.location,'Room or location')}</td>
   <td>${groupCell(r,'Host',host)}</td><td>${groupCell(r,'Invited',invitedNames(r))}</td>
   <td><span class="activity-row-status">${esc(r.error?r.message:state)}${r.revision?'<small style="display:block">Previous version live</small>':''}</span>${canEdit(r)?'':' · View only'}</td>
   <td class="rowTools"><button type="button" data-more aria-haspopup="dialog" aria-label="Actions for ${esc(r.title||label)}" title="Details and activity actions" ${busy?'disabled':''}>⋮</button></td></tr>`;
 }
 function renderSheet(list){
  const org=$('[data-org]').value;
  let planned;
  try{
   const from=$('[data-from]').value||localDateTime(Date.now()).slice(0,10),to=$('[data-to]').value;
   const blank=(date,values={genericSlot:true})=>{
    const r=Object.assign(makeRow(date),values,{location:'',placeholder:true});
    remember(assign(r));slots.set(r.key,r);return r;
   };
   planned=list;
   if($('[data-view]').value!=='upcoming'){
    planned=list.filter(r=>$('[data-view]').value!=='closed'||rowStatus(r)==='Closed');
   }else if(!org&&!$('[data-search]').value.trim()){
    // Include each host with standing assignments, even when this editor can only view it.
    for(const slug of new Set(plan.rules.map(x=>x.org))){
     if(!orgs.some(o=>o.slug===slug))continue;
     const create=(date,values)=>blank(date,{...values,auxiliary_slug:slug});
     planned=schedule(planned,slug,from,to,create);
     if(['young-men','young-women'].includes(slug)){
      const added=planRows(planned,slug,from,to,from,'',day=>create(day,{genericSlot:true})).filter(r=>!planned.includes(r));
      planned=[...planned,...added].sort((a,b)=>a.start.localeCompare(b.start));
     }
    }
   }else if(org&&!$('[data-search]').value.trim()){
    if(['young-men','young-women'].includes(org.split('|')[0]))planned=planRows(list,org,from,to,from,'',day=>blank(day,{genericSlot:true,auxiliary_slug:org.split('|')[0],audience_name:org.split('|')[1]||''}));
    planned=schedule(planned,org,from,to,(day,v)=>blank(day,{...v,auxiliary_slug:org.split('|')[0]}));
   }
  }catch(e){status.textContent=e.message;planned=list;}
  const head=$('.activity-table thead tr');
  head.dataset.layout='sheet';
  [...head.children].slice(1).forEach(c=>c.remove());
  head.insertAdjacentHTML('beforeend',['Date','Activity','Time (ET)','Location','Host','Invited','Status','Edit'].map(x=>'<th scope="col">'+x+'</th>').join(''));
  let month='';
  sheetRows=planned;anchor=null;
  tbody.innerHTML=planned.map((r,index)=>{
   const m=r.start.slice(0,7);
   const title=m&&m!==month?'<tr class="activity-group-heading"><th colspan="8">'+esc(groupLabel(r,'month',orgName))+'</th></tr>':'';
   month=m;return title+sheetRow(r,index);
  }).join('')||'<tr><td colspan="8">No matching activities in this range.</td></tr>';
  paintSelection();
 }
 tbody.addEventListener('keydown',e=>{
  if(!sheetMode()||e.key!=='Enter'||!e.target.dataset.inline||e.isComposing)return;
  e.preventDefault();
  const cells=[...tbody.querySelectorAll('[data-inline="'+e.target.dataset.inline+'"]')];
  const next=cells[cells.indexOf(e.target)+(e.shiftKey?-1:1)];
  if(next)next.focus();else e.target.blur();
 });
 tbody.addEventListener('input',e=>{
  if(!sheetMode()||busy||!e.target.dataset.inline)return;
  const tr=e.target.closest('tr'),key=tr.dataset.key;
  const r=slots.get(key)||rows.find(x=>x.key===key);
  if(!r||!canEdit(r))return;
  const field=e.target.dataset.inline;
  if(field==='time'){
   if(!e.target.value)return;
   e.target.closest('.sheet-clock').querySelector('span').textContent=clockLabel(e.target.value);
  }
  if(slots.delete(key))rows.push(r);
  if(field==='location'){r.manualRoom=true;delete r.autoRoom}
  if(field==='time'){const next=r.start.slice(0,11)+e.target.value;
 if(r.end&&r.end>r.start)r.end=new Date(Date.parse(r.end+'Z')+Date.parse(next+'Z')-Date.parse(r.start+'Z')).toISOString().slice(0,16);
 r.start=next}else r[field]=e.target.value;
  r.dirty=true;r.error=false;r.message='Unsaved changes';
  tr.classList.add('activity-dirty');
  tr.querySelector('.activity-row-status').textContent='Unsaved';
  reflect(r,tr);
  if(field==="location")offerRoom(r);
 });
 function render(){
  dock.hidden=calendarView;dock.querySelector('strong').hidden=!compactView();$('[data-revert]').hidden=true;
  quick.hidden=true; $('[data-pattern]').hidden=!compactView();$('[data-pattern]').disabled=busy;slots.clear();
  $('[data-clear-rows]').hidden=true;
  $('[data-edit-selected]').disabled=busy;$('[data-edit-selected]').textContent='Edit selected';
  $('[data-publish]').disabled=busy;$('[data-publish]').textContent='Publish selected';
  const sheet=compactView();
  panel.classList.toggle('youth-sheet',sheet);
  $('[data-save]').textContent=sheet?'Save drafts':'Save all changes';
  $('[data-save]').disabled=busy;
  $('[data-access-note]').textContent=member?.role==='editor'?'Editor · '+orgName(member.auxiliary_slug)+' · Other hosts are view only.':member?.role==='admin'?'Site administrator · All organizations':member?.role==='publisher'?'Publisher · All organizations':'View only';
  $('.activity-report-help').textContent=sheet?'Select dates to edit or publish together. Shift-click for a range. Use ⋮ for details and individual actions. Ctrl/⌘+S saves drafts.':'Open an activity to change details. Times are Eastern. Website edits do not change Church Calendar reservations.';
  const list=visible(),compact=compactView(),columns=compact?8:5;

  let lastGroup=null;
  const headers=['Activity','Information','Links','Status & actions'];
  const header=$('.activity-table thead tr');
  if(header.dataset.layout!==String(compact)){
   [...header.children].slice(1).forEach(cell=>cell.remove());
   header.insertAdjacentHTML('beforeend',headers.map(label=>`<th scope="col">${label}</th>`).join(''));
   header.dataset.layout=String(compact);
  }
  $('.activity-table').classList.toggle('activity-compact',compact);
  header.firstElementChild.hidden=compact;
  $('[data-all]').checked=list.some(canEdit)&&list.filter(canEdit).every(row=>row.selected);
  $('[data-all]').hidden=compact;
  $('[data-sort]').closest('label').hidden=compact;
  $('[data-view]').closest('label').hidden=false;
  for(const key of ['archive-checked'])$('[data-'+key+']').hidden=!compact;
  $('[data-layout]').closest('label').hidden=calendarView;
  $('.manager-heading h2').textContent=calendarView?'Leadership Calendar':'Activity Report';
  for(const key of ['add','new','edit-selected','save'])$('[data-'+key+']').hidden=calendarView;

  $('[data-publish]').hidden=calendarView||!publishable();
  $('.leader-calendar').hidden=!calendarView;$('.activity-table-wrap').hidden=calendarView;
  showWarnings(list);
  if(sheet){
   if(youthMode())$('.manager-heading h2').textContent='Youth activity planner';
   if($('[data-view]').value==='closed')$('.manager-heading h2').textContent='Past & archived activities';
   $('[data-pattern]').hidden=$('[data-view]').value!=='upcoming';
   $('[data-archive-checked]').hidden=true;
   renderSheet(list);applyColumns();return;
  }
  if(calendarView)renderCalendar();
  tbody.innerHTML=list.map(r=>{
   const editable=canEdit(r),state=rowStatus(r),disabled=busy?'disabled':'';
   const label=groupLabel(r,group(),orgName),heading=label&&label!==lastGroup?`<tr class="activity-group-heading"><th colspan="${columns}">${esc(label)}</th></tr>`:'';
   lastGroup=label;
   let link='';
   try{if(r.action_url)link=`<a href="${esc(safeLink(r.action_url))}" target="_blank" rel="noopener noreferrer">${esc(r.action_label||'View link')}</a>`;}catch{}
   try{if(r.flyer_url&&r.flyer_url!==r.action_url)link+=(link?'<br>':'')+`<a href="${esc(safeLink(r.flyer_url))}" target="_blank" rel="noopener noreferrer">View flyer</a>`;}catch{}
   return heading+`<tr data-key="${esc(r.key)}" class="${r.dirty?'activity-dirty':''}">
    <td ${compact?'hidden':''}><input type="checkbox" data-selected ${r.selected?'checked':''} ${editable&&!busy?'':'disabled'} aria-label="Select ${esc(r.title||'new activity')}"></td>
    <td data-column="Activity"><strong>${esc(r.title||'New activity')}</strong>${marker(r)}<span>${esc(r.location||'Location not set')}</span><span>${esc(activityDate(r))}</span><span>Hosted by: ${esc(orgName(r.auxiliary_slug))}${r.audience_name?' / '+esc(r.audience_name):''}</span>${invitedNames(r)?'<span>Invited: '+esc(invitedNames(r))+'</span>':''}</td>
    <td data-column="Information" class="activity-description">${esc(r.description||'')}</td>
    <td data-column="Links"> ${link||'—'}</td>
    <td data-column="Status & actions"><span class="activity-tag ${state.toLowerCase()}">${state==='Closed'?esc(closedReason(r)):esc(state)}</span><span class="activity-row-status ${r.error?'error':''}">${esc(r.message)}</span>
    <div class="activity-actions"><button type="button" class="button secondary" data-details ${disabled}>${editable?'Edit':'Details'}</button>
    ${editable&&r.dirty?`<button type="button" class="button" data-action="save" ${disabled}>Save</button><button type="button" data-undo class="button secondary activity-grid-details" ${r.dirty?'':'hidden'}>Undo</button>`:''}
    ${editable&&publishable()&&state!=='Closed'?`<button type="button" class="button secondary" data-action="${r.status==='published'?'unpublish':'publish'}" ${disabled}>${r.status==='published'?'Unpublish':'Publish'}</button>`:''}
    ${editable?`<button type="button" class="button secondary" data-action="archive" ${disabled}>${r.id?'Archive':'Remove draft'}</button>`:''}</div></td></tr>`;
  }).join('');
  if(!list.length)tbody.innerHTML=`<tr><td colspan="${columns}">No activities match. Choose another filter or add an activity.</td></tr>`;
 }
 tbody.addEventListener('change',event=>{
  const r=rows.find(r=>r.key===event.target.closest('[data-key]')?.dataset.key);
  if(!r)return;
  const action=event.target.dataset.checkedAction;
  if(action){
   r.compactAction=event.target.checked?action:null;
   for(const box of event.target.closest('tr').querySelectorAll('[data-checked-action]'))
    box.checked=box.dataset.checkedAction===r.compactAction;
   return;
  }
  if(event.target.matches('[data-selected]'))r.selected=event.target.checked;
  const name=event.target.dataset.inline;
  if(!name||busy||!canEdit(r))return;
  if(sheetMode()){if(name==='time'&&!event.target.value)event.target.value=r.start.slice(11,16);return;}
  const value=event.target.value;
  if(name==='date'||name==='time'){
   if(!value){event.target.value=name==='date'?r.start.slice(0,10):r.start.slice(11,16);return;}
   if(name==='date'){
    const oldDate=r.start.slice(0,10);
    if(r.end){
     const days=Date.parse(value)-Date.parse(oldDate);
     const endDate=new Date(Date.parse(r.end.slice(0,10))+days).toISOString().slice(0,10);
     r.end=endDate+r.end.slice(10);
    }
    r.start=value+r.start.slice(10);
   }else r.start=r.start.slice(0,11)+value;
  }else r[name]=value;
  r.dirty=true;r.error=false;r.message='Unsaved changes';
  const row=event.target.closest('tr');
  row.classList.add('activity-dirty');
  row.querySelector('.activity-row-status').textContent='Unsaved';
  const save=row.querySelector('[data-action="save"]');
  save.disabled=false;
  save.textContent='Save';
  status.textContent='Use Save on the edited row to save changes.';
 });
 tbody.addEventListener('click',event=>{
  const key=event.target.closest('[data-key]')?.dataset.key;
  const r=slots.get(key)||rows.find(r=>r.key===key);if(!r)return;
  const more=event.target.closest('[data-more]');
  if(more&&!busy){
   const menu=pick(more,r.title||'Activity');
   menu.add('Details',()=>{editQueue=[];openDetails(r)});
   if(canEdit(r)&&r.dirty&&ready(r))menu.add('Save draft',()=>saveRows([r],'save'));
   if(eligible(r))menu.add(r.dirty?'Save & publish':r.status==='published'?'Republish':'Publish',()=>publishRows([r]));
   if(canEdit(r)&&r.dirty)menu.add('Undo changes',()=>undo(r));
   menu.show();return;
  }
  if(event.target.closest('[data-undo]')&&!busy&&canEdit(r))return undo(r);
  if(event.target.closest('[data-details]')){editQueue=[];openDetails(r);}
  const action=event.target.dataset.action;if(action){if(action==='unpublish'&&!confirm('Unpublish this activity?'))return;if(action==='archive'&&!r.id){rows=rows.filter(x=>x!==r);render();}else saveRows([r],action);}
 });
 $('[data-detail-back]').onclick=()=>{editQueue=[];dialog.close('cancel')};
 dialog.addEventListener('cancel',()=>{editQueue=[];});
 dialog.querySelector('[value=cancel]').addEventListener('click',()=>{editQueue=[];});
 function applyDetails(){const r=detailRow();if(!r||!canEdit(r))return;try{
  const flyer=$('[data-event-flyer]').files[0];
  if(flyer&&(!['image/jpeg','image/png','image/webp','application/pdf'].includes(flyer.type)||flyer.size>10485760))
   throw Error('Choose a JPG, PNG, WebP, or PDF up to 10 MB.');
const signup=signups.find(x=>x.id===$('[data-detail-signup]').value&&x.auxiliary_slug===$('[data-detail-org]').value);const url=safeLink(signup?new URL('/signup.html?slug='+encodeURIComponent(signup.slug),location.origin).href:$('[data-url]').value.trim());if(url!==r.action_url)r.signup_id=null;r.audience_name=$('[data-detail-host]').value;r.invited_audiences=[...$('[data-invited]').querySelectorAll('input:checked')].map(x=>x.value);r.title=$('[data-detail-name]').value;r.location=$('[data-detail-location]').value;r.autoRoom=detailDefault;if(r.auxiliary_slug!==$('[data-detail-org]').value)r.signup_id=null;r.auxiliary_slug=$('[data-detail-org]').value;r.start=$('[data-detail-start]').value;r.end=$('[data-detail-end]').value;r.is_all_day=$('[data-detail-all-day]').checked;r.description=$('[data-description]').value;if(flyer){r.pendingFlyer=flyer;r.uploadedFlyer=null;}r.action_url=url;r.action_label=signup?'Sign up':$('[data-label]').value.trim();r.signup_id=signup?.id||null;if($('[data-cohost] div').dataset.changed)r.cohosts=[...dialog.querySelectorAll('[data-cohost] input:checked')].map(c=>JSON.parse(c.value));if(slots.delete(r.key))rows.push(r);markChanged(r);r.request=null;dialog.close();if(batch.has(r.key))refreshBulkRow(batch.get(r.key));else render();return r;}catch(e){$('[data-dialog-status]').textContent=e.message;}}
 $('[data-detail-apply]').onclick=()=>{const r=applyDetails();if(r&&editQueue.length)openDetails(editQueue.shift());};$('[data-detail-save]').onclick=async()=>{const r=applyDetails();if(r){await saveRows([r],'save');if(editQueue.length)openDetails(editQueue.shift());}};$('[data-detail-publish]').onclick=async()=>{const r=applyDetails();if(r)await saveRows([r],'publish');};
 $('[data-detail-unpublish]').onclick=async()=>{const r=detailRow();if(!r||!publishable())return;if(!confirm('Unpublish this activity? It will leave the public calendar and return to Pending.'))return;dialog.close();await saveRows([r],'unpublish');};
 $('[data-detail-archive]').onclick=async()=>{const r=detailRow();if(!r||!canEdit(r))return;if(!r.id){rows=rows.filter(x=>x!==r);dialog.close();render();return;}dialog.close();await saveRows([r],'archive');};

 function showDuplicates(){const r=detailRow();if(!r)return;const draft={...r,title:$('[data-detail-name]').value,start:$('[data-detail-start]').value};const matches=possibleDuplicates(draft,rows),box=$('[data-duplicate-warning]');box.hidden=!matches.length;box.replaceChildren();if(matches.length){const strong=document.createElement('strong');strong.textContent='Possible duplicate activity';box.append(strong);const p=document.createElement('p');p.textContent=matches.map(x=>x.title+' · '+x.start.replace('T',' ')).join('; ')+'. Review the existing event before adding another. You can still save if these are separate activities.';box.append(p);}}
 for(const selector of ['[data-detail-name]','[data-detail-start]'])$(selector).addEventListener('input',showDuplicates);
 function fillHosts(r){const select=$('[data-detail-host]'),options=HOST_GROUPS[r.auxiliary_slug]||[],value=r.audience_name||'';select.innerHTML='<option value="">Whole organization</option>'+[...new Set([...options,...(value?[value]:[])])].map(v=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(v)}</option>`).join('');select.disabled=!canEdit(r);}
 function updateRoomSuggestion(){
  const row=detailRow();
  const button=$('[data-use-room]');
  const suggestion=roomSuggestion(roomDefaults,$('[data-detail-org]').value,$('[data-detail-host]').value);
  button.hidden=!!row?.id||!row||!canEdit(row)||!suggestion||$('[data-detail-location]').value===suggestion;
  button.textContent=suggestion?'Use suggested room: '+suggestion:'';
  button.onclick=()=>{
   $('[data-detail-location]').value=suggestion;
   $('[data-detail-location]').focus();
   updateRoomSuggestion();
  };
 }
 $('[data-detail-org]').addEventListener('change',()=>{
  const org = $('[data-detail-org]').value;
  const row = detailRow();
  fillHosts({auxiliary_slug:org,audience_name:'',status:'submitted'});
  $('[data-detail-signup]').innerHTML = signupOptions({auxiliary_slug:org});
  if (row?.signup_id) { $('[data-url]').value=''; $('[data-label]').value=''; }
  updateRoomSuggestion();
 });
 $('[data-detail-host]').addEventListener('change',updateRoomSuggestion);
 $('[data-detail-location]').addEventListener('input',updateRoomSuggestion);
 let detailDefault;
 for(const key of ['org','host','start','end','all-day'])$('[data-detail-'+key+']').addEventListener('change',()=>{
  const field=k=>$('[data-detail-'+k+']'),row=detailRow();
  if(!row)return;
  const copy=assign({...row,autoRoom:detailDefault,location:field('location').value,start:field('start').value,end:field('end').value,is_all_day:field('all-day').checked,auxiliary_slug:field('org').value,audience_name:field('host').value});
  field('location').value=copy.location;detailDefault=copy.autoRoom;
 });
 function openDetails(r){dialog.querySelectorAll('details').forEach(x=>x.open=false);dialog.scrollTop=0;detailDefault=r.autoRoom;detailKey=r.key;
  $('[data-event-flyer]').value='';
  $('[data-event-flyer]').disabled=!canEdit(r);
  const flyerLink=$('[data-current-flyer]');
  flyerLink.hidden=true;
  flyerLink.removeAttribute('href');
  try{if(r.flyer_url){flyerLink.href=safeLink(r.flyer_url);flyerLink.hidden=false;}}catch{}
const co=$('[data-cohost]');co.hidden=!canEdit(r);if(!co.hidden)desk.cohost(co.querySelector('div'),r);
fillHosts(r);$('[data-invited]').innerHTML=AUDIENCES.map(([value,label])=>`<label><input type="checkbox" value="${esc(value)}" ${(r.invited_audiences||[]).includes(value)?'checked':''} ${canEdit(r)?'':'disabled'}>${esc(label)}</label>`).join('');$('[data-detail-unpublish]').hidden=!publishable()||r.status!=='published';$('[data-detail-name]').value=r.title;$('[data-detail-location]').value=r.location;$('[data-detail-org]').innerHTML=orgs.filter(o=>allowedOrg(o)||o.slug===r.auxiliary_slug).map(o=>`<option value="${esc(o.slug)}" ${o.slug===r.auxiliary_slug?'selected':''}>${esc(o.name)}</option>`).join('');$('[data-detail-org]').disabled=!canEdit(r);$('[data-detail-save]').hidden=!canEdit(r);$('[data-detail-publish]').hidden=!canEdit(r)||!publishable();$('[data-detail-title]').textContent=(r.title||'New activity')+(r.source_name?' · '+r.source_name+' (imported)':'')+(rowStatus(r)==='Closed'?' · '+closedReason(r):'');$('[data-description]').value=r.description;$('[data-detail-start]').value=r.start;$('[data-detail-end]').value=r.end;$('[data-detail-all-day]').checked=!!r.is_all_day;$('[data-detail-archive]').hidden=!canEdit(r);$('[data-detail-archive]').textContent=r.id?'Archive':'Remove row';$('[data-detail-signup]').innerHTML='<option value="">Custom link / none</option>'+signups.filter(x=>x.auxiliary_slug===r.auxiliary_slug).map(x=>`<option value="${esc(x.id)}" ${r.signup_id===x.id||r.action_url.endsWith('/signup.html?slug='+x.slug)?'selected':''}>${esc(x.title)}</option>`).join('');$('[data-detail-signup]').disabled=!canEdit(r);$('[data-url]').value=r.action_url;$('[data-label]').value=r.action_label;for(const input of dialog.querySelectorAll('textarea,input'))input.disabled=!canEdit(r);$('[data-detail-apply]').hidden=!canEdit(r);$('[data-dialog-status]').textContent='';showDuplicates();updateRoomSuggestion();dialog.showModal();}
 function makeRow(date=''){const [filterOrg,subgroup]=$('[data-org]').value.split('|');const org=member.role==='editor'?member.auxiliary_slug:filterOrg||member.auxiliary_slug||orgs.filter(allowedOrg)[0]?.slug;const r={key:crypto.randomUUID(),title:'',start:date?date+'T19:00':'',end:'',auxiliary_slug:org,audience_name:filterOrg===org?subgroup||'':'',is_all_day:false,description:'',action_url:'',action_label:'',location:'',status:'submitted',dirty:false,message:''};return assign(r);}
 function addRow(date){const row=makeRow(date);rows.unshift(row);return row;}
 function renderCalendar(){
  $('[data-month-title]').textContent=month.toLocaleDateString('en-US',{month:'long',year:'numeric'});
  const start=new Date(month);start.setDate(1-month.getDay());
  const list=visible().filter(r=>r.start);
  $('[data-month-grid]').innerHTML=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=>`<strong class="leader-weekday">${d}</strong>`).join('')+Array.from({length:42},(_,i)=>{const d=new Date(start);d.setDate(d.getDate()+i);const date=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');return `<div data-date="${date}" class="leader-day ${d.getMonth()!==month.getMonth()?'outside':''}"><button class="leader-add-day" data-new-date="${date}" aria-label="Add activity on ${date}" ${busy?'disabled':''}>${d.getDate()} <span>+</span></button>${list.filter(r=>r.start.slice(0,10)===date).map(r=>`<button class="leader-calendar-event" data-calendar-key="${esc(r.key)}" ${busy?'disabled':''}>${esc(r.title||'New activity')}<small>${r.location&&!desk.resolved(r)&&!sharedOK(r)&&conflicts(r,r.location,rows).length?'⚠ Review conflict · ':''}${rowStatus(r)}${possibleDuplicates(r,rows).some(other=>!calendarPairs.some(p=>(p.linked||p.decision==="separate")&&((p.w===r&&p.c===other)||(p.c===r&&p.w===other))))?' · Possible duplicate':''}</small></button>`).join('')}</div>`}).join('');
 }
 $('[data-month-grid]').onclick=e=>{const date=e.target.closest('[data-new-date]')?.dataset.newDate,key=e.target.closest('[data-calendar-key]')?.dataset.calendarKey;if(busy)return;if(date)openDetails(addRow(date));else if(key){const r=rows.find(r=>r.key===key);if(r){if(r.location&&!desk.resolved(r)&&!sharedOK(r)&&conflicts(r,r.location,rows).length)resolveRoom(r);else openDetails(r)}}};
 $('[data-month-prev]').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render();};$('[data-month-next]').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render();};
 function handleEntry(){if(handledRequest)return;handledRequest=true;const q=new URLSearchParams(location.search),id=q.get('event'),date=q.get('new-date');if(id){const r=rows.find(r=>r.id===id);if(r)openDetails(r);else status.textContent='This event is unavailable or you do not have access.';}else if(date&&/^\d{4}-\d{2}-\d{2}$/.test(date))openDetails(addRow(date));const back=q.get('return');if(['home','calendar'].includes(back)){const a=document.createElement('a');a.className='button secondary';a.href=back==='home'?'/#events':'/calendar.html';a.textContent='Return to '+(back==='home'?'ward events':'calendar');$('.manager-heading').append(a);}}

 async function uploadEventFlyer(row){
  if(row.uploadedFlyer?.organization===row.auxiliary_slug)return row.uploadedFlyer.url;
  const {data}=await client.auth.getSession();
  if(!data?.session)throw Error('Please sign in again to attach the flyer.');
  const name=row.pendingFlyer.name.toLowerCase().replace(/[^a-z0-9._-]+/g,'-');
  const path=`${row.auxiliary_slug}/${data.session.user.id}/${crypto.randomUUID()}-${name}`;
  throw Error('Uploads are disabled in the preview.');
  const {error}=await bucket.upload(path,row.pendingFlyer,{cacheControl:'3600'});
  if(error)throw error;
  const url=bucket.getPublicUrl(path).data.publicUrl;
  row.uploadedFlyer={organization:row.auxiliary_slug,url};
  return url;
 }
 async function saveRows(list,action){
  if(busy)return;list=list.filter(canEdit);if(!list.length){status.textContent='No editable activities selected.';return;}
  if(action==='archive'&&!confirm(`Archive ${list.length} activity? It will be removed from public listings and retained under Archived / past.`))return;
  if(!['archive','unpublish'].includes(action)){const warnings=list.flatMap(r=>possibleDuplicates(r,rows).some(other=>!calendarPairs.some(p=>(p.linked||p.decision==="separate")&&((p.w===r&&p.c===other)||(p.c===r&&p.w===other))))?[r.title]:[]);if(warnings.length&&!confirm('Possible duplicate activities found: '+warnings.join(', ')+'. Review existing events before creating another. Save anyway?'))return;}
  const shared=new Set();
  if(['save','publish'].includes(action))for(const r of list){
   if(unavailable(r.location)){alert('A selected room is disabled. Choose another room.');return}
   const hits=conflicts(r,r.location,rows);
   if(r.ticket&&r.title.trim()&&r.approvedBody&&['title','starts_at','ends_at','location','auxiliary_slug','audience_name','is_all_day'].every(k=>payload(r)[k]===r.approvedBody[k]))continue;
   if(!hits.length)continue;
   const message=[r.title,r.location,r.start,...hits.map(h=>member.role==='admin'?h.label:h.church?'Church calendar':'Reserved by '+h.owner)].join('\n');
   if(member.role==='admin'&&!hits.some(h=>h.church)&&confirm(message+'\n\nApprove shared use for this occurrence? Cancel to choose another room.')){shared.add(r);continue}
   if(!hits.some(h=>h.church)&&confirm(message+'\n\nReview a request for this date? Cancel to choose another room.')){requestRoom(r,()=>{},true)(r.location);return}
   if(hits.some(h=>h.church))alert(message+'\nChurch reservation. Please choose another room.');
   browse({value:r.location,targets:[r],rows,required:true,apply:v=>{r.location=v;markChanged(r);render();status.textContent='Room changed. Review and save again.'}});return;
  }
  busy=true;render();let succeeded=0,failed=0;const savedGeneration=generation;
  for(const r of list){
   try{
    if(action==='publish'&&r.title.trim().toLowerCase()==='untitled activity')throw Error('Name the activity before publishing.');
    const body=['archive','unpublish'].includes(action)?{id:r.id,updated_at:r.updated_at}:payload(action==='save'&&!r.title.trim()?{...r,title:'Untitled activity'}:r);
    if(r.cohosts&&['save','publish'].includes(action))body.cohosts=r.cohosts;
    if(shared.has(r))body.room_share='confirmed';else if(r.ticket)body.room_ticket=r.ticket;
    if(r.revision){
     body.revision=r.revision;
     if(r.flyer_url)body.flyer_url=r.flyer_url;
    }
    if(r.pendingFlyer&&['save','publish'].includes(action))body.flyer_url=await uploadEventFlyer(r);
    const signature=JSON.stringify([action,body]);if(!r.request||r.request.signature!==signature)r.request={signature,id:crypto.randomUUID()};
    const result=await api('rpc/ward_activity_write',{method:'POST',body:{p_request_id:r.request.id,p_action:action,p_event:body}});
    if(generation!==savedGeneration)break;
    r.revision=result.revision||null;
    if(body.title)r.title=body.title;
    r.id=result.id;r.updated_at=result.updated_at;r.status=result.status;r.ward_archived_at=result.ward_archived_at;r.starts_at=body.starts_at||r.starts_at;r.ends_at=body.ends_at??r.ends_at;if(body.flyer_url){r.flyer_url=body.flyer_url;r.pendingFlyer=null;r.uploadedFlyer=null;}r.placeholder=false;r.dirty=false;if(action!=='save')r.selected=false;r.compactAction=null;r.message=action==='archive'?'Archived':result.status==='published'?'Published · saved':'Unpublished · saved';r.error=false;r.request=null;remember(r);succeeded++;
   }catch(e){r.message=e.message;r.error=true;failed++;}
  }
  if(succeeded&&generation===savedGeneration){pairData=await readPairs();if(generation===savedGeneration)indexPairs();}
  busy=false;status.textContent=`${succeeded} saved${failed?'; '+failed+' need attention. Their entries have been retained.':'.'}`;render();
 }
 const batch = new Map();
 function detailRow() { return batch.get(detailKey)?.row || slots.get(detailKey) || rows.find(row => row.key === detailKey); }
 function signupOptions(row) {
  return '<option value="">No signup</option>' + signups.filter(s => s.auxiliary_slug === row.auxiliary_slug)
   .map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join('');
 }
 function refreshBulkRow(entry) {
  const {row, box} = entry;

  for (const field of box.querySelectorAll('[name]')) field.value = field.name==='auxiliary_slug'?[row.auxiliary_slug,row.audience_name].filter(Boolean).join('|'):row[field.name] || '';
  box.querySelector('[name=location]').placeholder = roomSuggestion(roomDefaults,row.auxiliary_slug,row.audience_name) || 'Location';
 }
 const labels=['Date','Activity','Time (ET)','Location','Host','Invited','Status','Edit'];
 const pref='ward.grid.v1.'+(matchMedia('(max-width:700px)').matches?'phone':'desktop');
 const defaults=()=>({order:[0,1,2,3,4,5,6,7],hidden:[],short:false});
 let view=defaults();
 try{const v=JSON.parse(localStorage.getItem(pref));if(v?.order?.slice().sort().join('')==='01234567'&&Array.isArray(v.hidden))view=v}catch{}
 const popup=document.createElement('dialog');
 popup.className='gridPicker';document.body.append(popup);
 popup.addEventListener('click',e=>{if(e.target===popup){const b=popup.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)popup.close()}});
 function pick(anchor,title){
  popup.replaceChildren();const top=document.createElement('div');top.className='pickTop';top.textContent=title;
  const close=document.createElement('button');close.textContent='×';close.setAttribute('aria-label','Close');close.onclick=()=>popup.close();top.append(close);popup.append(top);
  popup.setAttribute('aria-label',title);
  return {add(text,fn,style=''){const b=document.createElement(fn?'button':'div');b.textContent=text;b.className=style;if(fn)b.onclick=()=>{popup.close();fn()};popup.append(b)},show(){
   const r=anchor.getBoundingClientRect();popup.style.left=Math.max(5,Math.min(r.left,innerWidth-325))+'px';popup.style.top='0px';popup.showModal();popup.scrollTop=0;popup.style.top=Math.max(6,Math.min(innerHeight-popup.offsetHeight-6,r.bottom+3))+'px'
  }};
 }
 function columnPicker(anchor,id){
  const p=pick(anchor,labels[id]+' column');
  function action(text,fn){p.add(text,()=>{fn();try{localStorage.setItem(pref,JSON.stringify(view))}catch{}applyColumns()})}
  if(id===0)action(view.short?'Show weekday and date':'Show short dates',()=>view.short=!view.short);
  if(id>=2&&id<=6){
   action('Hide '+labels[id],()=>view.hidden.push(id));
   for(const j of [2,3,4,5,6])if(j!==id)action((view.hidden.includes(j)?'Replace with ':'Swap with ')+labels[j],()=>{
    const a=view.order.indexOf(id),b=view.order.indexOf(j);view.order[a]=j;view.order[b]=id;
    if(view.hidden.includes(j))view.hidden=view.hidden.map(x=>x===j?id:x)
   })
  }
  for(const j of view.hidden)action('Show '+labels[j],()=>view.hidden=view.hidden.filter(x=>x!==j));
  if(view.hidden.length)action('Show all columns',()=>view.hidden=[]);
  action('Reset column layout',()=>view=defaults());p.show()
 }
 function applyColumns(){
  const table=$('.activity-table'),widths=[view.short?102:150,230,135,210,168,166,128,54];
  for(const row of table.rows){
   if(row.cells.length===1){row.cells[0].colSpan=8-view.hidden.length;continue}
   const head=row.parentElement===table.tHead,cells=[...row.cells].slice(head?1:0);
   cells.forEach((cell,i)=>{if(!cell.dataset.gridId)cell.dataset.gridId=String(i)});
   for(const id of view.order){
    const c=cells.find(x=>+x.dataset.gridId===id);if(!c)continue;
    row.append(c);c.classList.toggle('sheet-hide',view.hidden.includes(id));
    if(head){
     c.style.width=id===1?'auto':widths[id]+'px';c.textContent=labels[id];
     if(id!==7){
      const btn=document.createElement('button');btn.className='colPick';btn.type='button';btn.setAttribute('aria-label',labels[id]+' column options');btn.textContent=(id===1&&view.hidden.length?'Show '+view.hidden.length+' ':'')+'▾';btn.onclick=()=>columnPicker(btn,id);c.append(btn)
     }
    }else if(id===0){
     const span=c.querySelector('[data-pick] span');if(span){span.dataset.full??=span.textContent;span.textContent=view.short?span.dataset.full.split(', ').at(-1):span.dataset.full}
    }else if(id===3){
     const input=c.querySelector('input');if(input&&!c.querySelector('.roomPick')){
      const btn=document.createElement('button');btn.type='button';btn.className='roomPick';btn.textContent='▾';btn.setAttribute('aria-label','Choose rooms and view map');btn.onclick=()=>roomReason(input,input.value)?resolveRoom(rowFor(input)):chooseRoom(input);c.append(btn);
      input.addEventListener('click',()=>{if(roomReason(input,input.value))chooseRoom(input)});
      input.addEventListener('change',()=>{if(roomReason(input,input.value)&&!popup.open)chooseRoom(input)});
     }
    }
   }
  }
  table.style.setProperty('min-width',widths.reduce((n,v,i)=>n+(view.hidden.includes(i)?0:v),0)+'px','important');flagRooms()
 }
 function rowFor(input){const key=input.closest('tr').dataset.key;return slots.get(key)||rows.find(x=>x.key===key)}
 function roomReason(input,name){
  const r=rowFor(input);if(!r||!name||desk.resolved(r)||sharedOK(r))return '';
  if(member.role==='admin')return checkSchedule(r,name,rows);
  return conflicts(r,name,rows).map(h=>h.church?'Church calendar':'Reserved by '+h.owner).join(' • ')
 }
 function sharedOK(r){const b=r.approvedBody;return !!b&&b.location===r.location&&localDateTime(b.starts_at)===r.start&&localDateTime(b.ends_at)===r.end&&b.auxiliary_slug===r.auxiliary_slug&&b.title===r.title&&(b.audience_name||'')===(r.audience_name||'')}
 function showWarnings(list){
  warnings.replaceChildren();
  for(const r of list.filter(x=>x.location&&x.start&&!desk.resolved(x)&&!sharedOK(x)&&!x.placeholder&&x.source_name!=='church-calendar'&&conflicts(x,x.location,rows).length)){
   const line=document.createElement('div'),b=document.createElement('button');
   line.className='deskAlert';line.textContent=(r.title||'Activity')+' · '+r.start.slice(0,10)+' · '+r.location;
   b.type='button';b.className='button secondary';b.textContent='Review conflict';b.onclick=()=>resolveRoom(r);line.append(b);warnings.append(line)
  }
 }
 async function resolveRoom(r){
  if(!r)return;
  const hits=conflicts(r,r.location,rows);
  if(!hits.length){openDetails(r);return}
  const d=document.createElement('dialog');d.className='wardDesk';d.style.width='min(460px,94vw)';d.setAttribute('aria-label','Review conflict');
  document.body.append(d);d.onclose=()=>d.remove();
  const element=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;d.append(e);return e};
  const action=(text,fn)=>{const b=element('button',text);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){note.textContent=e.message}finally{b.disabled=false}}};
  action('Close',()=>d.close());element('h2',r.title||'Activity');element('p',r.start.replace('T',' ')+' ET · '+r.location);
  element('p',[...new Set(hits.map(h=>h.church?'Protected by the Church calendar':'Reserved by '+h.owner))].join(' · '));
  const note=element('p','');note.setAttribute('role','status');d.showModal();
  const change=v=>{r.location=v;r.manualRoom=true;markChanged(r);render()};
  if(canEdit(r))action('Choose another room',()=>{d.close();browse({value:r.location,targets:[r],rows,required:true,apply:change})});
  if(hits.some(h=>h.church)){note.textContent='Contact the building scheduler or choose a different room.';return}
  const ticket=desk.pending({...r,starts_at:toInstant(r.start)});
  if(ticket){action('Review request',()=>{d.close();return desk.reviewTicket(ticket.id)});return}
  if(canEdit(r))action('Request shared use',()=>{d.close();requestRoom(r,change)(r.location)});
  if(!r.id||r.dirty){note.textContent='Review the proposed booking before saving.';return}
  try{
   const args={id:r.id,updated_at:r.updated_at};
   const grant=await call('inspectSaved',args);
   if(grant?.claims){
    action('Approve shared use for this date',async()=>{await call('sharedSaved',{...args,claims:grant.claims});d.close();await desk.refresh();render()});
    action('Check alternatives',()=>browse({lookup:true,targets:[r],rows}));
   }else note.textContent='Only the assigned room leaders or ward administrators can approve shared use.'
  }catch(e){note.textContent=e.message}
 }
 function flagRooms(){
  for(const input of tbody.querySelectorAll('[data-inline=location]')){
   const why=roomReason(input,input.value);const b=input.closest('td').querySelector('.roomPick');if(!b)continue;
   b.textContent=why?'⚠ ▾':'▾';b.title=why||'Available rooms';b.classList.toggle('occupied',!!why);input.title=why||input.value
  }
 }
 function prepareRoomRequest(request,row,value,apply){
  const d=document.createElement('dialog');
  d.className='activity-detail';d.setAttribute('aria-label','Room exception request');
  d.style.cssText='width:min(94vw,480px);max-height:90dvh;overflow:auto;box-sizing:border-box';
  d.innerHTML=`<form><h3>Room exception request</h3>
   <label>Activity name<input name="activityTitle" maxlength="200" placeholder="Planned activity"></label><label>Approval<select name="kind"><option value="ask">I need help getting approval</option><option value="prior">I already received approval</option></select></label>
   <div hidden><label>Approved by<input name="who" maxlength="90" autocomplete="off"></label><label>When<input name="when" type="date"></label></div>
   <label>Message to the leader<textarea name="note" readonly rows="5" style="width:100%"></textarea></label>
   <p>This saves a private request in the leadership queue. It does not book a room or publish an activity.</p>
   <p role="status"></p><button type="button" class="button secondary">Close</button> <button class="button" type="submit">Review request</button></form>`;
  document.body.append(d);
  const f=d.querySelector('form'),{kind,who,when,note}=f.elements;
  f.elements.activityTitle.value=row.title||'';
  when.max=localDateTime(Date.now()).slice(0,10);
  function update(){
   const prior=kind.value==='prior';
   f.querySelector('div').hidden=!prior;who.required=when.required=prior;who.disabled=when.disabled=!prior;
   note.value=request.replace(row.title||'Planned activity',()=>f.elements.activityTitle.value.trim()||'Planned activity')+'\n'+(prior?'Prior approval reported by requester: '+who.value.trim()+' on '+when.value+'. Please confirm shared use.':'Please review this room request.');
   f.querySelector('[role=status]').textContent='';
  }
  f.oninput=update;update();
  f.onsubmit=async e=>{
   e.preventDefault();
   if(kind.value==='prior'&&!who.value.trim()){who.focus();return}
   const status=f.querySelector('[role=status]');
   const submit=f.querySelector('[type=submit]');submit.disabled=true;
   try{
    const body=payload({...row,title:f.elements.activityTitle.value.trim()||'Planned activity',location:value});
    const ticket=await call('request',{body,note:note.value});
    const original=detailRow(),inDetail=dialog.open&&original?.key===row.key;
    const source=inDetail?original:row;
    source.ticket=ticket.id;
    const snapshot=signatureOf(source);
    const approved=async()=>{
     if(signatureOf(source)!==snapshot||inDetail&&(!dialog.open||detailRow()!==original)){status.textContent='Approved. Open the approved draft in Room Requests to review changes.';return}
     source.approvedBody=body;source.ticket=ticket.id;source.title=body.title;
     if(inDetail&&dialog.open&&detailRow()===original){
      $('[data-detail-name]').value=body.title;apply(value);
      if(batch.has(source.key)){$('[data-dialog-status]').textContent='Shared use approved. Apply this row to keep the room.';return}
      const edited=applyDetails();if(edited)await saveRows([edited],'save');return
     }
     source.location=value;source.manualRoom=true;apply(value);
     if(batch.has(source.key)){refreshBulkRow(batch.get(source.key));return}
     if(slots.delete(source.key)&&!rows.includes(source))rows.push(source);
     if(rows.includes(source)){markChanged(source);await saveRows([source],'save')}
     else desk.refresh()
    };
    d.close();
    if(ticket.state==='Approved')await approved();else await desk.reviewTicket(ticket.id,approved);
   }catch(e){status.textContent=e.message;submit.disabled=false}
  };
  f.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();
 }
 function requestRoom(row,apply,reviewOnly=false){
  return value=>{
   
   const request=['May we share '+value+'?',row.title||'Planned activity',orgName(row.auxiliary_slug),row.audience_name,row.start?.replace('T',' ')+' ET',row.end?.replace('T',' ')].filter(Boolean).join(' · ');
   prepareRoomRequest(request,row,value,apply);
  }
 }
 function chooseRoom(input){
  const r=rowFor(input);if(!r||!canEdit(r))return;
  browse({value:input.value,targets:[r],rows,exception:requestRoom(r,v=>{input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}))}),apply:v=>setRooms(input,v)})
 }
 function combined(drafts){return [...rows.filter(r=>!drafts.some(x=>x.key===r.key)),...drafts]}
 attach($('[data-detail-location]'),()=>{
  const field=k=>$('[data-detail-'+k+']'),r={...detailRow(),title:field('name').value,description:$('[data-description]').value,start:field('start').value,end:field('end').value,is_all_day:field('all-day').checked,auxiliary_slug:field('org').value,audience_name:field('host').value};
  return {targets:[r],exception:requestRoom(r,v=>setRooms(field("location"),v)),rows:combined([...batch.values()].map(x=>x.row))}
 });
 tbody.addEventListener('input',e=>{if(e.target.dataset.inline)flagRooms()});
 function addHandles(box){
  for(const label of box.querySelectorAll('label')){
   const field=label.querySelector('[name]');
   field.setAttribute('aria-label',label.textContent.split('Organization')[0]||'Organization');
   const handle=document.createElement('button');
   handle.type='button';handle.className='fill-down';handle.textContent='↓';
   handle.title='Drag or tap to fill '+field.getAttribute('aria-label')+' down';
   handle.setAttribute('aria-label',handle.title);
   label.after(handle);const cell=document.createElement('div');label.before(cell);cell.append(label,handle);
   const grid=$('[data-bulk-rows]');
   let start,end,y;
   function highlight(){
    [...grid.children].forEach((r,i)=>r.querySelector('[name="'+field.name+'"]').parentElement.classList.toggle('copy-target',i>start&&i<=end));
   }
   function copy(){
    for(let i=start+1;i<=end;i++){
     const target=grid.children[i].querySelector('[name="'+field.name+'"]');
     target.value=field.value;target.dispatchEvent(new Event('input',{bubbles:true}));
    }
    $('[data-bulk-status]').textContent='Filled '+(end-start)+' rows. You can still edit each row.';
    end=start;highlight();
   }
   handle.onpointerdown=e=>{
    if(e.button!==0)return;
    handle.setPointerCapture(e.pointerId);y=e.clientY;
    start=end=[...grid.children].indexOf(box);
   };
   handle.onpointermove=e=>{
    if(!handle.hasPointerCapture(e.pointerId))return;
    const bounds=grid.parentElement.getBoundingClientRect();
    if(e.clientY>bounds.bottom-16)grid.parentElement.scrollTop+=12;
    end=Math.max(start,[...grid.children].findLastIndex(r=>r.getBoundingClientRect().top<=e.clientY));highlight();
   };
   handle.onpointercancel=()=>{end=start;highlight();};
   handle.onpointerup=e=>{
    if(e.button!==0)return;
    if(Math.abs(e.clientY-y)<5)end=grid.children.length-1;
    copy();
   };
   handle.onclick=e=>{if(!e.detail){start=[...grid.children].indexOf(box);end=grid.children.length-1;copy();}};
  }
 }
 function bulkRow(original) {
  const row = original ? structuredClone(original) : makeRow();
  if (!original) assign(row);
  const box = document.createElement('div');
  box.className = 'activity-bulk-row';
  box.innerHTML = `<span class="rowIndex">${batch.size+1}</span><label>Activity<input name="title" maxlength="200"></label>
   <label>Start (Eastern)<input name="start" type="datetime-local"></label>
   <label>End (Eastern)<input name="end" type="datetime-local"></label>
   <label>Host<select name="auxiliary_slug">${orgs.filter(allowedOrg).map(o=>['',...(HOST_GROUPS[o.slug]||[])].map(g=>`<option value="${esc(o.slug+(g?'|'+g:''))}">${esc(o.name+(g?' / '+g:''))}</option>`).join('')).join('')}</select></label>
   
   <label>Location / notes<input name="location" maxlength="2000" list="meetinghouseRoomChoices"></label>
   <button type="button" class="button secondary">Details</button>`;
  const entry = {row, box, initial: structuredClone(row), original};
  batch.set(row.key,entry);
  refreshBulkRow(entry);
  box.addEventListener('input', e => {
   const field = e.target.name;
   if (!field) return;
   if (field === 'auxiliary_slug') {
    [row.auxiliary_slug,row.audience_name='']=e.target.value.split('|');
    if (row.signup_id) {row.signup_id=null;row.action_url='';row.action_label='';}
    refreshBulkRow(entry);
   } else row[field] = e.target.value;
   if(field==='location'){row.manualRoom=true;delete row.autoRoom}
   if(['auxiliary_slug','start','end'].includes(field)){
    assign(row);box.querySelector('[name=location]').value=row.location;
   }
   box.removeAttribute('data-invalid');
  });
  box.querySelector('button').onclick = () => {
   editQueue = [];
   openDetails(row);
   for (const action of ['save','publish','archive','unpublish']) $('[data-detail-'+action+']').hidden = true;
  };
  box.addEventListener('keydown',e=>{
   if(e.key!=='Enter'||!e.target.name)return;
   e.preventDefault();
   const next=e.shiftKey?box.previousElementSibling:box.nextElementSibling;
   next?.querySelector('[name="'+e.target.name+'"]')?.focus();
  });
  addHandles(box);attach(box.querySelector('[name=location]'),()=>({targets:[row],exception:requestRoom(row,v=>setRooms(box.querySelector("[name=location]"),v)),rows:combined([...batch.values()].map(x=>x.row))}));box.querySelector('.browseRooms').textContent='Rooms';$('[data-bulk-rows]').append(box);
 }
 $('[data-review]').onclick=()=>{
  const seen=new Set(),pairs=[];
  const describe=r=>[activityDate(r),r.title,orgName(r.auxiliary_slug),r.location,r.source_name||'Ward site',rowStatus(r)].filter(Boolean).join(' · ');
  const days=new Map();
  for(const r of rows.filter(r=>rowStatus(r)!=='Closed')){
   const day=r.start.slice(0,10);
   if(!days.has(day))days.set(day,[]);
   days.get(day).push(r);
  }
  for(const day of days.values())for(const r of day)for(const other of possibleDuplicates(r,day)){
   if(calendarPairs.some(p=>(p.w===r&&p.c===other)||(p.c===r&&p.w===other)))continue;
   const key=[r.key,other.key].sort().join('|');
   if(!seen.has(key))pairs.push('<p>'+esc(describe(r))+'<br>'+esc(describe(other))+'</p>');
   seen.add(key);
  }
  $('[data-pairs]').innerHTML=pairs.join('<hr>')||'No likely duplicates among loaded upcoming activities.';
  $('[data-audit]').showModal();
 };
 $('[data-new]').onclick=()=>{if(member&&!busy){editQueue=[];openDetails(addRow());}};
 const multi=document.createElement('dialog');
 multi.className='planner-multi';
 panel.append(multi);
 const find=s=>multi.querySelector(s);
 const button=(key,label,primary=false)=>`<button type="button" class="button ${primary?'':'secondary'}" data-${key}>${label}</button>`;
 const option=(v,l,sel=false)=>`<option value="${esc(v)}" ${sel?'selected':''}>${esc(l)}</option>`;
 const formatDay=d=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
 function patternDialog(){
  const today=localDateTime(Date.now()).slice(0,10);
  const start=$('[data-from]').value||today;
  multi.innerHTML=`<h3>Select by pattern</h3>
   <div class="multi-fields"><label>Organization<select id="pattern-org">${$('[data-org]').innerHTML}</select></label>
   <label>Repeat<select id="frequency">${['Every','First','Second','Third','Fourth','Fifth','Last','First and third','Every other'].map((l,i)=>option(i,l)).join('')}</select></label>
   <label>Day<select id="weekday">${['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map((l,i)=>option(i,l,i===3)).join('')}</select></label>
   <label>From<input type="date" id="begin-date" value="${start}"></label>
   <label>Through<input type="date" id="end-date" value="${$('[data-to]').value||new Date(Date.parse(start)+90*86400000).toISOString().slice(0,10)}"></label></div>
   <label><input type="checkbox" id="include-empty" checked> Include blank youth Wednesdays</label>
   <p>Matches upcoming editable activities. Every other starts with the first matching weekday. Selecting dates replaces the current selection and clears search.</p>
   <strong role="status"></strong><div class="multi-preview"></div>
   <footer>${button('cancel','Cancel')}${button('select-dates','Select dates')}${button('edit-dates','Edit selected',true)}</footer>`;
  find('#pattern-org').value=$('[data-org]').value;
  function matches(){
   const organization=find('#pattern-org').value,[org,group]=organization.split('|');
   const from=find('#begin-date').value,to=find('#end-date').value,day=+find('#weekday').value,f=+find('#frequency').value;
   const blanks=find('#include-empty');
   blanks.disabled=day!==3||!HOST_GROUPS[org]||!allowedOrg({slug:org});
   if(!from||!to||from>to||Date.parse(to)-Date.parse(from)>365*86400000)throw Error('Choose a date range of up to one year.');
   const list=reportRows(rows.filter(r=>r.dirty||!pairsById.get(r.id)?.some(p=>p.linked&&p.church===r.id)),{organization,from,to,view:'upcoming',status:rowStatus,orgName});
   const first=Date.parse(from)+(day-new Date(from).getUTCDay()+7)%7*86400000;
   const candidates=blanks.checked&&!blanks.disabled?planRows(list,organization,from,to,today,'',date=>({start:date,placeholder:true,auxiliary_slug:org,audience_name:group})):list;
   return candidates.filter(r=>{
    const d=r.start.slice(0,10),dt=new Date(d),week=Math.ceil(dt.getUTCDate()/7);
    if(!canEdit(r)||!participates(r,org,group)||d<from||d>to||dt.getUTCDay()!==day)return false;
    return !f||week===f&&f<=5||f===6&&new Date(+dt+604800000).getUTCMonth()!==dt.getUTCMonth()||f===7&&[1,3].includes(week)||f===8&&(+dt-first)%1209600000===0;
   });
  }
  function preview(){
   let list=[];
   try{list=matches();find('strong').textContent=list.length+' matching rows';}
   catch(e){find('strong').textContent=e.message;}
   find('.multi-preview').innerHTML=list.map(r=>`<div>${formatDay(r.start.slice(0,10))} · ${esc(r.title||'Blank planning date')}</div>`).join('');
   find('[data-select-dates]').disabled=find('[data-edit-dates]').disabled=!list.length;
  }
  function select(edit){
   const list=matches(),keys=new Set(list.map(r=>r.key).filter(Boolean)),blankDays=new Set(list.filter(r=>!r.key).map(r=>r.start));
   clearPicks();
   for(const [k,id] of [['org','pattern-org'],['from','begin-date'],['to','end-date']])$('[data-'+k+']').value=find('#'+id).value;
   $('[data-search]').value='';
   multi.close();render();
   for(const r of sheetRows)r.selected=canEdit(r)&&(keys.has(r.key)||slots.has(r.key)&&blankDays.has(r.start.slice(0,10)));
   paintSelection();
   if(edit&&chosen().length)editGrid(chosen());
  }
  multi.oninput=preview;
  find('[data-cancel]').onclick=()=>multi.close();
  find('[data-select-dates]').onclick=()=>select(false);
  find('[data-edit-dates]').onclick=()=>select(true);
  preview();multi.showModal();
 }
 function editGrid(selected){
  multi.oninput=null;
  const drafts=selected.map(r=>structuredClone(r));
  const fields=['title','start','location','auxiliary_slug','audience_name','invited_audiences'];
  const same=(a,b,k)=>JSON.stringify(a[k]??(k==='invited_audiences'?[]:''))===JSON.stringify(b[k]??(k==='invited_audiences'?[]:''));
  const hosts=orgs.filter(allowedOrg).flatMap(o=>['',...(HOST_GROUPS[o.slug]||[])].map(g=>[o.slug+'|'+g,o.name+(g?' / '+g:'')]));
  const hostSelect=r=>{
   const current=r?r.auxiliary_slug+'|'+(r.audience_name||''):'';
   return '<select aria-label="Host" name="host">'+(!r?option('','Keep hosts'):hosts.some(([v])=>v===current)?'':option(current,current,true))+hosts.filter(([v])=>!r?.signup_id||v.startsWith(r.auxiliary_slug+'|')).map(([v,l])=>option(v,l,v===current)).join('')+'</select>';
  };
  const invites=r=>`<details><summary>${r?esc(invitedNames(r)||'None'):'Choose groups'}</summary>${AUDIENCES.map(([v,l])=>`<label><input name="invite" type="checkbox" value="${esc(v)}" ${r?.invited_audiences?.includes(v)?'checked':''}> ${esc(l)}</label>`).join('')}</details>`;
  const cells=r=>`<td><input aria-label="Activity" name="title" maxlength="200" placeholder="${r?'Activity':'Keep titles'}" value="${esc(r?.title)}"></td>
   <td>${r?.is_all_day?'All day':`<input aria-label="Time" type="time" name="time" value="${esc(r?.start.slice(11,16))}">`}</td>
   <td><input aria-label="Location" name="location" list="meetinghouseRoomChoices" maxlength="2000" placeholder="${r?'Room or location':'Keep locations'}" value="${esc(r?.location)}">${r?'':'<label><input type="checkbox" name="clear"> Clear location</label>'}</td>
   <td>${hostSelect(r)}</td><td>${r?'':'<select aria-label="Invitation action" name="mode"><option>Add</option><option>Replace</option><option>Remove</option><option>Clear all</option></select>'}${invites(r)}</td>`;
  multi.innerHTML=`<h3>Edit selected activities (${selected.length})</h3>
   <p>Fill the top row and choose Apply to all. Blank fields keep existing values. Adjust individual rows below. All-day events keep their times.</p>
   <div class="multi-scroll"><table><thead><tr>${['Date','Activity','Time (ET)','Location','Host','Invited'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead>
   <tbody><tr class="fill-line"><th>${button('fill','Apply to all',true)}</th>${cells(null)}</tr></tbody><tbody id="edit-lines"></tbody></table></div>
   <p role="status"></p><footer>${button('cancel','Cancel')}${button('reset-grid','Undo all')}${button('apply-grid','Apply changes',true)}</footer>`;
  const lines=find('#edit-lines'),message=find('[role=status]'),top=find('.fill-line');
  const checked=tr=>[...tr.querySelectorAll('[name=invite]:checked')].map(el=>el.value);
  function highlight(){
   let count=0;
   drafts.forEach((r,i)=>{
    const tr=lines.rows[i],changed=fields.map(k=>!same(r,selected[i],k));
    if(changed.some(Boolean))count++;
    [changed[0],changed[1],changed[2],changed[3]||changed[4],changed[5]].forEach((flag,j)=>tr.cells[j+1].classList.toggle('modified',flag));
    tr.querySelector('summary').textContent=invitedNames(r)||'None';
   });
   message.textContent=count+' changed. Apply changes returns to the sheet without saving or publishing.';
   find('[data-apply-grid]').disabled=!count;
  }
  attach(top.querySelector('[name=location]'),()=>({targets:drafts,rows:rows.filter(x=>!drafts.some(d=>d.key===x.key))}));
  function draw(){
   lines.innerHTML=drafts.map(r=>`<tr><th>${formatDay(r.start.slice(0,10))}</th>${cells(r)}</tr>`).join('');
   Array.from(lines.rows).forEach((tr,i)=>attach(tr.querySelector('[name=location]'),()=>({targets:[drafts[i]],rows:combined(drafts)})));
   highlight();
  }
  function put(r,k,v){
   if(k==='host')[r.auxiliary_slug,r.audience_name]=v.split('|');
   else if(k==='time'){if(v&&!r.is_all_day)r.start=r.start.slice(0,11)+v;}
   else r[k]=v;
  }
  lines.oninput=e=>{
   const tr=e.target.closest('tr'),r=drafts[tr.sectionRowIndex];
   if(e.target.name==='invite')r.invited_audiences=checked(tr);
   else put(r,e.target.name,e.target.value);
   highlight();
  };
  top.oninput=()=>{
   top.querySelector('[name=location]').disabled=top.querySelector('[name=clear]').checked;
   top.querySelector('summary').textContent=checked(top).length+' chosen';
  };
  find('[data-fill]').onclick=()=>{
   const value=k=>top.querySelector('[name='+k+']').value;
   const groups=checked(top),mode=value('mode');
   if(value('host')&&drafts.some(r=>r.signup_id&&!value('host').startsWith(r.auxiliary_slug+'|'))){message.textContent='Change linked signups in Details before switching organizations.';return;}
   for(const r of drafts){
    for(const k of ['title','time','location','host'])if(value(k))put(r,k,value(k));
    if(top.querySelector('[name=clear]').checked)r.location='';
    const old=r.invited_audiences||[];
    if(mode==='Clear all')r.invited_audiences=[];
    else if(groups.length)r.invited_audiences=mode==='Add'?[...new Set([...old,...groups])]:mode==='Remove'?old.filter(v=>!groups.includes(v)):groups;
   }
   top.querySelector('details').open=false;draw();
  };
  find('[data-cancel]').onclick=()=>multi.close();
  find('[data-reset-grid]').onclick=()=>editGrid(selected);
  find('[data-apply-grid]').onclick=()=>{
   const changed=drafts.map((r,i)=>fields.some(k=>!same(r,selected[i],k)));
   for(const [i,r] of drafts.entries())if(changed[i]){
    try{payload({...r,title:r.title.trim()||'Untitled activity'});}
    catch(e){message.textContent=formatDay(r.start.slice(0,10))+' · '+e.message;return;}
   }
   let switched=false;
   drafts.forEach((draft,i)=>{
    if(!changed[i])return;
    const r=selected[i];
    for(const k of fields)r[k]=draft[k];
    if(slots.delete(r.key))rows.push(r);
    r.request=null;r.error=false;markChanged(r);
    if(!participates(r,...$('[data-org]').value.split('|')))switched=true;
   });
   if(switched)$('[data-org]').value='';
   $('[data-search]').value='';
   multi.close();render();status.textContent='Changes applied. Review the highlighted rows before saving.';
  };
  draw();if(!multi.open)multi.showModal();
 }
 $('[data-pattern]').onclick=patternDialog;

 const quick=$('[data-fill-room]');
 function offerRoom(r){
  quick.hidden=true;
  if(!r.selected||chosen().length<2)return;
  quick.hidden=false;
  quick.textContent=(r.location?'Use '+r.location:'Clear location')+' for all '+chosen().length+' selected';
  quick.onclick=()=>{
   if(busy||!r.selected)return;
   for(const item of chosen()){
    if(item.location===r.location)continue;
    item.location=r.location;
    if(slots.delete(item.key))rows.push(item);
    item.request=null;item.error=false;markChanged(item);
   }
   render();status.textContent='Locations applied. Review before saving.';
  };
 }
 function openBatch(selected) {
  if(selected?.length>1&&sheetMode())return editGrid(selected);
  if (!loaded || busy) return;
  batch.clear();
  $('[data-bulk-rows]').replaceChildren();
  $('[data-bulk-status]').textContent = '';
  bulk.querySelector('h3').textContent = selected ? 'Edit selected activities' : 'Bulk add activities';
  $('[data-bulk-more]').hidden = Boolean(selected);
  $('[data-bulk-apply]').textContent = selected ? 'Apply changes to report' : 'Add all to report';
  if (selected) selected.forEach(r=>bulkRow(r));
  else for (let i=0;i<10;i++) bulkRow();
  bulk.showModal();
 };
 $('[data-add]').onclick = () => openBatch();
 $('[data-bulk-more]').onclick = () => bulkRow();
 bulk.addEventListener('close',()=>batch.clear());
 $('[data-bulk-apply]').onclick = () => {
  const additions = [];
  for (const {row,initial,box,original} of batch.values()) {

   const fields = ['title','start','end','auxiliary_slug','audience_name','location','description','action_url','action_label','signup_id','is_all_day'];
   if (!fields.some(k => (row[k] || '') !== (initial[k] || '')) && JSON.stringify(row.invited_audiences || []) === JSON.stringify(initial.invited_audiences || [])) continue;
   if(!original&&!row.title.trim()&&!row.start&&!row.description)continue;
   assign(row);
   try { payload(row); } catch (error) {
    box.dataset.invalid = 'true';
    $('[data-bulk-status]').textContent = 'Row '+(Array.from(box.parentNode.children).indexOf(box)+1)+': '+error.message;
    box.querySelector(!row.title.trim()?'[name=title]':!row.start?'[name=start]':'button:not(.fill-down)').focus();
    return;
   }
   additions.push(row);
  }
  if (!additions.length) { $('[data-bulk-status]').textContent='Enter an activity or change a field first.'; return; }
  for (const row of additions) {row.dirty=true;row.message='Unsaved changes';}
  const newRows = [];
  for (const draft of additions) {
   const original = batch.get(draft.key).original;
   if (original) {Object.assign(original,draft,{request:null});if(slots.delete(original.key))rows.push(original);markChanged(original);}
   else newRows.push(draft);
  }
  rows.unshift(...newRows);
  bulk.close();
  render();
  status.textContent = additions.length+' ready in the report. Choose Save all changes to save.';
 };
 $('[data-edit-selected]').onclick=()=>{
  editQueue=sheetMode()?chosen():visible().filter(r=>r.selected&&canEdit(r));
  if(editQueue.length){const selected=editQueue;editQueue=[];openBatch(selected);}else status.textContent='Select editable activities first.';
 };
 $('[data-save]').onclick=()=>saveRows(sheetMode()?draftList():rows.filter(r=>r.dirty),'save');$('[data-publish]').onclick=()=>{
  const list=sheetMode()?pendingSelection():visible().filter(r=>r.selected&&canEdit(r));
  publishRows(list.filter(eligible));
 };
 $('[data-archive-checked]').onclick=()=>saveRows(visible().filter(r=>r.compactAction==='archive'&&r.id),'archive');$('[data-refresh]').onclick=load;
 for(const k of ['layout','view','org','search','from','to','sort'])$('[data-'+k+']').addEventListener(k==='search'?'input':'change',()=>{clearPicks();render();});
 $('[data-all]').onchange=event=>{for(const r of visible())if(canEdit(r))r.selected=event.target.checked;render();};$('[data-print]').onclick=()=>{let report=document.getElementById('activityPrintReport');report?.remove();report=document.createElement('section');report.id='activityPrintReport';report.innerHTML=printableReport(visible(),{escape:esc,orgName,status:rowStatus,group:group(),summary:[$('[data-view]').selectedOptions[0].textContent,$('[data-org]').selectedOptions[0].textContent,$('[data-from]').value,$('[data-to]').value].filter(Boolean).join(' · ')});document.body.append(report);requestAnimationFrame(()=>requestAnimationFrame(()=>window.print()));};window.addEventListener('afterprint',()=>document.getElementById('activityPrintReport')?.remove());
 window.addEventListener('beforeunload',e=>{if(rows.some(r=>r.dirty)){e.preventDefault();e.returnValue='';}});
 let lastUser=null;async function checkSession(){try{const {data}=await client.auth.getSession();const user=data?.session?.user?.id||null;if(!user){desk.clear();groupMenu.close();groupMenu.replaceChildren();reviewDialog.close();$('[data-sync-items]').replaceChildren();calendarPairs=[];pairData=[];pairsById.clear();$('[data-audit]').close();bulk.close();tab.hidden=true;calendarTab.hidden=true;panel.hidden=true;rows=[];tbody.replaceChildren();$('[data-month-grid]').replaceChildren();dialog.close();dialog.querySelector('form').reset();$('[data-detail-title]').textContent='';$('[data-detail-signup]').replaceChildren();member=null;loaded=false;lastUser=null;generation++;return;}if(user!==lastUser){bulk.close();dialog.close();lastUser=user;loaded=false;rows=[];const ms=await api('site_members?select=role,active&user_id=eq.'+encodeURIComponent(user));tab.hidden=!ms.some(m=>m.active&&['admin','publisher','editor'].includes(m.role));calendarTab.hidden=tab.hidden;if(['#activity-report','#calendar'].includes(location.hash)&&!tab.hidden)open(location.hash==='#calendar');}}catch{tab.hidden=true;calendarTab.hidden=true;}}
 client.auth.onAuthStateChange(()=>setTimeout(checkSession,0));checkSession();
}

