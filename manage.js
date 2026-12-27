import {attach,setRooms} from './picker.mjs?v=reserved12';
import {storage,unavailable,intersects} from './catalog.mjs';
import {directory} from './directory.mjs';
import {rooms} from './meetinghouse-rooms.mjs?v=reserved12';
const $=id=>document.getElementById(id),{rules,orgs,names,pattern,occurs,clock,overlaps}=window.plan;
let editing=null;
const feedback=t=>$('feedback').textContent=t;
function saveGroups(){localStorage.setItem('wardPreviewGroups2',JSON.stringify(orgs));feedback('Saved in this browser.');renderGroups();options()}
function valid(items){return items.every(v=>v&&!/[<>|]/.test(v))&&new Set(items.map(v=>v.toLowerCase())).size===items.length}
function renderGroups(){
 $('groupsList').replaceChildren();
 for(const o of [...orgs].sort((a,b)=>Number(b.slug==='primary')-Number(a.slug==='primary'))){
 const d=document.createElement('details'),summary=document.createElement('summary'),sub=document.createElement('small');summary.textContent=o.name;sub.textContent=o.groups.join(' · ')||'No subgroups';summary.append(sub);d.append(summary);
 const form=document.createElement('form'),grid=document.createElement('div');grid.className='grid';
 function field(title,v){const l=document.createElement('label'),i=document.createElement('input');l.textContent=title;i.value=v;i.maxLength=70;i.required=true;l.append(i);grid.append(l);return i}
 const top=field('Auxiliary name',o.name),inputs=o.groups.map((v,i)=>field('Subgroup '+(i+1),v));
 const add=document.createElement('button');add.type='button';add.textContent='+ Add subgroup';add.onclick=()=>{const i=field('Subgroup '+(inputs.length+1),'');inputs.push(i);i.focus()};
 const save=document.createElement('button');save.className='primary';save.textContent='Save names';const err=document.createElement('p');form.append(grid,add,save,err);d.append(form);$('groupsList').append(d);
 form.onsubmit=e=>{e.preventDefault();const n=top.value.trim(),g=inputs.map(i=>i.value.trim());if(!valid(g)||!valid(orgs.map(x=>x===o?n:x.name))){err.textContent='Enter distinct names without angle brackets or vertical bars.';return}o.name=n;o.groups=g;saveGroups()}
 }}
$('addOrg').onsubmit=e=>{e.preventDefault();const name=$('newName').value.trim();if(!valid([...orgs.map(o=>o.name),name])){feedback('Choose a unique auxiliary name.');return}orgs.push({name,slug:crypto.randomUUID(),groups:[]});$('newName').value='';saveGroups()};
function options(){const old=$('org').value;$('org').replaceChildren(...orgs.map(o=>new Option(o.name,o.slug)));$('org').value=old||'primary';subs()}
function subs(){const o=orgs.find(x=>x.slug===$('org').value);$('sub').replaceChildren(new Option('Whole organization','-1'),...o.groups.map((g,i)=>new Option(g,i)))}
$('org').onchange=subs;
directory($('directory'));
$('directoryBtn').onclick=()=>location.hash='directory';
function collision(x){
 for(const r of rules.filter(r=>r.id!==editing&&overlaps(r,x.room,x.start,x.end))){
  const start=Date.parse(r.from>x.from?r.from:x.from);
  for(let i=0;i<366*9;i++){const d=new Date(start+i*86400000).toISOString().slice(0,10);if(r.until&&d>r.until||x.until&&d>x.until)break;if(occurs(x,d)&&occurs(r,d))return 'Conflict on '+d+' with '+names(r).join(' / ')}
 }
 const events=window.sample.events.map(e=>({...e,start:e.starts_at.slice(0,16),end:e.ends_at.slice(0,16)})).concat(window.plan.protectedEvent);
 for(const e of events)if(intersects(e.location,x.room)&&occurs(x,e.start.slice(0,10))&&e.start.slice(11)<x.end&&e.end.slice(11)>x.start&&!(e.auxiliary_slug===x.org&&(x.sub===-1||e.audience_name===names(x)[1])))return 'Conflict with '+e.title+' on '+e.start.slice(0,10);
 return ''
}
attach($('space'),()=>({required:true,reason:room=>{const x=draft();return x.from&&collision({...x,room})}}));
for(const [i,d] of ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].entries())$('day').add(new Option(d,i));
['1st','2nd','3rd','4th','5th','Last'].forEach((v,i)=>$('weeks').insertAdjacentHTML('beforeend','<label><input type=checkbox value="'+(i+1)+'"> '+v+'</label>'));
function draft(){const x={id:editing||crypto.randomUUID()};for(const k of ['org','sub','day','mode','from','until','start','end'])x[k]=$(k).value;x.room=$('space').value;x.sub=+x.sub;x.day=+x.day;x.weeks=[...$('weeks').querySelectorAll(':checked')].map(i=>+i.value);if(x.mode==='Once')x.until='';return x}
function upcoming(x,limit=4){const dates=[];for(let i=0;i<366*9&&dates.length<limit&&x.from;i++){const d=new Date(Date.parse(x.from)+i*86400000).toISOString().slice(0,10);if(x.until&&d>x.until)break;if(occurs(x,d))dates.push(d)}return dates}
function refresh(){const x=draft();$('weeks').hidden=x.mode!=='Monthly';$('dayLabel').hidden=['Once','Annually'].includes(x.mode);$('untilLabel').hidden=x.mode==='Once';$('fromText').textContent=x.mode==='Once'?'Date':'Starting on';$('error').textContent='';
 const dates=upcoming(x,x.mode==='Once'?1:4);$('dates').textContent=dates.length?'First dates · '+dates.map(d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',{timeZone:'UTC',weekday:'short',month:'short',day:'numeric',year:'numeric'})).join(' · '):'Choose a week and a valid date range.'}
function edit(x){editing=x?.id??null;$('title').textContent=x?'Edit room assignment':'Assign a room';$('cancel').hidden=!x;
 $('org').value=x?.org||'primary';subs();$('sub').value=x?.sub??0;$('day').value=x?.day??3;$('space').value=x?.room||'Primary Room';$('mode').value=x?.mode||'Monthly';$('start').value=x?.start||'19:00';$('end').value=x?.end||'20:00';$('from').value=x?.from||new Date().toLocaleDateString('sv-SE');$('until').value=x?.until||'';
 $('weeks').querySelectorAll('input').forEach(i=>i.checked=(x?.weeks||[1,3]).includes(+i.value));refresh()}
function store(){localStorage.setItem('wardPreviewRooms2',JSON.stringify(rules));renderRules()}
function renderRules(){$('list').replaceChildren();for(const x of rules){
 const a=document.createElement('article');a.innerHTML='<div><strong></strong><small></small><small></small></div><div><button>Edit</button><button>Remove</button></div>';
 a.querySelector('strong').textContent=names(x).join(' / ')+' · '+x.room;a.querySelector('small').textContent=pattern(x)+' · '+clock(x.start)+' – '+clock(x.end);a.querySelectorAll('small')[1].textContent=x.mode==='Once'?'One time':'From '+x.from+(x.until?' through '+x.until:'');
 a.querySelector('button').onclick=()=>{edit(x);$('title').scrollIntoView()};a.querySelectorAll('button')[1].onclick=()=>{if(confirm('Remove this sample assignment?')){rules.splice(rules.indexOf(x),1);store();if(editing===x.id)edit()}};$('list').append(a)}}
$('assignment').oninput=refresh;$('assignment').onchange=refresh;$('cancel').onclick=()=>edit();
$('assignment').onsubmit=e=>{e.preventDefault();const x=draft();if(x.end<=x.start||!upcoming(x,1).length){$('error').textContent='Check the date range, selected weeks and end time.';return}
const problem=unavailable(x.room)?'Choose active rooms.':collision(x);if(problem){$('error').textContent=problem;return}
if(editing)rules[rules.findIndex(r=>r.id===editing)]=x;else rules.push(x);store();edit();feedback('Saved in this browser.');$('list').scrollIntoView()};
function switchPanel(){const dir=location.hash==='#directory';$('directory').hidden=!dir;$('directoryBtn').classList.toggle('active',dir);const room=location.hash==='#assign';$('groupsPanel').hidden=room||dir;$('roomsPanel').hidden=!room;$('roomsBtn').classList.toggle('active',room);$('groupsBtn').classList.toggle('active',!room&&!dir);renderRules();refresh()}
$('groupsBtn').onclick=()=>location.hash='groups';$('roomsBtn').onclick=()=>location.hash='assign';window.onhashchange=switchPanel;
$('reset').onclick=()=>{if(confirm('Reset all sample groups and rooms in this browser?')){localStorage.removeItem(storage);localStorage.removeItem('wardPreviewGroups2');localStorage.removeItem('wardPreviewRooms2');location.reload()}};
renderGroups();options();edit();switchPanel()
