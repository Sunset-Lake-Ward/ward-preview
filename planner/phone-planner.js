(()=>{
 const dashboard=document.querySelector('#dashboardCard');
 if(!dashboard)return;
 const setup=()=>{
 const panel=dashboard.querySelector('#activityReportPanel'),nav=dashboard.querySelector('.workspace-tabs');
 if(!panel||!nav)return false;
 const bar=panel.querySelector('.activity-toolbar');
 const style=document.createElement('style');
 style.textContent=`
 .mobilePlannerButton{display:none!important}
 @media screen and (max-width:700px){
 #dashboardCard:has(#activityReportPanel:not([hidden])){padding:10px!important;width:calc(100% - 12px)!important;max-width:100%!important;box-sizing:border-box}
 #dashboardCard:has(#activityReportPanel:not([hidden]))>.eyebrow,
 #activityReportPanel .activity-report-help{display:none!important}
 #dashboardCard:has(#activityReportPanel:not([hidden]))>.preview-note{font-size:12px;line-height:1.3;margin:0 0 5px}
 #dashboardCard .mobilePlannerButton{display:inline-flex!important;align-items:center;justify-content:center;gap:6px;min-height:42px;padding:6px 10px;border:1px solid #afc7cc;border-radius:9px;background:white;color:#113448;font:600 14px system-ui;cursor:pointer;width:auto}
 #dashboardCard .mobilePlannerButton[aria-expanded=true]{background:#e1f1ef;border-color:#508883}
 #dashboardCard .mobilePlannerButton:after{content:'▾'}
 #dashboardCard .mobilePlannerButton[aria-expanded=true]:after{content:'▴'}
 #dashboardCard:has(#activityReportPanel[hidden]) .mobilePlannerButton{display:none!important}
 #dashboardCard:has(#activityReportPanel:not([hidden])):not(.phoneNavOpen) .workspace-tabs,
 #activityReportPanel:not(.phoneMoreOpen) .activity-toolbar>label:not(:has([data-org])),
 #activityReportPanel:not(.phoneMoreOpen) :is([data-add],[data-sync-review],[data-review],[data-pattern],[data-print],[data-archive-checked],.calendar-key),
 #activityReportPanel:not(.phoneMoreOpen)>.manager-heading+p{display:none!important}
 #activityReportPanel .manager-heading{margin:6px 0!important;display:flex;align-items:center;justify-content:space-between;gap:6px}
 #activityReportPanel .manager-heading h2{font-size:20px;margin:0}
 #activityReportPanel .activity-toolbar{display:flex!important;flex-wrap:wrap;gap:6px!important;margin:6px 0!important}
 #activityReportPanel .activity-toolbar>label:has([data-org]){order:-3;flex:1 1 100%;width:100%;min-width:0}
 #activityReportPanel .activity-toolbar [data-org]{width:100%;font-size:16px;min-height:42px}
 #activityReportPanel .activity-toolbar :is([data-new],.mobilePlannerButton){order:-2;flex:1 1 42%;min-width:0;width:auto;min-height:44px}
 #activityReportPanel [data-status]{font-size:13px;margin:5px 0}
 #activityReportPanel [data-access-note]{font-size:12px}
 #dashboardCard:has(#activityReportPanel:not([hidden])) .workspace-tabs{margin:5px 0}
 }`;
 document.head.append(style);
 function toggle(owner,cls,title){
 const b=document.createElement('button');b.type='button';b.className='mobilePlannerButton';b.textContent=title;
 const set=open=>{owner.classList.toggle(cls,open);b.setAttribute('aria-expanded',String(open))};
 set(false);b.onclick=()=>set(!owner.classList.contains(cls));return {b,set}
 }
 const menu=toggle(dashboard,'phoneNavOpen','Leadership menu');
 nav.before(menu.b);
 nav.addEventListener('click',e=>{if(e.target.closest('button,a')&&!e.target.closest('[data-more-tools]'))menu.set(false)});
 const more=toggle(panel,'phoneMoreOpen','Filters & tools');
 bar.append(more.b);
 const update=()=>{
 const fields=Array.from(bar.querySelectorAll('[data-from],[data-to],[data-search]'));
 const count=fields.filter(x=>x.value).length;
 more.b.textContent='Filters & tools'+(count?' ('+count+')':'');
 };
 bar.addEventListener('input',update);bar.addEventListener('change',update);
 const note=dashboard.querySelector(':scope > .preview-note');
 if(note){const full=note.textContent,mq=matchMedia('(max-width:700px)');const refresh=()=>note.textContent=mq.matches?'Sample activities · Changes reset on reload':full;mq.addEventListener('change',refresh);refresh()}
 return true
 };
 if(!setup()){const observer=new MutationObserver(()=>{if(setup())observer.disconnect()});observer.observe(dashboard,{childList:true,subtree:true})}
})();