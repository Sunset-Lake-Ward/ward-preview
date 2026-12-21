const orgs=['Ward Wide','Young Men','Young Women','Relief Society','Elders Quorum','Primary','Ward Missionaries','Sunday School'].map((name,i)=>({name,slug:i?name.toLowerCase().replaceAll(' ','-'):'ward'}));
const events=[['Community game night',0,'Gym'],['Quorum basketball',1,'Gym','Deacons Quorum'],['Activity Days • Art night',5,'Primary Room','Activity Days 1'],['Family history workshop',2,'Room 104'],['Service project',6,'Pavilion'],['Bread making',3,'Kitchen'],['Youth planning night',1,'Room 102','Teachers Quorum'],['Ward potluck',0,'Gym']].map(([title,n,location,audience_name],i)=>{
const d=new Date();d.setDate(d.getDate()+((3-d.getDay()+7)%7||7)+[0,0,0,7,10,13,14,17][i]);const date=d.toLocaleDateString('sv-SE');
const offset=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',timeZoneName:'shortOffset'}).format(new Date(date+'T23:00Z')).endsWith('GMT-4')?'-04:00':'-05:00';
return {id:i?'event'+i:'night',title,location,auxiliary_slug:orgs[n].slug,audience_name,starts_at:date+'T19:00:00'+offset,ends_at:date+'T20:00:00'+offset,status:'published',visibility:'public',invited_audiences:[]}
});
const announcements=[{title:'Winter service drive',body:'Bring new hats and gloves to the collection table by the gym this Sunday.',auxiliary_slug:'ward'},{title:'Wednesday activities',body:'Check the calendar for this week’s youth activities and room assignments.',auxiliary_slug:'young-men'}];
window.sample={site_members:[{active:true,role:'admin',user_id:'demo'}],auxiliaries:orgs,events,ward_calendar_display:events,announcements};
