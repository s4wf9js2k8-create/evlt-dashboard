let evltDashboardState=null,evltDashboardDraft=null,evltDashboardBase=0,evltDashboardSaving=false,evltDashboardListener=null;
function evltDashboardConfiguration(){return EVLTDashboardModel.normal(evltDashboardState?.config);}
function evltModuleEnabled(key){return !EVLTDashboardModel.modules.includes(key)||evltDashboardConfiguration().modules[key]===true;}
function evltWidgetEnabled(key){const c=evltDashboardConfiguration();return c.widgets[key]!==false&&({outstandingTasks:'actions',volunteerHours:'calendar',runningTrains:'maintenance'}[key]?evltModuleEnabled({outstandingTasks:'actions',volunteerHours:'calendar',runningTrains:'maintenance'}[key]):true);}
function evltAttachDashboardConfiguration(){
 if(evltDashboardListener)database.ref('EVLT_DASHBOARD_CONFIGURATION/current').off('value',evltDashboardListener);
 evltDashboardState=null;
 evltDashboardListener=snapshot=>{evltDashboardState=snapshot.val();if(currentUser){if(!evltModuleEnabled(currentView))currentView='dashboard';renderSidebar();if(currentView==='dashboard')renderDashboard();if(currentView==='settings')renderDashboardWidgetSettings();}};
 database.ref('EVLT_DASHBOARD_CONFIGURATION/current').on('value',evltDashboardListener,()=>{evltToast('Dashboard configuration unavailable; using the last loaded configuration or Full mode.','error');});
}
function evltDashboardDirty(){return evltDashboardDraft&&JSON.stringify(evltDashboardDraft)!==JSON.stringify(evltDashboardConfiguration());}
function evltDashboardMode(mode){if(!currentUser?.isSystemAdmin||evltDashboardSaving)return;if(mode==='custom'){evltDashboardDraft=evltDashboardDraft||evltDashboardConfiguration();evltDashboardDraft.mode='custom';}else evltDashboardDraft=EVLTDashboardModel.preset(mode);renderDashboardWidgetSettings();}
function evltDashboardToggle(group,key,value){if(!currentUser?.isSystemAdmin||evltDashboardSaving)return;evltDashboardDraft=evltDashboardDraft||evltDashboardConfiguration();evltDashboardDraft[group][key]=value;evltDashboardDraft.mode='custom';renderDashboardWidgetSettings();}
function evltDashboardDiscard(){if(evltDashboardSaving)return;evltDashboardDraft=null;renderDashboardWidgetSettings();}
function renderDashboardWidgetSettings(){
 const el=document.getElementById('dashboardWidgetSettings');if(!el||!currentUser?.isSystemAdmin)return;
 if(!evltDashboardDraft){evltDashboardBase=evltDashboardState?.revision||0;}
 const c=evltDashboardDraft||evltDashboardConfiguration();
 const labels={trackWalk:'Track Walk',testRun:'Test Run',outstandingTasks:'Outstanding Tasks (Your day)',upcomingEvents:'Upcoming Events (Your day)'};
 const row=(group,key,label)=>`<label style="display:flex;gap:.65rem;padding:.45rem 0"><input type="checkbox" ${c[group][key]?'checked':''} ${key==='dashboard'||evltDashboardSaving?'disabled':''} onchange="evltDashboardToggle('${group}','${key}',this.checked)">${escapeHtml(label)}${key==='dashboard'?' (essential)':''}</label>`;
 el.innerHTML=`<label>Mode <select aria-label="Dashboard mode" onchange="evltDashboardMode(this.value)" ${evltDashboardSaving?'disabled':''}>${['simple','full','custom'].map(m=>`<option value="${m}" ${c.mode===m?'selected':''}>${m[0].toUpperCase()+m.slice(1)}</option>`).join('')}</select></label><p role="status">${evltDashboardDirty()?'Unsaved changes':'Saved configuration'} · ${Object.values(c.modules).filter(Boolean).length} modules · ${Object.values(c.widgets).filter(Boolean).length} widgets enabled</p><h4>Modules</h4>${EVLTDashboardModel.modules.map(k=>row('modules',k,(ALL_PAGES.find(p=>p.key===k)||{label:'Help & Tutorials'}).label)).join('')}<p>Account, authentication and authorised administration settings are always retained.</p><h4>Home widgets</h4>${EVLTDashboardModel.widgets.map(k=>row('widgets',k,labels[k]||DASHBOARD_WIDGETS.find(w=>w.key===k)?.label||k)).join('')}<p>Child widgets require their parent section. Track Walk must pass before Test Run. Upcoming Events uses shared Calendar data; turning off Events & Bookings only hides its workspace.</p><h4>Widget order</h4>${(c.order||getDashboardConfig().order).map((key,index)=>`<div style="display:flex;gap:.5rem;align-items:center;margin:.35rem 0"><span style="flex:1">${escapeHtml(DASHBOARD_WIDGETS.find(w=>w.key===key).label)}</span><button class="btn btn-secondary btn-sm" aria-label="Move ${key} up" onclick="moveDashboardWidget('${key}',-1)" ${index===0?'disabled':''}>↑</button><button class="btn btn-secondary btn-sm" aria-label="Move ${key} down" onclick="moveDashboardWidget('${key}',1)" ${index===6?'disabled':''}>↓</button></div>`).join('')}<h4>Navigation preview</h4><p>${ALL_PAGES.filter(p=>c.modules[p.key]).map(p=>escapeHtml(c.mode==='simple'?({dashboard:'Home',calendar:'Calendar',actions:'Tasks',maintenance:'Fleet'}[p.key]||p.label):p.label)).join(' · ')}${c.modules.help?' · Help & Tutorials':''} · Account / authorised Settings</p><div style="display:flex;flex-wrap:wrap;gap:.5rem"><button class="btn btn-primary btn-sm" onclick="evltDashboardSave()" ${!evltDashboardDirty()||evltDashboardSaving?'disabled':''}>Save configuration</button><button class="btn btn-secondary btn-sm" onclick="evltDashboardDiscard()" ${evltDashboardSaving?'disabled':''}>Discard unsaved changes</button><button class="btn btn-secondary btn-sm" onclick="evltDashboardMode('simple')">Reset to Simple</button><button class="btn btn-secondary btn-sm" onclick="evltDashboardMode('full')">Reset to Full</button><button class="btn btn-secondary btn-sm" onclick="evltDashboardHistory()">Configuration history</button></div><div id="dashboardConfigurationHistory"></div>`;
}
// Call the existing callable protocol directly, as the permissions editor does.
// The compat SDK otherwise requests an optional FCM token and registers a root SW.
async function evltCallDashboardSave(data){
 if(!navigator.onLine)throw new Error('You are offline. Reconnect and save again. Your changes have been kept.');
 if(!auth?.currentUser)throw new Error('Sign in again before saving.');
 const token=await auth.currentUser.getIdToken();
 const response=await fetch('https://europe-west1-'+firebaseConfig.projectId+'.cloudfunctions.net/saveDashboardConfiguration',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({data})});
 const body=await response.json();
 if(!response.ok||body.error||body.result?.saved!==true||!body.result.current)throw new Error(body.error?.message||'The save could not be confirmed. Your changes have been kept.');
 return body.result;
}
async function evltDashboardSave(){
 if(!currentUser?.isSystemAdmin||evltDashboardSaving||!evltDashboardDirty()||!confirm('Apply this dashboard configuration to all EVLT users? Existing data and permissions will be retained.'))return;
 const config=structuredClone(evltDashboardDraft);evltDashboardSaving=true;renderDashboardWidgetSettings();
 try{const result=await evltCallDashboardSave({config,expectedRevision:evltDashboardBase});evltDashboardState=result.current;evltDashboardDraft=null;evltToast('Dashboard configuration saved.');renderSidebar();}catch(e){evltToast(e.message||'Save failed; your changes are retained.','error');}finally{evltDashboardSaving=false;renderDashboardWidgetSettings();}
}
async function evltDashboardHistory(){
 if(!currentUser?.isSystemAdmin)return;try{const rows=(await database.ref('EVLT_DASHBOARD_CONFIGURATION/history').orderByKey().limitToLast(30).once('value')).val()||{};const el=document.getElementById('dashboardConfigurationHistory');if(!el)return;el.innerHTML=Object.entries(rows).reverse().map(([id,r])=>`<p>${escapeHtml(new Date(r.at).toLocaleString())} · ${escapeHtml(r.email||r.uid)} · ${escapeHtml(r.next.mode)} <button class="btn btn-secondary btn-sm" data-restore="${id}">Restore previous</button></p>`).join('')||'<p>No configuration changes recorded.</p>';el.querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>{if(evltDashboardSaving)return;evltDashboardBase=evltDashboardState?.revision||0;evltDashboardDraft=EVLTDashboardModel.normal(rows[b.dataset.restore].previous);renderDashboardWidgetSettings();});}catch(e){evltToast(e.message,'error');}
}
function evltApplyDashboardParts(){
 document.querySelectorAll('[data-dashboard-module]').forEach(el=>{if(!evltModuleEnabled(el.dataset.dashboardModule)){el.hidden=true;el.style.display='none';}});
 document.querySelectorAll('[data-dashboard-part]').forEach(el=>{el.hidden=!evltWidgetEnabled(el.dataset.dashboardPart);});
 document.querySelectorAll('[data-dashboard-widget]').forEach(el=>{const key=el.dataset.dashboardWidget;if(!evltWidgetEnabled(key)||key==='dailyChecks'&&!evltWidgetEnabled('trackWalk')&&!evltWidgetEnabled('testRun')){el.hidden=true;el.style.display='none';}});
 const grid=document.querySelector('.evlt-day-grid');if(grid&&[...grid.children].filter(el=>!el.hidden).length===1)grid.style.gridTemplateColumns='1fr';
 // Existing shortcuts also appear in composite widgets; remove only disabled destinations.
 document.querySelectorAll('#content [onclick]').forEach(el=>{const match=el.getAttribute('onclick').match(/navigate\(['"]([^'"]+)['"]\)/);if(match&&!evltModuleEnabled(match[1])){el.hidden=true;el.style.display='none';}});
}
window.addEventListener('beforeunload',e=>{if(evltDashboardDirty()){e.preventDefault();e.returnValue='';}});

function evltDashboardPageLabel(page){return evltDashboardConfiguration().mode==='simple'?({dashboard:'Home',calendar:'Calendar',actions:'Tasks',maintenance:'Fleet'}[page.key]||page.label):page.label;}

function moveDashboardWidget(key,offset){if(!currentUser?.isSystemAdmin||evltDashboardSaving)return;evltDashboardDraft=evltDashboardDraft||evltDashboardConfiguration();const order=[...(evltDashboardDraft.order||getDashboardConfig().order)],index=order.indexOf(key),target=index+offset;if(index<0||target<0||target>=order.length)return;[order[index],order[target]]=[order[target],order[index]];evltDashboardDraft.order=order;evltDashboardDraft.mode='custom';renderDashboardWidgetSettings();}
