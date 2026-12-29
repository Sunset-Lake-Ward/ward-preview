async function mountReminders({request,tools,grid,search,org,edits,name}){
 const el=(tag,value)=>{const n=document.createElement(tag);n.textContent=value??'';return n};
 const btn=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
 const note=el('div','Checking sign-ins…');note.setAttribute('role','status');tools.after(note);
 try{
 const {rows,mode}=await request({action:'list'});
 if(!tools.isConnected)return;
 const demo=mode==='practice'||mode==='preview',blocked=mode==='offline';
 const table=grid.querySelector('table'),head=table.rows[0];
 const date=x=>x?new Date(x).toLocaleDateString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',year:'numeric'}):'Never';
 for(const title of ['Status','Last sign-in','Send reminder'])head.append(el('th',title));
 const linked=new Map([...table.rows].slice(1).map(r=>[r.cells[2].textContent.trim().toLowerCase(),r]));
 const entries=[];
 const confirmBox=el('dialog');confirmBox.className='wardDesk';confirmBox.style.cssText='width:min(94vw,540px);max-height:84vh;overflow:auto;padding:18px';tools.after(confirmBox);
 const modeText=demo?'Simulation only. No email will be sent. ':blocked?'Email is not configured. ':'';
 const bulk=btn('Review reminders',()=>review(chosenRows()));tools.append(bulk);
 function eligible(){return entries.filter(e=>!e.tr.hidden&&!e.p.login&&!e.p.recent)}
 const all=el('input');all.type='checkbox';all.setAttribute('aria-label','Select all eligible leaders');head.lastElementChild.prepend(all,' ');
 const chosenRows=()=>eligible().filter(e=>e.action.checked);
 all.onchange=()=>{const checked=all.checked;for(const e of eligible()){e.action.checked=checked;e.action.onchange()}counts()};
 let busy=false;
 function counts(){
 const n=chosenRows().length,total=eligible().length;
 all.checked=n>0&&n===total;all.indeterminate=n>0&&n<total;all.disabled=busy||blocked||!total;
 bulk.disabled=busy||blocked||!n;bulk.textContent='Review reminders ('+n+')';
 note.textContent=modeText+'Select leaders who have never signed in. One reminder per address every 24 hours.'
 }
 function paint(e){
 const {p,status,cell,action}=e;
 status.textContent=p.login?'Signed in':p.pending?'Pending access':'Never signed in';
 if(p.login){cell.replaceChildren();return}
 if(p.recent){cell.textContent=e.result||'Recent';cell.title='A reminder was sent or attempted within 24 hours.';return}
 action.disabled=blocked||busy;cell.replaceChildren(action)
 }
 function review(list){
 if(busy||!list.length)return;
 if(edits.size){note.textContent='Save or undo permission changes before sending reminders.';return}
 const selected=list.map(e=>{const box=el('input');box.type='checkbox';box.checked=true;const label=el('label');label.append(box,' '+(e.p.label||e.p.email)+' · '+e.p.email);return {e,box,label}});
 const feedback=el('p');feedback.setAttribute('role','status');
 const cancel=btn('Cancel',()=>confirmBox.close());
 const send=btn('',async()=>{
 if(busy)return;
 const chosen=selected.filter(s=>s.box.checked);if(!chosen.length)return;
 busy=true;send.disabled=true;cancel.disabled=true;selected.forEach(s=>s.box.disabled=true);
 const results=[];
 for(const {e,label} of chosen){
 feedback.textContent='Processing '+(results.length+1)+' of '+chosen.length;
 let state='unknown';
 try{state=demo?'simulated':(await request({action:'send',email:e.p.email,login:e.p.login,org:e.p.org})).state}catch{}
 results.push(state);
 if(['sent','simulated'].includes(state))e.p.last_sent=new Date().toISOString();
 e.p.recent=state!=='failed';e.result=({sent:'Sent',simulated:'Simulated',skipped:'Skipped',unknown:'Check status'})[state]||'Check status';
 label.append(' · '+(state==='failed'?'Failed':e.result))
 }
 busy=false;entries.forEach(paint);counts();
 const ok=results.filter(x=>['sent','simulated'].includes(x)).length;
 feedback.textContent=ok+' of '+results.length+(demo?' simulated.':' accepted for sending.')+(ok<results.length?' Review the individual results before retrying.':'');
 cancel.disabled=false;cancel.textContent='Done';send.remove()
 });
 const tally=()=>{const n=selected.filter(s=>s.box.checked).length;send.disabled=!n;send.textContent=(demo?'Simulate ':'Send ')+n+' reminder'+(n===1?'':'s')};
 selected.forEach(s=>s.box.onchange=tally);tally();
 confirmBox.oncancel=e=>{if(busy)e.preventDefault()};
 confirmBox.replaceChildren(el('h3','Review reminders'),el('p',modeText+'Each person receives individual sign-in instructions. Access permissions stay the same.'),...selected.map(s=>s.label),feedback,cancel,send);confirmBox.showModal()
 }
 for(const p of rows){
 let tr=linked.get(p.email);
 if(!tr){tr=table.insertRow();tr.dataset.org=p.org||'';for(const val of [p.label,'',p.email,p.level,name(p.org),'','',''])tr.insertCell().textContent=val||''}
 const e={tr,p,status:tr.insertCell()};tr.insertCell().textContent=date(p.login);e.cell=tr.insertCell();e.cell.style.textAlign='center';e.action=el('input');e.action.type='checkbox';e.action.setAttribute('aria-label','Remind '+(p.label||p.email));e.action.style.cssText='appearance:none;min-width:20px;width:20px;height:20px;min-height:20px;padding:0;border:2px solid #457671;border-radius:50%;cursor:pointer;background:white';e.action.onchange=()=>{e.action.style.background=e.action.checked?'radial-gradient(circle,#12635d 52%,white 55%)':'white';counts()};entries.push(e);paint(e)
 }
 search.addEventListener('input',counts);org.addEventListener('change',counts);search.oninput();counts()
 }catch{note.textContent='Sign-in history unavailable. Reopen Access & Settings to retry.'}
}
export function plannerDesk({request,panel,checkRoom,call,changeLeader,issueCode,groups,orgs,rows,resume,review}){
 const el=(tag,value)=>{const x=document.createElement(tag);if(value!=null)x.textContent=value;return x};
 const dialog=el('dialog'),launch=el('button','Room requests'),msg=el('p'),content=el('div'),tabs=el('div');
 launch.type='button';launch.className='button secondary';
 panel.querySelector('.manager-heading + p').append(' ',launch);
 const mobile=el('button','Room requests');mobile.type='button';mobile.className='button secondary desk-mobile';panel.querySelector('.activity-toolbar').append(mobile);
 dialog.className='wardDesk';dialog.setAttribute('aria-label','Leadership review');msg.setAttribute('role','status');
 const styles=el('style',`
 .wardDesk{width:min(1000px,96vw);border:0;border-radius:16px;color:#102e42;background:#fffaf1;padding:18px;max-height:90dvh;box-sizing:border-box}
 .wardDesk::backdrop{background:#0b243988}.wardDesk table{border-collapse:collapse;width:100%;font-size:15px}.wardDesk td,.wardDesk th{padding:6px;text-align:left;border:1px solid #d1dfde}.wardDesk th{background:#164757;color:white}
 .wardDesk button,.wardDesk input,.wardDesk select,.wardDesk textarea{padding:8px;border:1px solid #a3bcbd;background:white;color:#13354a;border-radius:6px;min-height:40px;font:inherit;box-sizing:border-box;max-width:100%}
 .wardDesk button{cursor:pointer;margin:3px}.wardDesk button[aria-pressed=true],.wardDesk td button{background:#154356;color:white}
 .wardDesk input:not([type=checkbox]),.wardDesk select{min-width:135px;width:100%}.wardDesk article{background:white;border:1px solid #bcd0cc;padding:12px;border-radius:10px;margin:8px 0;overflow-wrap:anywhere}.wardDesk p{white-space:pre-wrap}.wardDesk h2{margin:0 0 10px}.wardDesk label{display:block;margin:7px 0}
 @media(min-width:701px){#activityReportPanel .desk-mobile{display:none!important}}
 @media(max-width:700px){#activityReportPanel:not(.phoneMoreOpen) .desk-mobile:not(.pending){display:none!important}#activityReportPanel.phoneMoreOpen .desk-mobile{display:none!important}}
 `);
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){msg.textContent=e.message;msg.scrollIntoView({block:'nearest'})}finally{b.disabled=false}};return b};
 const close=button('Close',()=>dialog.close());close.style.float='right';
 const title=el('h2');
 dialog.append(styles,close,title,tabs,msg,content);panel.append(dialog);
 styles.textContent+=`
 #dashboardCard.leader-at-home .leader-choices button{min-height:48px;padding:9px 13px}
 @media(max-width:600px){#dashboardCard.leader-at-home .leader-choices{gap:6px}#activityReportPanel .leader-day{padding:4px;min-height:40px}}
 .wardDesk{background:white;width:min(1140px,96vw);padding:16px}
 .wardDesk td,.wardDesk th{padding:3px 6px;font-size:14px}
 .wardDesk tr:nth-child(odd){background:#f2f8f7}
 .wardDesk td :is(input,select,button){min-height:32px;padding:4px;margin:0}
 .wardDesk input[type=checkbox]{width:19px;vertical-align:middle;accent-color:#146260}
 .wardDesk details{border-bottom:1px solid #cddedb;padding:10px 0}
 .wardDesk summary{cursor:pointer;font-weight:700;padding:5px}
 .wardDesk .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(190px,100%),1fr));gap:8px}
 .wardDesk [role=status]:empty{display:none}
 @media(max-width:700px){.wardDesk{padding:10px}.wardDesk h2{font-size:20px}.wardDesk td:first-child{position:sticky;left:0;background:white;min-width:90px}}
 `;
 let data,tab='Requests',generation=0;
 const nav=panel.closest('#dashboardCard').querySelector('.workspace-tabs');
 const items=[];
 function shortcut(label,order,fn){
  const b=button(label,fn);b.className='workspace-tab plannerShortcut';b.style.order=order;b.hidden=true;
  nav.append(b);items.push(b);return b
 }
 async function go(page){tab=page;try{await refresh(true)}catch(e){alert(e.message)}}
 const assign=shortcut('Rooms',3,()=>location.assign('manage.html#assign'));
 const access=shortcut('Manage Auxiliaries',7,()=>go('Manage auxiliaries'));
 const page=el('section');page.className='wardDesk auxPage';page.hidden=true;panel.append(page);
 const exit=()=>{page.hidden=true;panel.classList.remove('inSettings');dialog.close()};
 nav.addEventListener('click',exit);
 const back=button('← Back to activities',exit);
 styles.textContent+=`
 #activityReportPanel.inSettings>:not(.auxPage,dialog,style){display:none!important}
 #activityReportPanel .auxPage{width:100%;max-height:none;padding:10px 0;overflow:visible}
 .auxPage th{background:#def0ed;color:#12394a;padding:10px}
 .auxPage td{height:38px;white-space:nowrap}
 .auxPage details{border:1px solid #d1e1df;border-radius:9px;margin:6px 0;padding:9px}
 .auxPage summary small{display:block;font-weight:400;color:#456;white-space:normal}
 .auxPage .subnav{display:grid;grid-template-columns:repeat(3,1fr);margin-bottom:10px}
 .auxPage .subnav button{padding:6px 2px;font-size:14px}
 .auxPage .fields select{min-width:0}
 .deskAlert{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#fff4d5;border-left:4px solid #d39626;padding:8px;margin:5px 0}
 `;
 const alerts=el('div');panel.querySelector('.manager-heading').after(alerts);
  const queue=shortcut('Room Requests',11,()=>go('Requests'));
 const badge=el('span');badge.className='requestCount';queue.append(badge);
 const more=shortcut('More',12,()=>{
  const expanded=nav.classList.toggle('showOtherTools');more.setAttribute('aria-expanded',String(expanded));more.textContent=expanded?'Less':'More'
 });
 more.dataset.moreTools='';more.setAttribute('aria-expanded','false');
 const css=el('style',`
 #dashboardCard .workspace-tabs .plannerShortcut{display:none}
 #dashboardCard:has(#activityReportPanel:not([hidden])) .workspace-tabs.plannerReady{
  display:flex;flex-wrap:wrap;align-items:stretch;gap:0;margin:10px 0 14px;border-bottom:1px solid #d7e3e1;overflow:visible;background:white}
 #dashboardCard .workspace-tabs.plannerReady .workspace-tab[hidden]{display:none!important}
 #dashboardCard:has(#activityReportPanel:not([hidden])) .workspace-tabs.plannerReady .workspace-tab:not([hidden]){
  order:20;display:inline-flex;align-items:center;justify-content:center;min-height:44px;width:auto;flex:0 0 auto;margin:0;padding:9px 9px 7px;white-space:nowrap;cursor:pointer;text-decoration:none;
  border:none;border-radius:0;border-bottom:3px solid transparent;background:white;color:#53666a;font:700 14px/1.3 'Source Sans 3',sans-serif}
 #dashboardCard:has(#activityReportPanel:not([hidden])) .workspace-tabs.plannerReady .workspace-tab:is(.active,:hover,:focus-visible,[aria-expanded=true]){background:#e2f1ed;color:#114d53;border-bottom-color:#71a99e}
 #dashboardCard:has(#activityReportPanel:not([hidden])) .workspace-tabs.plannerReady:not(.showOtherTools) .workspace-tab:not(.plannerShortcut,[data-panel=activityReportPanel],[data-calendar-shortcut],[data-panel=signupsPanel],[data-panel=announcementsPanel],[data-panel=findPeoplePanel]){display:none!important}
 #dashboardCard .workspace-tabs.plannerReady [data-panel=activityReportPanel]{order:1!important}
 #dashboardCard .workspace-tabs.plannerReady [data-calendar-shortcut]{order:2!important}
 #dashboardCard .workspace-tabs.plannerReady [data-panel=signupsPanel]{order:8!important}
 #dashboardCard .workspace-tabs.plannerReady [data-panel=announcementsPanel]{order:9!important}
 #dashboardCard .workspace-tabs.plannerReady [data-panel=findPeoplePanel]{order:10!important}
 #dashboardCard .workspace-tabs.plannerReady .plannerShortcut{order:var(--rank)!important}
 #dashboardCard .requestCount:not(:empty){margin-left:6px;border-radius:16px;background:#174f59;color:white;min-width:20px;padding:2px 5px;font-size:12px}
 #activityReportPanel.navReady .manager-heading+p{display:none!important}
 @media(max-width:700px){
 #dashboardCard:not(.phoneNavOpen):has(#activityReportPanel:not([hidden])) .workspace-tabs.plannerReady{display:none!important}
 #dashboardCard.phoneNavOpen:has(#activityReportPanel:not([hidden])) .workspace-tabs.plannerReady .workspace-tab:not([hidden]){flex:1 1 46%;white-space:normal;font-size:14px}
 }`);
 document.head.append(css);
 items.forEach(b=>b.style.setProperty('--rank',b.style.order));
 function paint(){
  for(const b of items)b.hidden=false;
  access.hidden=!(data.manage||data.admin);
  const count=data.requests.filter(r=>r.can&&r.state==='Pending').length;
  alerts.replaceChildren();
  for(const t of data.requests.filter(t=>t.state==='Pending'&&(t.can||t.mine))){
   const line=el('div',t.body.title+' · '+new Date(t.body.starts_at).toLocaleDateString('en-US',{timeZone:'America/New_York'})+' · '+t.body.location+' · Awaiting approval');line.className='deskAlert';
   line.append(button('Review request',()=>reviewTicket(t.id)));alerts.append(line)
  }
  badge.textContent=count?String(count):'';queue.setAttribute('aria-label','Room Requests'+(count?', '+count+' pending':''));
  nav.classList.add('plannerReady');panel.classList.add('navReady');
 }

 const callbacks=new Map();
 const name=o=>orgs().find(x=>x.slug===o)?.name||o;
 const input=(v='',type='text')=>{const x=el('input');x.type=type;x.value=v;return x};
 const select=(a,v)=>{const x=el('select');for(const y of a)x.add(new Option(y,y));if(v)x.value=v;return x};
 const table=(headers)=>{const wrap=el('div');wrap.style.overflow='auto';const t=el('table');wrap.append(t);content.append(wrap);const h=t.insertRow();headers.forEach(k=>h.append(el('th',k)));return (...cells)=>{const r=t.insertRow();cells.forEach((c,i)=>{const td=r.insertCell();td.append(c||'');if(c?.setAttribute)c.setAttribute('aria-label',headers[i])})}};
 const save=async(op,args)=>{const outcome=await call(op,args);await refresh(true);msg.textContent=outcome==='pending'?'Pending for 7 days. Ask the leader to sign in with the same Google email. No email sent.':op==='directory'?'Saved. Reload after saving your work to see updated names.':'Saved.'};
 async function refresh(show=false){
  const stamp=++generation;const next=await call('desk');if(stamp!==generation||!next?.requests)return;
  data=next;paint();if(data.manage&&sessionStorage.getItem('openAux')){sessionStorage.removeItem('openAux');setTimeout(()=>go('Access & settings'),0)}const count=data.requests.filter(x=>x.state==='Pending'&&x.can).length+data.proposals.length;
  mobile.classList.toggle('pending',!!count);mobile.textContent=launch.textContent='Room requests'+(count?' ('+count+')':'');
  if(show){draw();if(page.hidden&&!dialog.open)dialog.showModal()}
 }
 function draw(){
  tabs.replaceChildren();content.replaceChildren();msg.textContent='';
  const settings=['Manage auxiliaries','Access & settings','Youth & Page Managers'].includes(tab);
  page.hidden=!settings;panel.classList.toggle('inSettings',settings);tabs.className=settings?'subnav':'';
  if(settings){dialog.close();page.replaceChildren(back,title,tabs,msg,content);page.scrollIntoView({block:'start'})}
  else dialog.append(title,tabs,msg,content);
  const pages=settings?(data.manage||data.admin?['Manage auxiliaries','Access & settings','Youth & Page Managers']:[]):['Requests','Draft review'];
  if(!pages.length){dialog.close();return}
  title.textContent=settings?'Manage Auxiliaries':'Leadership review';
  dialog.setAttribute('aria-label',title.textContent);
  if(!pages.includes(tab))tab=pages[0];
  for(const p of pages){const b=button(p==='Manage auxiliaries'?'Manage Subgroups':p==='Access & settings'?'Access & Settings':p,()=>{tab=p;draw()});b.setAttribute('aria-pressed',String(p===tab));tabs.append(b)}
  if(!settings)tabs.append(button('Refresh',()=>refresh(true)));
  if(tab==='Requests'){
   content.append(el('p','Approval covers one occurrence. The requester still needs to save the activity. Church reservations stay protected.'));
   if(!data.requests.some(x=>x.mine||x.can||data.ward))content.append(el('p','No requests to review.'));
   for(const t of data.requests.filter(x=>x.mine||x.can||data.ward)){
    const r=t.body,c=el('article'),date=s=>new Date(s).toLocaleString('en-US',{timeZone:'America/New_York',dateStyle:'medium',timeStyle:'short'});
    c.append(el('strong',t.state+' · '+r.title),el('p',[name(r.auxiliary_slug),r.location,date(r.starts_at)+(r.ends_at?' to '+date(r.ends_at):'')+' ET','Reserved by '+t.owners.map(name).join(', '),t.note].filter(Boolean).join('\n')));
    if(t.can&&t.state==='Pending')for(const decision of ['Approved','Declined'])c.append(button(decision==='Approved'?(t.mine&&callbacks.has(t.id)?'Approve and save draft':'Approve this date'):'Decline',async()=>{
     await call('decide',{id:t.id,decision});
     const apply=callbacks.get(t.id);callbacks.delete(t.id);
     if(decision==='Approved'&&apply){dialog.close();await apply();await refresh();return}
     if(decision==='Approved'&&t.mine){dialog.close();resume(t);await refresh();return}
     await refresh(true);msg.textContent=decision==='Approved'?'Approved for this date. The host can now save the activity.':'Request declined.'
    }));
    if(t.mine&&t.state==='Approved'&&t.note!=='Shared use confirmed for existing booking')c.append(button('Open approved draft',()=>{resume(t);dialog.close()}));
    c.dataset.ticket=t.id;
    if(t.can&&t.state==='Pending')c.append(button('Suggest alternative',async()=>{const room=prompt('Suggest a room or time for the host. The booking will stay unchanged.');if(room?.trim())await save('alternative',{id:t.id,room})}));
    content.append(c)
   }
  }else if(tab==='Manage auxiliaries'){
   content.append(button('Collapse all',()=>content.querySelectorAll('details').forEach(d=>d.open=false)));
   for(const o of data.admin?[...orgs(),{slug:'',name:''}]:orgs().filter(o=>o.slug===data.scope)){
    const box=el('details'),summary=el('summary',o.name||'+ Add organization'),fields=el('div'),inputs=[];
    fields.className='fields';box.append(summary,fields);content.append(box);
    function label(text,v){const l=el('label',text),x=input(v);l.append(x);fields.append(l);return x}
    const n=label('Organization',o.name);n.disabled=!data.admin;summary.append(el('small',(groups[o.slug]||[]).join(' · ')||'No subgroups'));
    function add(v){const x=label('Subgroup '+(inputs.length+1),v);inputs.push(x);return x}
    const original=groups[o.slug]||[];original.forEach(add);
    const note=el('small');note.setAttribute('role','status');
    box.append(button('+ Add subgroup',()=>add('').focus()),button('Save names',async()=>{
      const org=o.slug||n.value.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
      const names=inputs.map(x=>x.value.trim());
      while(names.length>original.length&&!names.at(-1))names.pop();
      if(!org||!n.value.trim()||names.some(x=>!x||x.includes(','))||new Set(names.map(x=>x.toLowerCase())).size!==names.length)throw Error('Enter distinct names and keep existing subgroups.');
      if(!o.slug&&orgs().some(x=>x.slug===org))throw Error('Organization already exists.');
      await call('directory',{org,name:n.value.trim(),groups:names});groups[org]=names;
      if(!o.slug){orgs().push({slug:org,name:n.value.trim()});draw()}
      else{o.name=n.value.trim();summary.textContent=o.name;box.open=false}
      msg.textContent='Saved. Reload after saving open work to update all menus.'
    }),note)
   }
  }else if(tab==='Access & settings'){
   const search=input('','search');search.placeholder='Search leaders';search.setAttribute('aria-label','Search leaders');
   const org=el('select');org.add(new Option('All organizations',''));org.setAttribute('aria-label','Organization filter');
   const allowed=orgs().filter(o=>data.ward||o.slug===data.scope);
   for(const o of allowed)org.add(new Option(o.name,o.slug));
   const tools=el('div');tools.className='fields';tools.append(search,org);content.append(tools);
   const add=el('details'),full=input(),email=input('','email'),unit=el('select'),form=el('div');form.className='fields';
   full.placeholder='Leader name';email.placeholder='Google sign-in email';
   for(const o of allowed)unit.add(new Option(o.name,o.slug));
   form.append(full,email,unit,button('Add leader',()=>save('addEditor',{email:email.value,name:full.value,org:unit.value})));
   for(const v of data.invites||[]){const line=el('p',v.display_name+' · '+v.email+' · '+(new Date(v.expires)<new Date()?'Expired':'Pending sign-in'));line.append(button('Cancel assignment',()=>save('cancelInvite',{email:v.email})));content.append(line)}
   add.append(el('summary','+ Add leader'),form);content.append(add);
   const controls=el('div'),editor=el('div');content.append(controls,editor);
   const inactive=el('div');
   controls.append(button('Removed leaders',async()=>{
    if(edits.size)throw Error('Save or undo permission changes first.');
    const list=await changeLeader('inactive');inactive.replaceChildren();
    if(!list.length)inactive.append(el('p','No removed leaders.'));
    for(const p of list){
     const line=el('p',p.name+' · '+(name(p.org)||p.role));line.append(button('Restore',()=>openLeader(p,true)));inactive.append(line)
    }
   }),inactive);
   const row=table(['Leader','Edit / remove','Email','Role','Organization','Publish activities','Resolve conflicts','Manage access']);
   const grid=content.lastElementChild;
   function openLeader(p,restore=false){
    if(edits.size)throw Error('Save or undo permission changes first.');
    editor.replaceChildren();const form=el('div');form.className='fields';
    const full=input(p.name),role=el('select'),unit=el('select');
    for(const [key,label] of [['editor','Auxiliary editor'],['publisher','Ward publisher'],['page_delegate','Page manager'],['admin','Site administrator']]){
     if(data.admin||key==='editor')role.add(new Option(label,key))
    }
    role.value=p.role;role.disabled=!data.admin;
    unit.add(new Option('Choose organization',''));for(const o of allowed)unit.add(new Option(o.name,o.slug));
    unit.value=p.org||'';unit.disabled=!data.ward;
    const field=(title,control)=>{const l=el('label',title);l.append(control);form.append(l);return l};
    field('Leader name',full);field('Access role',role);const orgField=field('Organization',unit);
    role.onchange=()=>orgField.hidden=role.value!=='editor';role.onchange();
    async function commit(op){
     if(edits.size)throw Error('Save or undo permission changes first.');
     const args={id:p.id,oldName:p.name,oldRole:p.role,oldOrg:p.org,name:full.value.trim(),role:role.value,org:role.value==='editor'?unit.value:null};
     if(op!=='remove'&&(!args.name||!args.role||args.role==='editor'&&!args.org))throw Error('Enter a name, role and organization.');
     const reset=op!=='edit'||p.role!==args.role||(p.org||null)!==args.org;
     const question=op==='remove'?'Remove access for '+p.name+'? Their past activities will stay in place.':(restore?'Restore ':'Update ')+p.name+' as '+role.selectedOptions[0].text+(args.org?' · '+name(args.org):'')+'?';
     if(!confirm(question+(reset?' Previous permissions and pending invitations they issued will be cleared.':'')))return;
     await changeLeader(op,args);await refresh(true);msg.textContent=op==='remove'?'Access removed. Use Removed leaders to restore.':reset?'Assignment saved. Review permissions for the new role.':'Leader updated.'
    }
    editor.append(el('h3',restore?'Restore leader':'Edit leader'),form,button(restore?'Restore access':'Save leader',()=>commit(restore?'restore':'edit')));
    if(!restore)editor.append(button('Remove access',()=>commit('remove')));
    editor.append(button('Cancel',()=>editor.replaceChildren()));editor.scrollIntoView({block:'nearest'})
   }
   const edits=new Map();
   const checkbox=(on,lock)=>{const b=input('','checkbox');b.checked=!!on;b.disabled=!!lock;return b};
   for(const p of data.people){
    const protectedRole=p.role!=='editor'||p.kind==='Bishop'||(!data.ward&&(p.kind==='President'||p.id===data.me));
    const pub=checkbox(p.publish||['admin','publisher'].includes(p.role),protectedRole);
    const resolve=checkbox(p.delegate||p.role==='admin'||['Bishop','President'].includes(p.kind),protectedRole||p.kind==='President');
    const manager=checkbox(p.manager||p.role==='admin'||['Bishop','President'].includes(p.kind),protectedRole||!data.ward||p.kind==='President');
    const editable=p.id!==data.me&&(data.admin||p.role==='editor'&&p.kind!=='Bishop'&&(data.ward||!p.manager&&p.kind!=='President'));
    row(p.name,editable?button('Edit / remove',()=>openLeader(p)):'Protected',p.email,p.role,name(p.org),pub,resolve,manager);
    const tr=pub.closest('tr');tr.dataset.org=p.org;
    for(const b of [pub,resolve,manager])b.onchange=()=>{tr.style.background='#fff3d2';edits.set(p.id,{id:p.id,kind:p.kind==='President'?'President':resolve.checked?'Presidency member':'None',delegate:resolve.checked,manage:manager.checked,publish:pub.checked})}
   }
   search.oninput=org.onchange=()=>content.querySelectorAll('tr[data-org]').forEach(tr=>tr.hidden=!!(org.value&&org.value!==tr.dataset.org)||!tr.textContent.toLowerCase().includes(search.value.toLowerCase()));
   mountReminders({request,tools,grid,search,org,edits,name});
   content.append(button('Save changes',async()=>{for(const args of edits.values())await call('access',args);await refresh(true);msg.textContent='Permissions saved.'}),button('Undo changes',draw));
  }else if(tab==='Youth & Page Managers'){
   content.append(el('h3','Youth presidency access'),el('p','Hosts and co-hosts may submit plans. Invitations are read-only.'));
   const row=table(['Youth username or email','Subgroup','Publish activities','Access']);
   for(const p of [...(data.youth||[]),{}]){
    const mail=input(p.email,'email'),team=el('select'),pub=input('','checkbox'),actions=el('div');mail.disabled=!!p.email;mail.placeholder='Verified email';pub.checked=!!p.publish;
    for(const o of ['young-men','young-women'].filter(o=>data.ward||data.scope===o))for(const g of groups[o]||[])team.add(new Option(name(o)+' / '+g,JSON.stringify([o,g]),false,o===p.org&&g===p.team));
    if(!team.length)continue;
    const update=remove=>{const [org,group]=JSON.parse(team.value);return save('access',{org,team:group,email:p.email||mail.value,kind:'Youth',publish:pub.checked,remove})};
    actions.append(button(p.email?'Save':'Assign',()=>update('no')));if(p.email)actions.append(button('Remove',()=>update('yes')));
    if(!p.email)actions.append(button('Create youth login',async()=>{
     const [org,group]=JSON.parse(team.value);
     if(!confirm('Create a new youth login for '+group+'? Publishing starts off.'))return;
     const issued=await issueCode(org,group);
     const box=el('article'),field=el('textarea');field.readOnly=true;field.rows=5;
     field.value='Youth planner: '+location.origin+'/youth-planner.html\nUsername: '+issued.username+'\nOne-time code: '+issued.code;
     field.onclick=()=>field.select();
     box.append(el('strong','Share privately with this youth now. This code is shown only once.'),field,button('Done',()=>refresh(true)));
     content.prepend(box);field.select()
    }));
    if(p.email?.endsWith('@youth.invalid')){mail.type='text';mail.value=p.email.split('@')[0]}
    row(mail,team,pub,actions)
   }
   const link=el('a','Youth planner');link.textContent='Youth sign-in available on the private site only';content.append(link);
   if(data.admin){
    content.append(el('h3','Page manager access'));
    const nameField=input(),mail=input('','email'),pages=el('select'),form=el('div');form.className='fields';
    nameField.placeholder='Name';mail.placeholder='Google sign-in email';pages.setAttribute('aria-label','Assigned page');
    for(const p of data.pages||[])pages.add(new Option(p.title,p.id));
    if(pages.length){form.append(nameField,mail,pages,button('Assign page',()=>save('addPage',{email:mail.value,name:nameField.value,page:pages.value})));content.append(form)}
    else content.append(el('p','No website pages are available to assign.'));
    for(const a of data.pageUsers||[]){const line=el('p',a.name+' · '+a.title);line.append(button('Remove page access',()=>save('removePage',{id:a.id,page:a.page})));content.append(line)}
   }
  }else{
   if(!data.proposals.length)content.append(el('p','No draft changes awaiting review.'));
   for(const p of data.proposals){const c=el('article');c.append(el('strong',p.team+' · '+p.title),el('p',p.details),button('Load edits for review',()=>{review(p);dialog.close()}),button('Mark reviewed',()=>save('reviewed',{id:p.id})));content.append(c)}
  }
 }
 async function reviewTicket(id,apply){if(apply)callbacks.set(id,apply);await go('Requests');const c=[...content.querySelectorAll('article')].find(x=>x.dataset.ticket===id);if(c){content.prepend(c);dialog.scrollTop=0}}
 function cohost(root,r){
  root.replaceChildren();
  const pairs=r.cohosts||(data?.cohosts||[]).filter(x=>x.event_id===r.id).map(x=>[x.org,x.team]);
  const names=new Map();
  for(const o of orgs())for(const g of groups[o.slug]||[])names.set(JSON.stringify([o.slug,g]),o.name+' / '+g);
  for(const [id,name] of names){
   const l=el('label'),cb=input('','checkbox');cb.value=id;cb.checked=pairs.some(p=>JSON.stringify(p)===id);
   l.append(cb,name);root.append(l)
  }
  if(!names.size)root.textContent='No subgroups available.';
  root.onchange=()=>root.dataset.changed='yes';delete root.dataset.changed
 }
 launch.onclick=mobile.onclick=()=>go('Requests').catch(e=>alert(e.message));
 return {refresh,resolved:r=>!!r.id&&!r.dirty&&data?.requests.some(t=>t.saved&&t.body.id===r.id&&Date.parse(t.body.updated_at)===Date.parse(r.updated_at)),cohost,reviewTicket,pending:r=>data?.requests.find(t=>t.state==='Pending'&&t.body.title===r.title&&new Date(t.body.starts_at).getTime()===new Date(r.starts_at).getTime()&&t.body.location===r.location&&t.body.auxiliary_slug===r.auxiliary_slug),clear(){callbacks.clear();generation++;data=null;items.forEach(b=>b.hidden=true);nav.classList.remove('plannerReady','showOtherTools');panel.classList.remove('navReady');badge.textContent='';exit();alerts.replaceChildren();dialog.close();content.replaceChildren();tabs.replaceChildren();launch.textContent=mobile.textContent='Room requests'}}
}