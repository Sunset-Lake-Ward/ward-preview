const orgs=['Ward Wide','Young Men','Young Women','Relief Society','Elders Quorum','Primary','Ward Missionaries','Sunday School'].map((name,i)=>({name,slug:i?name.toLowerCase().replaceAll(' ','-'):'ward'}));
const events=[['Community game night',0,'Gym'],['Quorum basketball',1,'Gym','Deacons Quorum'],['Activity Days • Art night',5,'Primary Room','Activity Days 1'],['Family history workshop',2,'Room 104'],['Service project',6,'Pavilion'],['Bread making',3,'Kitchen'],['Youth planning night',1,'Room 108','Teachers Quorum'],['Ward potluck',0,'Gym']].map(([title,n,location,audience_name],i)=>{
const d=new Date();d.setDate(d.getDate()+((3-d.getDay()+7)%7||7)+[0,0,0,7,10,13,14,17][i]);const date=d.toLocaleDateString('sv-SE');
const offset=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',timeZoneName:'shortOffset'}).format(new Date(date+'T23:00Z')).endsWith('GMT-4')?'-04:00':'-05:00';
return {id:i?'event'+i:'night',title,location,auxiliary_slug:orgs[n].slug,audience_name,starts_at:date+'T19:00:00'+offset,ends_at:date+'T20:00:00'+offset,status:i===4||i===6?'submitted':'published',visibility:'public',invited_audiences:[]}
});
const announcements=[{title:'Winter service drive',body:'Bring new hats and gloves to the collection table by the gym this Sunday.',auxiliary_slug:'ward'},{title:'Wednesday activities',body:'Check the calendar for this week’s youth activities and room assignments.',auxiliary_slug:'young-men'}];
window.sample={site_members:[{active:true,role:'admin',user_id:'demo'}],auxiliaries:orgs,events,ward_calendar_display:events,announcements};
(()=>{
const defaults={ward:['Activities Committee','Single Activities','Young Single Adult'],primary:['Activity Days 1','Activity Days 2','Activity Days 3'],'young-men':['Deacons Quorum','Teachers Quorum','Priests Quorum'],'young-women':['Builders of Faith','Messengers of Hope','Gatherers of Light']};
const initial=orgs.map(o=>({...o,name:o.slug==='ward'?'Ward-Wide':o.name,groups:defaults[o.slug]||[]}));
const saved=JSON.parse(localStorage.getItem('wardPreviewGroups2')||'null')||initial;
orgs.splice(0,orgs.length,...saved);
for(const ev of events)if(ev.audience_name)ev.audience_name=orgs.find(o=>o.slug===ev.auxiliary_slug).groups[defaults[ev.auxiliary_slug].indexOf(ev.audience_name)];
const seeds=[['young-men',0,'Gym',3,[]],['primary',0,'Primary Room',3,[1,3]],['primary',1,'Room 104',3,[1,3]],['relief-society',-1,'Relief Society Room',0,[2,4]]].map(([org,sub,room,day,weeks],id)=>({id:String(id),org,sub,room,day,weeks,start:day?'19:00':'11:00',end:day?'20:00':'12:00',from:'2026-01-01',until:'',mode:weeks.length?'Monthly':'Weekly'}));
const rules=JSON.parse(localStorage.getItem('wardPreviewRooms2')||'null')||seeds;
if(!localStorage.getItem('wardPlanner13')){
 if(!rules.some(x=>x.org==='young-men'&&x.sub===2))rules.push({id:'priests-example',org:'young-men',sub:2,room:'Room 102',day:3,weeks:[2],start:'19:00',end:'20:00',from:'2026-12-28',until:'',mode:'Monthly'});
 localStorage.setItem('wardPreviewRooms2',JSON.stringify(rules));
 localStorage.setItem('wardPlanner13','1');
}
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
function names(x){const o=orgs.find(o=>o.slug===x.org);return [o.name,o.groups[x.sub]||'All']}
function pattern(x){const w=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][x.day];return x.mode==='Once'?x.from:x.mode==='Annually'?'Annually · '+x.from.slice(5):(x.mode==='Monthly'?x.weeks.map(i=>['','1st','2nd','3rd','4th','5th','Last'][i]).join(' & '):x.mode==='Alternate'?'Every other':'Every')+' '+w}
function overlaps(x,r,a,b){return (x.room===r||x.room==='Gym'&&r.startsWith('Gym (')||r==='Gym'&&x.room.startsWith('Gym ('))&&a<x.end&&b>x.start}
function clock(t){let h=+t.slice(0,2);return (h%12||12)+t.slice(2)+(h<12?' AM':' PM')}
window.plan={protectedEvent:{key:"church-demo",source_name:"church-calendar",title:"Stake meeting",location:"Room 103",start:events[0].starts_at.slice(0,16),end:events[0].ends_at.slice(0,16)},rules,occurs,names,pattern,overlaps,clock,orgs};
})();
