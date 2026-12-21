const $=id=>document.getElementById(id),orgs=window.plan.orgs;
const roles=['Auxiliary Editor','Page Manager','Ward Publisher','Site Administrator'];
const key='previewAccess6',features=['Welcome music','Find Your People','Signups','Sunday bulletin','Participate'];
const seed={people:['Avery','Jordan','Riley','Casey','Taylor'].map((name,i)=>({name,mail:name.toLowerCase()+'@example.org',role:roles[[3,0,0,2,1][i]],org:['ward','primary','young-men','ward','young-women'][i],group:-1,active:i!==4,notify:true,approve:i===0,page:'Announcements'})),settings:features.map(name=>({name,show:true}))};
let data=JSON.parse(localStorage.getItem(key)||'null')||seed,base=structuredClone(data),tab='people',hidden=[],sort=1;
const fields={people:['Leader','Demo email','Role','Organization','Subgroup','Active','Room notices','Approve exceptions','Assigned page'],settings:['Homepage section','Show on preview home']};
for(const o of orgs)$('filter').add(new Option(o.name,o.slug));
const dirty=()=>JSON.stringify(data)!==JSON.stringify(base);
function sync(){const d=dirty();$('save').disabled=$('undo').disabled=!d;$('notice').textContent=d?'Unsaved changes':''}
function render(){
 const thead=document.querySelector('thead'),body=document.querySelector('tbody');thead.replaceChildren();body.replaceChildren();const h=thead.insertRow();
 const cols=fields[tab],visible=cols.map((_,i)=>i).filter(i=>!hidden.includes(i));
 function button(parent,label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b}
 const restore=$('restore');restore.replaceChildren();
 const show=i=>{hidden=hidden.filter(x=>x!==i);render()};
 if(hidden.length)button(restore,'Show all columns',()=>{hidden=[];render()});
 for(const i of hidden)button(restore,'Show '+cols[i],()=>show(i));
 for(const i of visible){const th=document.createElement('th');th.textContent=cols[i];h.append(th);
 button(th,'▾',()=>{const m=$('menu');m.replaceChildren();const item=(label,fn)=>button(m,label,()=>{m.close();fn()});if(i)item('Hide '+cols[i],()=>{hidden.push(i);render()});else item('Sort names '+(sort===1?'Z–A':'A–Z'),()=>{sort*=-1;render()});for(const j of hidden)item('Show '+cols[j],()=>show(j));item('Show all columns',()=>{hidden=[];render()});item('Cancel',()=>{});m.showModal()}).setAttribute('aria-label',cols[i]+' column options')}
 for(const row of [...data[tab]].sort((a,b)=>sort*a.name.localeCompare(b.name))){
 if(tab==='people'&&(!$('query').value.trim()?false:!(row.name+' '+row.mail).toLowerCase().includes($('query').value.trim().toLowerCase())))continue;
 if(tab==='people'&&$('filter').value&&row.org!==$('filter').value)continue;
 const tr=body.insertRow(),mark=()=>tr.classList.toggle('changed',JSON.stringify(row)!==JSON.stringify(base[tab][data[tab].indexOf(row)]));mark();
 for(const i of visible){
 const cell=tr.insertCell(),field=(tab==='people'?['name','mail','role','org','group','active','notify','approve','page']:['name','show'])[i];
 if(field==='mail'||tab==='settings'&&!i){cell.textContent=row[field];continue}
 const choices={role:roles,org:orgs.map(o=>[o.slug,o.name]),group:[[-1,'Whole organization'],...(orgs.find(o=>o.slug===row.org)?.groups||[]).map((s,i)=>[i,s])],page:['Announcements','Activities','Music','Bulletin']}[field];
 if(field==='page'&&row.role!=='Page Manager'){cell.textContent='—';continue}
 const input=document.createElement(choices?'select':'input');input.setAttribute('aria-label',cols[i]+' · '+row.name);
 if(choices){for(const x of choices)input.add(Array.isArray(x)?new Option(x[1],x[0]):new Option(x,x));input.value=row[field]}
 else if(field==='name'){input.value=row.name;input.maxLength=45}
 else{input.type='checkbox';input.checked=row[field]}
 input.oninput=()=>{row[field]=input.type==='checkbox'?input.checked:field==='group'?+input.value:input.value;if(field==='org')row.group=-1;mark();sync()};
 if(['role','org'].includes(field))input.onchange=render;
 cell.append(input)
 }}
 if(!body.rows.length){const c=body.insertRow().insertCell();c.colSpan=visible.length;c.textContent='No matching leaders.'}
 sync()
}
for(const t of ['people','settings'])$(t).onclick=()=>{tab=t;hidden=[];$('tools').hidden=t!=='people';$('tools').style.display=t==='people'?'flex':'none';for(const x of ['people','settings'])$(x).classList.toggle('active',x===t);render()};
$('filter').onchange=$('query').oninput=render;
$('add').onclick=()=>{const n=data.people.length+1;data.people.push({...seed.people[1],name:'Sample '+n,mail:'sample'+n+'@example.org',org:$('filter').value||'ward',active:true,approve:false,role:roles[0],group:-1});$('query').value='';render();const el=[...document.querySelectorAll('td:first-child input')].find(i=>i.value==='Sample '+n);el?.select()};
$('undo').onclick=()=>{data=structuredClone(base);render()};
$('save').onclick=()=>{if(data.people.some(x=>!x.name.trim())){$('notice').textContent='Each sample leader needs a name.';return}if(!data.people.some(x=>x.active&&x.role===roles[3])){$('notice').textContent='Keep an active sample administrator.';return}localStorage.setItem(key,JSON.stringify(data));base=structuredClone(data);render();$('notice').textContent='Saved in this browser.'};
render();
