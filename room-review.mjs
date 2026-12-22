import {conflicts,validTime} from './availability.mjs?v=grid7';
import {rooms} from './meetinghouse-rooms.mjs';
export function roomReview({rows,originals,render,markChanged,status,save}){
 const queue=document.createElement('section'),modal=document.createElement('dialog');
 queue.className='roomQueue';modal.className='roomReview';modal.setAttribute('aria-label','Room conflict');
 status.after(queue);document.body.append(modal);
 const style=document.createElement('style');
 style.textContent=`
 dialog.roomReview{background:white;color:#143344;box-sizing:border-box;max-width:min(460px,94vw);max-height:90dvh;overflow:auto;border:0;border-radius:16px;padding:22px;box-shadow:0 16px 64px #102e4340}
 .roomReview::backdrop{background:#102d4266}
 .roomReview h2,.roomReview p{margin:0 0 12px;line-height:1.4}
 .roomReview button,.roomQueue button,.roomReview select,.roomReview input{font:inherit;color:#15394c;background:white;border:1px solid #92aaa9;padding:10px;border-radius:8px;min-height:44px;cursor:pointer}
 .roomReview button,.roomReview select,.roomReview input{display:block;width:100%;margin:7px 0;box-sizing:border-box;white-space:normal}
 .roomReview button.primary,.roomQueue button{background:#135561;color:white}
 .roomReview .notice,.roomQueue article{background:#fff5da;border-left:4px solid #d29224;border-radius:6px;padding:12px;margin:8px 0;overflow-wrap:anywhere}
 .roomQueue article{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
 .roomQueue span{flex:1 1 230px}.roomQueue article.ok{background:#e7f6ef;border-color:#348166}
 `;document.head.append(style);
 const add=(parent,type,label,action,cls='')=>{
  const el=document.createElement(type);el.textContent=label;el.className=cls;
  if(action){el.type='button';el.onclick=action}
  parent.append(el);return el
 };
 function inspect(r){
  const hits=conflicts(r,r.location,rows());
  const key=JSON.stringify([r.start,r.end,!!r.is_all_day,r.location,r.auxiliary_slug,r.audience_name||'',hits.map(h=>h.id)]);
  return {hits,key,decision:r.roomDecision?.key===key?r.roomDecision:null}
 }
 function ask(r,review=false,step=''){
  const {hits,key}=inspect(r),locked=hits.some(h=>h.church);
  const owners=[...new Set(hits.map(h=>h.owner))].join(', ');
  return new Promise(resolve=>{
   modal.replaceChildren();
   const line=(text,cls)=>add(modal,'p',text,null,cls);
   const button=(text,fn,cls)=>add(modal,'button',text,fn,cls);
   function done(result){modal.close();resolve(result)}
   modal.oncancel=e=>{e.preventDefault();done(null)};
   add(modal,'h2',locked?'Protected Church reservation':review?'Review room request':'Room scheduling conflict');
   line(step+[r.title||'Untitled activity',r.location,r.start.replace('T',' '),r.end?'to '+r.end.replace('T',' '):'through midnight','ET'].join(' · '));
   for(const h of hits)line(h.label,'notice');
   line(locked?'Choose another room or change the official reservation through the Church calendar. Ward approvals cannot override it.':'Shared use applies only to this occurrence. The original reservation stays in place.');
   const select=add(modal,'select','');select.setAttribute('aria-label','Available rooms');
   for(const [name] of rooms.slice(1))if(!conflicts(r,name,rows()).length)select.add(new Option(name,name));
   if(select.length)button('Use available room',()=>done({location:select.value}),'primary');
   else line('No rooms available. Cancel to change the time.');
   if(!locked){
    const approve=by=>done({decision:{key,state:'Approved for shared use',by}});
    if(review){
     const role=add(modal,'select','');role.setAttribute('aria-label','Preview approver');
     for(const name of [...new Set(hits.map(h=>h.label.split(' · ').slice(1,2)[0])),owners,'Bishopric','Site manager'])role.add(new Option(name,name));
     button('Approve shared use',()=>approve(role.value));
     button('Decline request',()=>done({decision:{key,state:'Declined',by:role.value}}))
    }else{
     button('I already have approval',()=>{
      if(modal.querySelector('input'))return;
      line('Which role approved sharing? Use a sample role only.');
      const field=add(modal,'input','');field.placeholder='Example: Young Men president';field.maxLength=70;field.setAttribute('aria-label','Approving role');
      button('Confirm shared use',()=>{if(field.value.trim())approve(field.value.trim());else field.focus()},'primary');field.focus()
     });
     button('Request help with approval',()=>done({decision:{key,state:'Awaiting approval',by:owners+', subgroup leaders, bishopric and site managers'}}));
     button('Approve shared use as site manager',()=>approve('Site manager'))
    }
   }
   button(review?'Close':'Cancel and keep previous room',()=>done(null));
   line('Sample data only. No messages are sent. Reloading resets activity changes.');
   modal.showModal()
  })
 }
 function apply(r,result){
  if(result.location){r.location=result.location;markChanged(r)}
  r.roomDecision=result.decision||null
 }
 async function prepare(list,action){
  const pending=list.filter(r=>{const {hits,decision}=inspect(r);return hits.length&&!['Approved for shared use','Awaiting approval'].includes(decision?.state)});
  const staged=[];
  for(const r of pending){
   const result=await ask(r,false,pending.length>1?(staged.length+1)+' of '+pending.length+' · ':'');
   if(!result){r.location=originals.get(r)?.location||'';markChanged(r);render();status.textContent='Save canceled. Review your edits.';return false}
   staged.push([r,result]);
   if(result.location)apply(r,result)
  }
  for(const [r,result] of staged)apply(r,result);
  if(action==='publish'&&list.some(r=>inspect(r).decision?.state==='Awaiting approval')){
   status.textContent='Waiting for room approval. This selection will be saved as drafts.';
   return 'save'
  }
  return action
 }
 function draw(){
  queue.replaceChildren();
  for(const r of rows()){
   if(!r.roomDecision||r.ward_archived_at)continue;
   const {decision,hits}=inspect(r);if(!hits.length)continue;
   const ok=decision?.state==='Approved for shared use';
   const card=add(queue,'article','',null,ok?'ok':'');
   add(card,'span',[r.title,r.start.slice(0,10),r.location,decision?.state||'Reservation changed. Review again.',decision?.by].filter(Boolean).join(' · '));
   if(!ok)add(card,'button','Review request',async()=>{
    const result=await ask(r,true);if(!result)return;
    apply(r,result);
    if(result.location)await save([r],'save');else draw()
   })
  }
 }
 async function change(r){
  if(!r||modal.open||!inspect(r).hits.length||inspect(r).decision)return;
  const result=await ask(r);
  if(!result){r.location=originals.get(r)?.location||'';markChanged(r);render();return}
  apply(r,result);render();
  if(result.decision)await save([r],'save')
 }
 return {prepare,draw,change,inspect,ask,apply}
}
