import {plan,parts,active,catalog,summary,nameOf} from './ward-catalog.mjs';
import {checkSchedule,validTime} from './ward-availability.mjs';
import {mapURL} from '../plan-image.mjs';
const node=(tag,txt='',cl='')=>{const n=document.createElement(tag);n.className=cl;n.textContent=txt;return n};
const btn=(txt,fn)=>{const n=node('button',txt);n.type='button';n.onclick=fn;return n};
export function browse({lookup=false,value='',targets=[],rows=[],reason,apply,exception,required=false}){
 const d=node('dialog','','spaces');d.setAttribute('aria-label','Choose rooms');
 document.body.append(d);d.onclose=()=>d.remove();
 const picked=new Set(parts(value)),blocks=new Map();
 const head=node('header'),list=node('div','','spaceList'),foot=node('footer'),note=node('small'),map=node('details');
 head.append(node('h2',lookup?'Room availability':'Choose rooms'),btn(lookup?'Back':'Cancel',()=>d.close()));
 const img=node('img');img.src=mapURL;img.alt='Floor plan with classrooms 102 through 111, chapel, gym and meeting rooms';
 const pan=node('div','','pan');pan.append(img);map.append(node('summary','View building map'),btn('Zoom in / out',()=>img.classList.toggle('zoom')),pan);
 list.append(map);
 const missing=targets.some(r=>!validTime(r));
 const time=targets[0];
 const clock=t=>plan.clock(t.slice(11,16));
 const when=missing?'Choose a date and valid times first.':targets.length>1?'Checking '+targets.length+' activities':time?time.start.slice(0,10)+' · '+(time.is_all_day?'All day':clock(time.start)+' – '+(time.end?clock(time.end):'midnight')+' ET'):'Recurring assignment';
 head.append(node('small',when));
 list.append(node('small','Only rooms listed on known reservations can be checked. Verify the Church calendar before booking.'));
 const refreshers=[];
 for(const x of catalog.items){
  const why=x.disabled?'Unavailable':reason?reason(x.name):targets.map(r=>checkSchedule(r,x.name,rows)).find(Boolean);
  if(why)blocks.set(x.id,why)
 }
 const taken=active.filter(x=>blocks.has(x.id));
 const eligible=taken.filter(x=>!blocks.get(x.id).includes('Church calendar'));
 const prev=[...picked].filter(id=>blocks.has(id));
 for(const id of prev)picked.delete(id);
 if(taken.length){
  const heading=node('h3','Reserved · '+taken.length,'reservedTitle');list.append(heading);
  for(const x of taken){
   const card=node('div','','held');
   card.append(node('strong',x.name),node('small',eligible.includes(x)?'Reserved for this time':'Protected by the Church calendar'));if(!lookup&&exception&&!missing&&eligible.includes(x)){
    const ask=btn('Request exception',()=>{d.close();exception(summary(new Set([...picked,x.id])))});
    ask.setAttribute('aria-label','Request exception for '+x.name);card.append(ask)
   }
   list.append(card)
  }
 }
 list.append(node('h3',missing?'Rooms · time required':'No known conflict · '+(active.length-taken.length)));
 function update(){
  refreshers.forEach(fn=>fn());
  note.textContent=picked.size?summary(picked):prev.length?'Choose a replacement or cancel to keep the original.':'No rooms selected';
  use.disabled=missing||!picked.size&&(required||prev.length>0);
 }
 function choice(title,ids,parent=false){
  if(lookup){if(!parent)list.append(node('p',title));return}
  const label=node('label','',parent?'parent':''),box=node('input');box.type='checkbox';box.setAttribute('aria-label',title);
  const info=node('span',title);label.append(box,info);list.append(label);
  const blocked=ids.some(id=>blocks.has(id));
  box.disabled=blocked||missing;
  if(blocked)info.append(node('small','Full group unavailable. Choose individually below.'));
  box.onchange=()=>{for(const id of ids)box.checked?picked.add(id):picked.delete(id);update()};
  refreshers.push(()=>{const count=ids.filter(id=>picked.has(id)).length;box.checked=count===ids.length;box.indeterminate=count>0&&!box.checked})
 }
 const shown=new Set();
 for(const g of catalog.groups){
  if(g.ids.every(id=>blocks.has(id)))continue;
  choice(g.name,g.ids,true);
  for(const id of g.ids)if(!blocks.has(id)){choice(nameOf(id),[id]);shown.add(id)}
 }
 for(const x of active)if(!shown.has(x.id)&&!blocks.has(x.id))choice(x.name,[x.id]);
 for(const id of picked)if(!active.some(x=>x.id===id)&&!shown.has(id))choice(nameOf(id),[id]);
 const use=btn('Apply rooms',()=>{d.close();apply(summary(picked))});use.className='useRooms';
 if(lookup){foot.append(node('small','Based on the reservations visible to your account. No room has been booked.'));d.append(head,list,foot);d.showModal();return}
 foot.append(note,btn('Clear',()=>{picked.clear();update()}),use);
 if(exception&&eligible.length&&!missing){
  const request=btn('Request an exception',()=>{
   const panel=node('div','','exceptionPanel');
   const select=node('select');select.setAttribute('aria-label','Reserved room to request');
   for(const x of eligible)select.add(new Option(x.name,x.id));
   panel.append(node('strong','Request shared use'),select,node('small','A request does not reserve the room. Church calendar reservations cannot be overridden.'),btn('Back',()=>{panel.remove();request.hidden=false}),btn('Continue',()=>{d.close();exception(summary(new Set([...picked,select.value]))) }));
   request.hidden=true;foot.append(panel);select.focus()
  });request.className='exceptionLink';foot.append(request)
 }else if(taken.length&&!eligible.length)foot.append(node('small','Protected by the Church calendar. Contact the building scheduler.'));
 d.append(head,list,foot);update();d.showModal()
}
export function attach(input,options){
 input.removeAttribute('list');
 const trigger=btn('Choose rooms',()=>{if(input.disabled)return;browse({value:input.value,apply:v=>setRooms(input,v),...options()})});
 trigger.className='browseRooms';input.after(trigger);
 if(input.readOnly)input.onclick=()=>trigger.click();
}
export function setRooms(input,v){
 if(input.tagName==='SELECT'&&![...input.options].some(x=>x.value===v))input.add(new Option(v,v));
 input.value=v;input.title=v;
 input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}))
}

