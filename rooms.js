import {checkSchedule} from './availability.mjs';
import {rooms as roomList} from './meetinghouse-rooms.mjs';

const el=id=>document.getElementById(id);
const [group,room,day,begin,finish,conflict,decision,choices,reason,confirmed,log,roles]=['group','room','day','begin','finish','conflict','decision','choices','reason','confirmed','log','roles'].map(el);
const {rules,names,pattern,clock:time,overlaps,occurs,orgs}=window.plan;
group.replaceChildren(...orgs.flatMap(o=>[new Option(o.name,o.name),...o.groups.map(g=>new Option(o.name+' · '+g,o.name+' · '+g))]));
room.replaceChildren(...roomList.map(([name])=>new Option(name,name)));room.value='Gym';
for(const x of rules){const row=el('rows').insertRow();for(const value of [...names(x),x.room,pattern(x),time(x.start)+' – '+time(x.end)])row.insertCell().textContent=value}
for(const name of ['Group advisers','Organization presidency','Bishopric'])roles.innerHTML+='<label style="display:block"><input type=checkbox checked value="'+name+'"> '+name+'</label>';
function match(r,d,a,b){
const x=rules.find(x=>overlaps(x,r,a,b)&&occurs(x,d)&&group.value!==names(x).filter(n=>n!=='All').join(' · '));
if(x)return [...names(x),x.room,x.day,pattern(x),x.start,x.end];
const [org,sub]=group.value.split(' · ');
const reason=checkSchedule({key:fromDetails?window.detailEventKey:null,auxiliary_slug:orgs.find(o=>o.name===org)?.slug,audience_name:sub,start:d+'T'+a,end:d+'T'+b},r,window.previewRows?.()||[]);
return reason?['Activity',reason.slice(r.length+3),r,0,'',a,b]:null
}
let current,override,fromDetails=false;
el('booking').onsubmit=e=>{
 e.preventDefault();const d=day.value,a=begin.value,b=finish.value,r=room.value,out=el('result');
 if(b<=a){out.textContent='Choose an end time after the start.';return}
 const hit=match(r,d,a,b);
 if(!hit){out.textContent='Available for this time.';if(fromDetails){el('roomResult').textContent=out.textContent;document.querySelector('[data-detail-location]').value=r;}return}
 out.textContent='';const notify=[...roles.querySelectorAll(':checked')].map(i=>i.value).join(', ');
 if(!notify){out.textContent='Select at least one leadership role under Standing assignments.';return}
 current={label:group.value+' · '+r+' · '+d+' · '+a+'–'+b+' ET',notify,hit};
 el('warning').textContent=hit[0]==='Activity'?r+' overlaps '+hit[1]+' during this time.':hit[2]+' is reserved by '+hit[0]+' / '+hit[1]+' on '+d+' from '+time(hit[5])+' to '+time(hit[6])+'.';
 el('recipients').textContent='Would notify together — '+notify;
 decision.hidden=true;choices.replaceChildren();conflict.showModal();
};
function showChoices(){
 decision.hidden=true;choices.replaceChildren();
 for(const opt of room.options)if(!match(opt.value,day.value,begin.value,finish.value)){
 const btn=document.createElement('button');btn.textContent=opt.value;btn.onclick=()=>{room.value=opt.value;conflict.close();el('booking').requestSubmit()};choices.append(btn)}
}
function panelMode(approved){
 override=approved;choices.replaceChildren();decision.hidden=false;decision.reset();
 el('promptText').textContent=approved?'Who approved it? Use a sample name.':'Why do you need this room?';
 el('confirmLine').hidden=!approved;confirmed.required=approved;
 el('submitChoice').textContent=approved?'Override this date only':'Request help for this date';reason.focus()
}
decision.onsubmit=e=>{
 e.preventDefault();const item=current,note=reason.value.trim(),card=document.createElement('article');
 if(!log.children.length)log.replaceChildren();log.prepend(card);
 function draw(state){
 card.replaceChildren();const title=document.createElement('b');title.textContent=state+' · '+item.label;card.append(title);
 const desc=document.createElement('p');desc.textContent=item.hit[1]+' · '+(overrideAtCreation?'Approved by ':'Reason — ')+note+' · Simulated notice to '+item.notify;card.append(desc);
 for(const action of state==='Pending'?['Approve','Decline']:['Override recorded','Approved'].includes(state)?['Reverse']:[]){
 const btn=document.createElement('button');btn.textContent='Simulate '+action.toLowerCase();btn.onclick=()=>draw(({Approve:'Approved',Decline:'Declined',Reverse:'Reversed'})[action]);card.append(btn)}
 }
 const overrideAtCreation=override;draw(override?'Override recorded':'Pending');conflict.close();if(fromDetails)el('roomResult').textContent=override?'Override recorded for this date.':'Help requested for this date.';else card.scrollIntoView({block:'center'})
}

const details=document.querySelector('[data-edit-dialog]');
function showRoomPage(){
 if(location.hash!=='#rooms')return;
 if(details.open)details.close();
 document.querySelectorAll('.workspace-panel').forEach(p=>p.hidden=p.id!=='roomPage');
 document.querySelectorAll('.workspace-tab').forEach(t=>t.classList.toggle('active',t.id==='roomTab'));
 fromDetails=false;
}
el('roomTab').onclick=()=>{location.hash='rooms';showRoomPage()};
window.addEventListener('hashchange',showRoomPage);showRoomPage();
const input=k=>details.querySelector('[data-detail-'+k+']');
el('checkRoom').onclick=()=>{
 const start=input('start').value,end=input('end').value;
 const value=input('location').value.trim(),org=(input('org').selectedOptions[0]?.textContent||'Ward')+(input('host').value?' · '+input('host').value:'');
 el('roomResult').textContent='';
 if(!value||!start||!end||end<=start||start.slice(0,10)!==end.slice(0,10)){el('roomResult').textContent='Choose a room and times on the same date.';return}
 if(!Array.from(room.options).some(o=>o.value===value))room.add(new Option(value,value));
 if(!Array.from(group.options).some(o=>o.value===org))group.add(new Option(org,org));
 group.value=org;room.value=value;day.value=start.slice(0,10);begin.value=start.slice(11,16);finish.value=end.slice(11,16);
 fromDetails=true;el('booking').requestSubmit()
};
for(const k of ['start','end','location','org'])input(k).addEventListener('input',()=>el('roomResult').textContent='');
el('booking').addEventListener('click',()=>fromDetails=false);

Object.assign(window,{panelMode,showChoices,conflict});