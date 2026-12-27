import {parts,active,catalog,summary,nameOf} from './catalog.mjs';
import {checkSchedule,validTime} from './availability.mjs?v=rooms10';
import {mapURL} from './plan-image.mjs';
const node=(tag,txt='',cl='')=>{const n=document.createElement(tag);n.className=cl;n.textContent=txt;return n};
const btn=(txt,fn)=>{const n=node('button',txt);n.type='button';n.onclick=fn;return n};
export function browse({value='',targets=[],rows=[],reason,apply,exception,required=false}){
 const d=node('dialog','','spaces');d.setAttribute('aria-label','Choose rooms');
 document.body.append(d);d.onclose=()=>d.remove();
 const picked=new Set(parts(value)),blocks=new Map();
 const head=node('header'),list=node('div','','spaceList'),foot=node('footer'),note=node('small'),map=node('details');
 head.append(node('h2','Choose rooms'),btn('Cancel',()=>d.close()));
 const img=node('img');img.src=mapURL;img.alt='Floor plan with classrooms 102 through 111, chapel, gym and meeting rooms';
 const pan=node('div','','pan');pan.append(img);map.append(node('summary','View building map'),btn('Zoom in / out',()=>img.classList.toggle('zoom')),pan);
 list.append(map);
 const missing=targets.some(r=>!validTime(r));
 list.append(node('small',missing?'Set a date and time to check availability. Conflicts are checked again on save.':targets.length>1?'Available across '+targets.length+' activities.':'Select one or more rooms. A group selects all its rooms.'));
 const refreshers=[];
 for(const x of catalog.items){
  const why=x.disabled?'Unavailable':reason?reason(x.name):targets.map(r=>checkSchedule(r,x.name,rows)).find(Boolean);
  if(why)blocks.set(x.id,why)
 }
 function update(){
  refreshers.forEach(fn=>fn());
  const bad=[...picked].filter(id=>blocks.has(id));
  note.textContent=bad.length?'Remove unavailable rooms to continue.':picked.size?summary(picked):'No rooms selected';
  use.disabled=!!bad.length||required&&!picked.size;
 }
 function choice(title,ids,parent=false){
  const label=node('label','',parent?'parent':''),box=node('input');box.type='checkbox';box.setAttribute('aria-label',title);
  const info=node('span',title);label.append(box,info);list.append(label);
  const blocked=ids.some(id=>blocks.has(id));
  if(blocked){
   label.classList.add('taken');
   const why=blocks.get(ids[0])||'';
   info.append(node('small',parent?'Partly or fully unavailable':why.replace(title+' · ','')));
   if(!parent&&exception&&!why.includes('Church calendar')&&why!=='Unavailable'){
    const request=btn('Request exception',e=>{e.preventDefault();d.close();exception(summary(new Set([...picked,ids[0]])))});
    info.append(request)
   }
  }
  box.onchange=()=>{for(const id of ids)box.checked?picked.add(id):picked.delete(id);update()};
  refreshers.push(()=>{const count=ids.filter(id=>picked.has(id)).length;box.checked=count===ids.length;box.indeterminate=count>0&&!box.checked;box.disabled=blocked&&!box.checked})
 }
 const shown=new Set();
 for(const g of catalog.groups){
  choice(g.name,g.ids,true);
  for(const id of g.ids){choice(nameOf(id),[id]);shown.add(id)}
 }
 list.append(node('h3','Other spaces'));
 for(const x of active)if(!shown.has(x.id))choice(x.name,[x.id]);
 for(const id of picked)if(!active.some(x=>x.id===id)&&!shown.has(id))choice(nameOf(id),[id]);
 const use=btn('Apply rooms',()=>{d.close();apply(summary(picked))});use.className='useRooms';
 foot.append(note,btn('Clear',()=>{picked.clear();update()}),use);d.append(head,list,foot);update();d.showModal()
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
