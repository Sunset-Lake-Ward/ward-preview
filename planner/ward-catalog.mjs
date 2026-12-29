import {HOST_GROUPS} from './activity-report-options.mjs';
const halves=['Gym (Chapel Side)','Gym (Platform Side)'],yw=['Room 105','Room 106','Room 107'];
const original=['Chapel',...halves,'Kitchen',...Array.from({length:10},(_,i)=>'Room '+(102+i)),'Relief Society Room','Primary Room','Platform / Nursery','High Council Room','Parking Lot','Pavilion'];
const groups=[{name:'Entire Gym',ids:halves},{name:'All Young Women rooms',ids:yw}];
export const catalog={items:original.map(name=>({id:name,name,aliases:[]})),groups};
export const norm=x=>String(x||'').trim().toLowerCase().replace(/\s+/g,' ');
const index=new Map();
export const active=catalog.items.filter(x=>!x.disabled);
export const nameOf=id=>catalog.items.find(x=>x.id===id)?.name||id;
function rebuild(){
 index.clear();active.splice(0,active.length,...catalog.items.filter(x=>!x.disabled));
for(const x of catalog.items)for(const alias of [x.name,...x.aliases,...(original.includes(x.id)?[x.id]:[])])index.set(norm(alias),[x.id]);
for(const g of catalog.groups)index.set(norm(g.name),g.ids);
for(const n of ['Gym','Entire Gym','Whole Gym','Cultural Hall'])index.set(norm(n),halves);
for(const n of ['Young Women Room (105–107)','Young Women Room (105-107)','All Young Women rooms','YW Room (105-107)'])index.set(norm(n),yw);
for(const n of ['Platform','Nursery'])index.set(norm(n),['Platform / Nursery']);
for(let i=102;i<=111;i++)index.set(String(i),['Room '+i]);
}
rebuild();
export const parts=value=>[...new Set(String(value||'').split(/[,;\n]+/).flatMap(v=>index.get(norm(v))||[v.trim()]).filter(Boolean))];
export function intersects(a,b){const keys=new Set(parts(a).map(norm));return parts(b).some(id=>keys.has(norm(id)))}
export const summary=set=>[...set].map(nameOf).join(', ');
export const unavailable=v=>parts(v).some(id=>catalog.items.some(x=>x.id===id&&x.disabled));
export const overlaps=(x,r,a,b)=>intersects(x.room,r)&&a<x.end&&b>x.start;
function occurs(x,d){
 if(d<x.from||x.until&&d>x.until)return false;
 const dt=new Date(d+'T12:00:00Z'),n=dt.getUTCDate();
 if(x.mode==='Once')return d===x.from;
 if(x.mode==='Annually')return d.slice(5)===x.from.slice(5);
 if(x.day!==dt.getUTCDay())return false;
 if(x.mode==='Monthly')return x.weeks.includes(Math.ceil(n/7))||x.weeks.includes(6)&&new Date(+dt+604800000).getUTCMonth()!==dt.getUTCMonth();
 if(x.mode==='Alternate')return Math.floor((Date.parse(d)-Date.parse(x.from))/604800000)%2===0;
 return true
}
function pattern(x){const w=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][x.day];return x.mode==='Once'?x.from:x.mode==='Annually'?'Annually · '+x.from.slice(5):(x.mode==='Monthly'?x.weeks.map(i=>['','1st','2nd','3rd','4th','5th','Last'][i]).join(' & '):x.mode==='Alternate'?'Every other':'Every')+' '+w}
function clock(t){let h=+t.slice(0,2);return (h%12||12)+t.slice(2)+(h<12?' AM':' PM')}

export const plan={rules:[],orgs:[],occurs,overlaps,clock,pattern,names(x){const o=plan.orgs.find(y=>y.slug===x.org);return [o?.name||x.org,x.subName||o?.groups[x.sub]||'All']}};
export function configure(settings,os){
 plan.orgs=os.map(o=>({...o,groups:HOST_GROUPS[o.slug]||[]}));
 plan.rules=settings.rules||[];
 if(settings.catalog){Object.assign(catalog,settings.catalog);rebuild()}
}
