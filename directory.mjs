import {catalog,storage,norm,parts} from './catalog.mjs';
import {mapURL} from './plan-image.mjs';
export function directory(root){
 const data=structuredClone(catalog),items=data.items,groups=data.groups;
 const el=(p,t,v='')=>{const n=document.createElement(t);n.textContent=v;p.append(n);return n};
 const button=(p,t,fn)=>{const b=el(p,'button',t);b.type='button';b.onclick=fn;return b};
 const field=(p,obj,title)=>{const input=el(p,'input');input.value=obj.name;input.maxLength=60;input.setAttribute('aria-label',title);input.oninput=()=>obj.name=input.value.trim();return input};
 el(root,'h1','Manage Rooms');el(root,'p','Sample changes stay in this browser. The gym and Young Women room combinations are fixed to protect existing reservations. Add shortcuts below for other combinations.');
 const map=el(root,'details');el(map,'summary','View building map');const img=el(map,'img');img.src=mapURL;img.alt='Meetinghouse floor plan';img.style.width='100%';
 const list=el(root,'div');
 function draw(){
  list.replaceChildren();
  items.forEach((x,i)=>{
   const row=el(list,'article');
   field(row,x,'Room '+(i+1)+' name');
   for(const [icon,delta] of [['↑',-1],['↓',1]]){
    const b=button(row,icon,()=>{items.splice(i,1);items.splice(i+delta,0,x);draw()});b.disabled=!items[i+delta];b.title='Move '+x.name+(delta<0?' up':' down')
   }
   button(row,x.disabled?'Enable':'Disable',()=>{x.disabled=!x.disabled;draw()})
  });
  button(list,'+ Add room',()=>{items.push({name:'',id:crypto.randomUUID(),aliases:[]});draw();list.querySelector('article:last-of-type input').focus()});
  el(list,'h2','Room groups');
  groups.forEach((g,i)=>{
   if(i<2){el(list,'p',g.name+' · '+g.ids.map(id=>items.find(x=>x.id===id).name).join(', '));return}
   const box=el(list,'details');box.open=true;el(box,'summary',g.name||'New room group');
   field(box,g,'Group name');button(box,'Remove group',()=>{groups.splice(i,1);draw()});
   el(box,'br');
   for(const x of items){
    const label=el(box,'label'),cb=el(label,'input');cb.type='checkbox';cb.checked=g.ids.includes(x.id);
    cb.onchange=()=>{g.ids=cb.checked?[...g.ids,x.id]:g.ids.filter(id=>id!==x.id)};
    label.append(x.name)
   }
  });
  button(list,'+ Add group',()=>{groups.push({name:'',ids:[]});draw();list.querySelector('details:last-of-type input').focus()})
 }
 draw();
 const msg=el(root,'p');msg.setAttribute('role','status');
 button(root,'Save room directory',()=>{
  const used=new Set(['ward building','gym','whole gym','cultural hall','nursery','platform','young women room (105–107)','young women room (105-107)','yw room (105-107)']);
  for(const x of [...items,...groups]){
   const key=norm(x.name);
   if(!key||used.has(key)||/[,;]|^\d+$/.test(key)){msg.textContent='Use unique names without commas, semicolons or number-only labels. Check '+x.name;return}
   used.add(key);
   if(x.ids&&x.ids.length<2){msg.textContent='Select at least two rooms for '+x.name;return}
  }
  for(const x of items){
   const old=catalog.items.find(v=>v.id===x.id);
   if(old&&norm(old.name)!==norm(x.name))x.aliases.push(old.name);
   x.aliases=x.aliases.filter(a=>norm(a)!==norm(x.name));
   if(x.aliases.some(a=>used.has(norm(a)))){msg.textContent='A previous room name is still used in reservations. Please choose a different name.';return}
  }
  localStorage.setItem(storage,JSON.stringify(data));sessionStorage.setItem('roomsUpdated','yes');location.reload()
 }).className='primary';
 if(sessionStorage.getItem('roomsUpdated')){msg.textContent='Room directory saved.';sessionStorage.removeItem('roomsUpdated')}
}
