const normalize=v=>String(v||'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
// Advisory only. Never delete/merge events or infer a building reservation conflict.
export function possibleDuplicates(candidate,events){
 const name=normalize(candidate.title),date=candidate.start?.slice(0,10);if(!name||!date)return [];
 const words=new Set(name.split(' ').filter(x=>x.length>2));
 return events.filter(e=>{
  if(e===candidate||(candidate.id&&candidate.id===e.id)||candidate.key&&candidate.key===e.key||e.ward_archived_at||['archived','cancelled'].includes(e.status)||e.start?.slice(0,10)!==date)return false;
  const other=normalize(e.title),set=new Set(other.split(' ').filter(x=>x.length>2));const common=[...words].filter(w=>set.has(w)).length;
  if(other===name)return true;
  const overlap=common/Math.max(words.size,set.size,1),sameTime=candidate.start===e.start;
  const sameHost=candidate.auxiliary_slug&&candidate.auxiliary_slug===e.auxiliary_slug;const room=normalize(candidate.location),sameRoom=room&&room===normalize(e.location);
  return common>=2&&overlap>=(sameHost&&sameRoom?.5:.65)&&sameTime;
 }).slice(0,5);
}
