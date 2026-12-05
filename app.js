"use strict";
{
const STAGES=["Saved","Applied","Screening","Interviewing","Offer","Rejected","Withdrawn"];
const ACTIVE=["Applied","Screening","Interviewing","Offer"];
const THEMES=[
  {id:"biz",name:"Business skills",desc:"Exposure to customers, sales, strategy, finance or operations",q:"Building business skills (customers, sales, strategy, finance)"},
  {id:"tech",name:"Technical skills",desc:"Hands-on work with code, data, tools or systems you can reuse anywhere",q:"Building a technical stack (code, data, tools, systems)"},
  {id:"pay",name:"Compensation",desc:"Base, bonus, equity and benefits at or above your target",q:"Being paid well"},
  {id:"time",name:"Time & balance",desc:"Reasonable hours, real time off, flexibility to have a life outside work",q:"Having time for life outside work"},
  {id:"own",name:"Path to ownership",desc:"Learn how a business runs end to end, build a network, equity or entrepreneurial culture",q:"Moving toward owning a business someday"},
  {id:"mentor",name:"Mentorship & learning",desc:"Strong managers, mentors and training that speed up your growth",q:"Mentorship and learning from strong people"},
  {id:"variety",name:"Breadth of work",desc:"Wear many hats, rotate across teams, see different parts of the company",q:"Variety: wearing many hats instead of one narrow task"},
  {id:"mission",name:"Company & mission",desc:"Product, industry and values you believe in",q:"Believing in the company's mission"},
  {id:"stable",name:"Stability",desc:"Financially healthy company, low layoff risk",q:"Job security and a stable company"},
  {id:"flex",name:"Work mode & location",desc:"Remote, hybrid or onsite the way you want, a commute you can live with",q:"Working remotely or in a location I prefer"}];
const theme=id=>THEMES.find(t=>t.id===id);
const crit=(id,weight)=>({id,name:theme(id).name,desc:theme(id).desc,weight});
const DEFAULT_GOALS={summary:"Become well rounded across business and tech, earn well, keep time for my life, and build toward owning a business.",titles:"",salary:"",mode:"",locations:"",setup:false,
 criteria:[crit("biz",5),crit("tech",5),crit("pay",4),crit("time",4),crit("own",4),crit("mentor",3),crit("variety",3)],
 dealbreakers:["Below my minimum salary","Regular long hours or weekends"]};
let goals=structuredClone(DEFAULT_GOALS), jobs=[], db=null, local=false, filter=null, editing=null, draft=null;
const $=s=>document.querySelector(s);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const parseDay=s=>{const[y,m,d]=String(s).split("-").map(Number);return new Date(y,m-1,d)};
const fmtDay=s=>s?parseDay(s).toLocaleDateString(undefined,{month:"short",day:"numeric"}):"";
const num=v=>{const n=Number(String(v??"").replace(/[^0-9.]/g,""));return n>0?n:0};
const money=n=>n>=1000?"$"+Math.round(n/1000)+"k":"$"+n;
function normGoals(g){const d=structuredClone(DEFAULT_GOALS);if(!g||typeof g!=="object")return d;
  for(const k of ["summary","titles","salary","mode","locations","stage","minSalary"])if(typeof g[k]==="string")d[k]=g[k];
  d.setup=g.setup===true;
  if(Array.isArray(g.criteria))d.criteria=g.criteria.filter(c=>c&&c.id&&c.name).map(c=>({id:String(c.id),name:String(c.name),desc:String(c.desc||""),weight:Math.min(5,Math.max(1,Math.round(+c.weight)||3))}));
  if(Array.isArray(g.dealbreakers))d.dealbreakers=g.dealbreakers.filter(x=>typeof x==="string"&&x.trim());
  return d}
const LKEY="job-tracker:v1";
function persistLocal(){if(!local)return;try{localStorage.setItem(LKEY,JSON.stringify({goals,jobs}))}catch{setBanner("Your browser blocked saving. Changes will be lost when you leave.")}}
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);

function score(j){
  if((j.flags||[]).length) return {pct:0,letter:"F",cls:"gF",db:true};
  let w=0,s=0;
  for(const c of goals.criteria){const r=(j.ratings||{})[c.id];if(r>=1&&r<=5){w+=c.weight;s+=c.weight*(r-1)/4}}
  if(!w) return {pct:null,letter:"–",cls:"gN"};
  const pct=Math.round(s/w*100);
  const letter=pct>=85?"A":pct>=70?"B":pct>=55?"C":pct>=40?"D":"F";
  return {pct,letter,cls:"g"+letter};
}
function gradeBox(sc){return `<div class="grade ${sc.cls}"><div><b>${sc.letter}</b><small>${sc.db?"deal-<br>breaker":sc.pct==null?"unrated":sc.pct}</small></div></div>`}

function setBanner(t){const b=$("#banner");b.textContent=t||"";b.hidden=!t}

function renderScale(){
  const counts=Object.fromEntries(STAGES.map(s=>[s,0]));jobs.forEach(j=>counts[j.status]=(counts[j.status]||0)+1);
  $("#scale").innerHTML=STAGES.map(s=>`<button type="button" class="stage${filter===s?" on":""}" data-s="${s}" aria-pressed="${filter===s}"><span class="n">${counts[s]}</span><span class="l">${s}</span></button>`).join("");
  const applied=jobs.filter(j=>j.status!=="Saved");
  const responded=applied.filter(j=>["Screening","Interviewing","Offer"].includes(j.status)||(j.history||[]).some(h=>["Screening","Interviewing","Offer"].includes(h.s)));
  const graded=jobs.map(score).filter(s=>s.pct!=null);
  const avg=graded.length?Math.round(graded.reduce((a,s)=>a+s.pct,0)/graded.length):null;
  const active=jobs.filter(j=>ACTIVE.includes(j.status)).length;
  $("#kpis").innerHTML=`<span><b>${jobs.length}</b> tracked</span><span><b>${active}</b> active</span><span><b>${applied.length?Math.round(responded.length/applied.length*100)+"%":"–"}</b> response rate</span><span><b>${avg??"–"}</b> average grade score</span>${filter?`<span><a href="#applications" id="clr" style="color:var(--acc2)">Show all stages</a></span>`:""}`;
}
function renderList(){
  const q=$("#q").value.trim().toLowerCase(), sort=$("#sort").value, tgt=num(goals.salary);
  let rows=jobs.filter(j=>(!filter||j.status===filter)&&(!q||[j.company,j.role,j.notes,j.location,j.contact].join(" ").toLowerCase().includes(q)));
  const key={date:j=>j.applied||j.created||"",updated:j=>j.updated||"",grade:j=>{const s=score(j);return s.pct==null?-1:s.pct},company:j=>(j.company||"").toLowerCase()}[sort];
  rows.sort((a,b)=>{const x=key(a),y=key(b);return sort==="company"?(x<y?-1:x>y?1:0):(x<y?1:x>y?-1:0)});
  if(!rows.length){$("#list").innerHTML=`<div class="empty">${jobs.length?"No applications match.":"No applications yet. Add the first role you've applied to, or one you're eyeing, with “+ Add application”."}</div>`;return}
  $("#list").innerHTML=rows.map(j=>{
    const sc=score(j), hi=num(j.salHi)||num(j.salLo), lo=num(j.salLo);
    const chips=[j.location&&`<span class="chip">${esc(j.location)}</span>`,j.mode&&`<span class="chip">${esc(j.mode)}</span>`,
      (lo||hi)&&`<span class="chip">${lo&&hi&&lo!==hi?money(lo)+"–"+money(hi):money(hi||lo)}</span>`,
      tgt&&hi&&hi<tgt&&`<span class="chip bad">Below target pay</span>`,
      ...(j.flags||[]).map(f=>`<span class="chip bad">${esc(f)}</span>`),
      j.next&&`<span class="chip">Next: ${esc(j.next)}</span>`].filter(Boolean).join("");
    const days=j.applied?Math.round((parseDay(today())-parseDay(j.applied))/864e5):null;
    return `<div class="row" tabindex="0" data-id="${esc(j.id)}">${gradeBox(sc)}
      <div><div class="co">${esc(j.company)}</div><div class="ro">${esc(j.role)}</div>${chips?`<div class="chips">${chips}</div>`:""}</div>
      <div class="st"><select data-id="${esc(j.id)}" aria-label="Status">${STAGES.map(s=>`<option${s===j.status?" selected":""}>${s}</option>`).join("")}</select></div>
      <div class="when">${j.applied?`Applied ${fmtDay(j.applied)}<br>${days===0?"today":days+"d ago"}`:"Not applied"}</div></div>`}).join("");
}
function render(){renderScale();renderList();if(typeof showDemo==="function")showDemo();const g=goals.summary?.trim();$("#sub").textContent=g?"Aiming for: "+g:"Log every application, move it through the pipeline, and grade each role against your goals."}

/* ---------- saving ---------- */
async function saveJob(j){
  j=normJob({...j,updated:new Date().toISOString()});if(!j)return;
  const i=jobs.findIndex(x=>x.id===j.id); if(i<0)jobs.push(j); else jobs[i]=j; render();
  if(!db) return persistLocal();
  try{await db.collection("jobs").doc(j.id).set(j)}catch(e){setBanner(e?.code==="quota_exceeded"?"Storage is full. Delete some old applications to add more.":"Couldn't save that change. Check your connection and try again.")}
}
async function deleteJob(id){
  jobs=jobs.filter(j=>j.id!==id);render();persistLocal();
  if(db) try{await db.collection("jobs").doc(id).delete()}catch(e){setBanner("Couldn't delete that application. Try again.")}
}
function setStatus(j,s){if(j.status===s)return;const n={...j,status:s,history:[...(j.history||[]),{s,d:today()}]};if(s==="Applied"&&!n.applied)n.applied=today();saveJob(n)}

/* ---------- dialog ---------- */
const form=$("#form"), dlg=$("#dlg");
$("#fStatus").innerHTML=STAGES.map(s=>`<option>${s}</option>`).join("");
function renderRates(){
  $("#fRates").innerHTML=goals.criteria.map(c=>`<div class="rate"><div><div class="nm">${esc(c.name)} <span class="ds">· weight ${c.weight}</span></div><div class="ds">${esc(c.desc)}</div>${draft.reasons[c.id]?`<div class="why">${esc(draft.reasons[c.id])}</div>`:""}</div>
    <div class="seg" role="group" aria-label="${esc(c.name)} rating">${[1,2,3,4,5].map(n=>`<button type="button" data-c="${esc(c.id)}" data-n="${n}" class="${draft.ratings[c.id]===n?"on":""}" aria-pressed="${draft.ratings[c.id]===n}">${n}</button>`).join("")}</div></div>`).join("");
  $("#fDbs").innerHTML=goals.dealbreakers.length?`<div class="ds" style="font-size:14px;color:var(--mute)">Dealbreakers</div>`+goals.dealbreakers.map((d,i)=>`<label class="cb"><input type="checkbox" data-db="${i}"${draft.flags.includes(d)?" checked":""}> ${esc(d)}</label>`).join(""):"";
  const sc=score(draft);
  $("#fLive").innerHTML=gradeBox(sc)+`<div>${sc.db?"A dealbreaker is ticked, so this role grades F.":sc.pct==null?"Rate a few criteria to see the grade.":`Scores <b>${sc.pct}</b> out of 100 against your goals.`}</div>`;
}
function openForm(j){
  editing=j?.id||null;
  draft={ratings:{...(j?.ratings||{})},flags:[...(j?.flags||[])],reasons:{...(j?.aiReasons||{})},summary:j?.aiSummary||""};
  form.reset();
  const v=j||{status:"Applied",applied:today()};
  for(const el of form.elements) if(el.name&&el.name in v) el.value=v[el.name]??"";
  if(!j){form.status.value="Applied";form.applied.value=today()}
  $("#fTitle").textContent=j?"Edit application":"Add application";
  $("#delBtn").hidden=!j;$("#confirmDel").hidden=true;
  $("#fHist").textContent=j?.history?.length?"History: "+j.history.map(h=>h.s+" "+fmtDay(h.d)).join(" → "):"";
  $("#aiMsg").textContent="";showAiOut();aiButton();
  renderRates();dlg.showModal();
}
$("#fRates").addEventListener("click",e=>{const b=e.target.closest("button[data-c]");if(!b)return;const c=b.dataset.c,n=+b.dataset.n;if(draft.ratings[c]===n)delete draft.ratings[c];else draft.ratings[c]=n;renderRates()});
$("#fDbs").addEventListener("change",e=>{const i=e.target.dataset.db;if(i==null)return;const d=goals.dealbreakers[i];draft.flags=e.target.checked?[...draft.flags,d]:draft.flags.filter(f=>f!==d);renderRates()});
form.addEventListener("submit",e=>{
  e.preventDefault();
  const f=Object.fromEntries(new FormData(form));
  if(!f.company.trim()||!f.role.trim())return;
  const old=jobs.find(j=>j.id===editing);
  const j={...(old||{id:uid(),created:new Date().toISOString(),history:[]}),...f,ratings:draft.ratings,flags:draft.flags.filter(x=>goals.dealbreakers.includes(x)),aiReasons:draft.reasons,aiSummary:draft.summary};
  if(!old||old.status!==j.status)j.history=[...(j.history||[]),{s:j.status,d:today()}];
  if(j.url&&!/^https:\/\//i.test(j.url))j.url="";
  saveJob(j);dlg.close();
});
$("#cancelBtn").onclick=()=>dlg.close();
$("#delBtn").onclick=()=>{$("#confirmDel").hidden=false};
$("#noDel").onclick=()=>{$("#confirmDel").hidden=true};
$("#yesDel").onclick=()=>{deleteJob(editing);dlg.close()};

/* ---------- list events ---------- */
$("#addBtn").onclick=()=>openForm(null);
$("#scale").addEventListener("click",e=>{const b=e.target.closest(".stage");if(!b)return;filter=filter===b.dataset.s?null:b.dataset.s;render()});
$("#kpis").addEventListener("click",e=>{if(e.target.id==="clr"){e.preventDefault();filter=null;render()}});
$("#list").addEventListener("change",e=>{const s=e.target.closest("select[data-id]");if(!s)return;const j=jobs.find(x=>x.id===s.dataset.id);if(j)setStatus(j,s.value)});
$("#list").addEventListener("click",e=>{if(e.target.closest("select"))return;const r=e.target.closest(".row");if(r)openForm(jobs.find(j=>j.id===r.dataset.id))});
$("#list").addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.classList.contains("row"))openForm(jobs.find(j=>j.id===e.target.dataset.id))});
$("#q").addEventListener("input",renderList);$("#sort").addEventListener("change",renderList);

/* ---------- goals view ---------- */
let gDraft=null;
function renderGoals(){
  gDraft=structuredClone(goals);
  $("#gSummary").value=gDraft.summary||"";$("#gTitles").value=gDraft.titles||"";$("#gSalary").value=gDraft.salary||"";$("#gMode").value=gDraft.mode||"";$("#gLoc").value=gDraft.locations||"";
  drawCrits();drawDbs();
}
function drawCrits(){$("#crits").innerHTML=gDraft.criteria.map((c,i)=>`<div class="crit"><input data-i="${i}" data-k="name" value="${esc(c.name)}" aria-label="Criterion name" placeholder="Name"><input class="cd" data-i="${i}" data-k="desc" value="${esc(c.desc)}" aria-label="What a 5 looks like" placeholder="What a 5 looks like"><select data-i="${i}" data-k="weight" aria-label="Weight">${[1,2,3,4,5].map(n=>`<option value="${n}"${c.weight===n?" selected":""}>Weight ${n}</option>`).join("")}</select><button type="button" class="x" data-rm="${i}" aria-label="Remove criterion">✕</button></div>`).join("")}
function drawDbs(){$("#dbs").innerHTML=gDraft.dealbreakers.map((d,i)=>`<div class="db"><input data-d="${i}" value="${esc(d)}" aria-label="Dealbreaker"><button type="button" class="x" data-rmd="${i}" aria-label="Remove dealbreaker">✕</button></div>`).join("")}
$("#crits").addEventListener("input",e=>{const i=e.target.dataset.i;if(i==null)return;const k=e.target.dataset.k;gDraft.criteria[i][k]=k==="weight"?+e.target.value:e.target.value});
$("#crits").addEventListener("click",e=>{const i=e.target.dataset.rm;if(i==null)return;gDraft.criteria.splice(i,1);drawCrits()});
$("#dbs").addEventListener("input",e=>{const i=e.target.dataset.d;if(i!=null)gDraft.dealbreakers[i]=e.target.value});
$("#dbs").addEventListener("click",e=>{const i=e.target.dataset.rmd;if(i==null)return;gDraft.dealbreakers.splice(i,1);drawDbs()});
$("#addCrit").onclick=()=>{gDraft.criteria.push({id:uid(),name:"",weight:3,desc:""});drawCrits();$("#crits .crit:last-child input").focus()};
$("#addDb").onclick=()=>{gDraft.dealbreakers.push("");drawDbs();$("#dbs .db:last-child input").focus()};
async function commitGoals(next){
  const old=goals.dealbreakers;
  const renamed={};old.forEach((d,i)=>{if(next.dealbreakers[i]&&next.dealbreakers[i]!==d&&!next.dealbreakers.includes(d))renamed[d]=next.dealbreakers[i]});
  goals=normGoals(next);renderGoals();render();persistLocal();showSetup();
  if(db){try{await db.doc("config/goals").set(goals)}catch(e){setBanner("Couldn't save your goals. Try again.")}}
  for(const j of jobs){if((j.flags||[]).some(f=>renamed[f]))await saveJob({...j,flags:j.flags.map(f=>renamed[f]||f)})}
}
$("#saveGoals").onclick=async()=>{
  gDraft.summary=$("#gSummary").value.trim();gDraft.titles=$("#gTitles").value.trim();gDraft.salary=$("#gSalary").value.trim();gDraft.mode=$("#gMode").value;gDraft.locations=$("#gLoc").value.trim();
  gDraft.criteria=gDraft.criteria.filter(c=>c.name.trim());gDraft.dealbreakers=gDraft.dealbreakers.map(s=>s.trim()).filter(Boolean);gDraft.setup=true;
  await commitGoals(gDraft);
  $("#gMsg").textContent="Saved.";setTimeout(()=>$("#gMsg").textContent="",2500);
};


/* ---------- goal questionnaire ---------- */
const IMP=["Not important","Nice to have","Matters","Important","Must have"];
const EXTRA_DB=["Regular long hours or weekends","No clear path to learn or grow","Commission-only pay","Heavy travel","Narrow, repetitive work with no exposure to the business"];
let wa=null, ws=0, ready=false;
const STEPS=[
 {t:"Where are you in your career?",r:()=>`<p class="sub">This tunes how much learning and mentorship count.</p><div class="opts" data-k="stage">${["Early career","Mid career","Senior","Changing careers"].map(o=>`<button type="button" data-v="${o}" class="${wa.stage===o?"on":""}">${o}</button>`).join("")}</div>`},
 {t:"How much does each of these matter to you?",r:()=>`<p class="sub">Anything marked “Not important” is left out of your grades.</p>`+THEMES.map(t=>`<div class="imp"><div>${esc(t.q)}</div><div class="seg" data-imp="${t.id}">${[1,2,3,4,5].map(n=>`<button type="button" data-n="${n}" class="${wa.imp[t.id]===n?"on":""}" title="${IMP[n-1]}">${n===1?"No":n===5?"Must":n}</button>`).join("")}</div></div>`).join("")+`<p class="sub" style="font-size:13px">No = not important, 2 = nice to have, 3 = matters, 4 = important, Must = must have.</p>`},
 {t:"What about pay?",r:()=>`<div class="grid2"><label>Target base salary<input id="wSal" inputmode="numeric" value="${esc(wa.salary)}" placeholder="e.g. 85000"></label><label>Lowest you'd accept (optional)<input id="wMin" inputmode="numeric" value="${esc(wa.minSalary)}" placeholder="e.g. 65000"></label></div><p class="sub">Jobs below your target get flagged. A minimum becomes a dealbreaker.</p>`},
 {t:"Where and how do you want to work?",r:()=>`<label>Preferred work mode</label><div class="opts" data-k="mode">${["Remote","Hybrid","Onsite","No preference"].map(o=>`<button type="button" data-v="${o}" class="${wa.mode===o?"on":""}">${o}</button>`).join("")}</div><label style="margin-top:12px">Preferred locations<input id="wLoc" value="${esc(wa.locations)}" placeholder="e.g. Chicago, Remote US"></label><label class="cb" style="margin-top:8px"><input type="checkbox" id="wReloc"${wa.noReloc?" checked":""}> I won't relocate for a job</label>`},
 {t:"Where do you want this to lead?",r:()=>`<label>In a few years I want to…<textarea id="wSum" placeholder="e.g. Be well rounded across business and tech, then start my own company">${esc(wa.summary)}</textarea></label><label>Titles you're considering (optional)<input id="wTitles" value="${esc(wa.titles)}" placeholder="e.g. Business analyst, Solutions engineer, Product ops"></label><p class="sub">Not sure yet? That's fine. Leave titles blank and let the criteria do the work.</p>`},
 {t:"Anything that rules a job out?",r:()=>EXTRA_DB.map(d=>`<label class="cb"><input type="checkbox" data-xdb="${esc(d)}"${wa.dbs.includes(d)?" checked":""}> ${esc(d)}</label>`).join("")+`<label style="margin-top:8px">Other dealbreakers, one per line<textarea id="wOther">${esc(wa.other)}</textarea></label>`},
 {t:"Here's your grading setup",r:()=>{const g=buildGoals();return `<p class="sub">Save to use it. You can fine-tune names, weights and dealbreakers on the Goals tab anytime.</p>`+g.criteria.map(c=>`<div class="imp"><div><b>${esc(c.name)}</b><div class="sub" style="font-size:13px;margin:0">${esc(c.desc)}</div></div><span class="chip">Weight ${c.weight}</span></div>`).join("")+(g.dealbreakers.length?`<p style="margin:12px 0 4px"><b>Dealbreakers</b></p>`+g.dealbreakers.map(d=>`<span class="chip bad" style="display:inline-block;margin:0 6px 6px 0">${esc(d)}</span>`).join(""):"")}}
];
function wizInit(){
  const imp={};THEMES.forEach(t=>{const c=goals.criteria.find(c=>c.id===t.id);imp[t.id]=c?c.weight:1});
  const minDb=goals.dealbreakers.find(d=>/^Paid below \$/.test(d));
  wa={stage:goals.stage||"",imp,salary:goals.salary||"",minSalary:goals.minSalary||"",mode:goals.mode||"",locations:goals.locations||"",
    noReloc:goals.dealbreakers.includes("Requires relocation"),summary:goals.summary||"",titles:goals.titles||"",
    dbs:goals.dealbreakers.filter(d=>EXTRA_DB.includes(d)),other:goals.dealbreakers.filter(d=>!EXTRA_DB.includes(d)&&d!=="Requires relocation"&&d!=="Below my minimum salary"&&d!==minDb).join("\n")};
}
function wizRead(){
  const v=id=>{const e=document.getElementById(id);return e?e.value.trim():null};
  if(v("wSal")!=null){wa.salary=v("wSal");wa.minSalary=v("wMin")}
  if(v("wLoc")!=null){wa.locations=v("wLoc");wa.noReloc=$("#wReloc").checked}
  if(v("wSum")!=null){wa.summary=v("wSum");wa.titles=v("wTitles")}
  if(v("wOther")!=null){wa.other=v("wOther");wa.dbs=[...document.querySelectorAll("[data-xdb]:checked")].map(e=>e.dataset.xdb)}
}
function buildGoals(){
  const early=wa.stage==="Early career"||wa.stage==="Changing careers";
  const criteria=THEMES.filter(t=>wa.imp[t.id]>1).map(t=>{let w=wa.imp[t.id];if(early&&(t.id==="mentor"||t.id==="variety"))w=Math.min(5,w+1);return crit(t.id,w)}).sort((a,b)=>b.weight-a.weight);
  const min=num(wa.minSalary);
  const dealbreakers=[...(min?["Paid below $"+min.toLocaleString()]:[]),...(wa.noReloc?["Requires relocation"]:[]),...wa.dbs,...wa.other.split("\n").map(s=>s.trim()).filter(Boolean)];
  return {summary:wa.summary,titles:wa.titles,salary:wa.salary,minSalary:wa.minSalary,mode:wa.mode==="No preference"?"":wa.mode,locations:wa.locations,stage:wa.stage,setup:true,criteria,dealbreakers:[...new Set(dealbreakers)]};
}
function wizDraw(){
  $("#wStep").textContent=`Question ${Math.min(ws+1,STEPS.length-1)} of ${STEPS.length-1}`;if(ws===STEPS.length-1)$("#wStep").textContent="Review";
  $("#wBody").innerHTML=`<h2>${STEPS[ws].t}</h2>`+STEPS[ws].r();
  $("#wBack").style.visibility=ws?"visible":"hidden";$("#wNext").textContent=ws===STEPS.length-1?"Save my goals":"Next";
}
function openWiz(){wizInit();ws=0;wizDraw();$("#wiz").showModal()}
$("#wBody").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
  const o=b.closest(".opts");if(o){wa[o.dataset.k]=b.dataset.v;o.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));return}
  const s=b.closest("[data-imp]");if(s){wa.imp[s.dataset.imp]=+b.dataset.n;s.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b))}});
$("#wBack").onclick=()=>{wizRead();ws=Math.max(0,ws-1);wizDraw()};
$("#wCancel").onclick=()=>$("#wiz").close();
$("#wform").addEventListener("submit",async e=>{e.preventDefault();wizRead();
  if(ws<STEPS.length-1){ws++;wizDraw();$("#wiz").scrollTop=0;return}
  const g=buildGoals();if(!g.criteria.length){ws=1;wizDraw();return}
  await commitGoals(g);$("#wiz").close();location.hash="#goals";
});
$("#wizGo").onclick=openWiz;$("#setupGo").onclick=openWiz;
$("#setupLater").onclick=()=>{$("#setupCard").hidden=true;try{sessionStorage.setItem("jt-later","1")}catch{}};
function showSetup(){if(!ready)return;let later=false;try{later=!!sessionStorage.getItem("jt-later")}catch{}$("#setupCard").hidden=goals.setup||later||location.hash==="#goals"||(local&&jobs.some(j=>j.sample))}


/* ---------- AI grading ---------- */
const MODEL="claude-opus-5-5", KEYK="job-tracker:apikey";
let sampler=null; // set when running inside Claude (no key needed)
let memKey="";
const savedKey=()=>{try{return localStorage.getItem(KEYK)||""}catch{return ""}};
const getKey=()=>memKey||savedKey();
const aiReady=()=>!!sampler||!!getKey();
function aiButton(){const b=$("#aiBtn");b.disabled=false;b.textContent=aiReady()?"Grade with AI":"Set up AI grading";}
function showAiOut(){const o=$("#aiOut");o.hidden=!draft.summary;o.textContent=draft.summary?"AI summary: "+draft.summary:""}
function aiPrompt(posting){
  const crit=goals.criteria.map(c=>({id:c.id,name:c.name,what_a_5_looks_like:c.desc,weight:c.weight}));
  return `You are helping a job seeker decide how well a job posting fits their own career goals. Be candid and specific, and base every judgement on the posting text. Where the posting is silent, infer cautiously from the kind of company and role, and say so in the reason. Use score 0 only when there is nothing at all to go on.

Their goals:
${JSON.stringify({aim:goals.summary,career_stage:goals.stage||"",titles_considering:goals.titles,target_base_salary:goals.salary,minimum_salary:goals.minSalary||"",preferred_work_mode:goals.mode,preferred_locations:goals.locations},null,1)}

Rate the role 1-5 on each criterion (5 = fully meets "what_a_5_looks_like"):
${JSON.stringify(crit,null,1)}

Their dealbreakers. List one only if the posting clearly triggers it, using the exact text:
${JSON.stringify(goals.dealbreakers)}

Also pull out company, role title, location, work mode (Remote, Hybrid, Onsite, or empty), and annual base salary low and high in whole dollars (0 if not stated). Write a summary of 2-3 sentences: the strongest reason to pursue it, the biggest risk against their goals, and one question to ask in an interview. Keep each reason under 25 words.

<job_posting>
${posting}
</job_posting>`;
}
function aiSchema(){return {type:"object",additionalProperties:false,required:["company","role","location","mode","salLo","salHi","ratings","dealbreakers","summary"],properties:{
  company:{type:"string"},role:{type:"string"},location:{type:"string"},mode:{type:"string",enum:["Remote","Hybrid","Onsite",""]},
  salLo:{type:"integer"},salHi:{type:"integer"},summary:{type:"string"},
  dealbreakers:{type:"array",items:{type:"string"}},
  ratings:{type:"array",items:{type:"object",additionalProperties:false,required:["id","score","reason"],properties:{id:{type:"string",enum:goals.criteria.map(c=>c.id)},score:{type:"integer"},reason:{type:"string"}}}}}}}
async function callApi(prompt){
  let r;
  try{r=await fetch("https://api.anthropic.com/v1/messages",{method:"POST",headers:{"content-type":"application/json","x-api-key":getKey(),"anthropic-version":"2026-10-21","anthropic-beta":"server-side-fallback-2026-07-01","anthropic-dangerous-direct-browser-access":"true"},
    body:JSON.stringify({model:MODEL,max_tokens:16000,fallbacks:"default",output_config:{effort:"medium",format:{type:"json_schema",schema:aiSchema()}},messages:[{role:"user",content:prompt}]})})}
  catch{throw new Error("Couldn't reach the Claude API. Check your connection.")}
  const d=await r.json().catch(()=>({}));
  if(r.status===401)throw new Error("That API key was rejected. Check it on the Goals tab.");
  if(r.status===429)throw new Error("Rate limited by the API. Wait a minute and try again.");
  if(!r.ok)throw new Error(d?.error?.message||("The API returned an error ("+r.status+")."));
  if(d.stop_reason==="refusal")throw new Error("Claude declined to grade this posting.");
  if(d.stop_reason==="max_tokens")throw new Error("The answer was cut off. Try a shorter posting.");
  const t=(d.content||[]).find(b=>b.type==="text");
  return JSON.parse(t.text);
}
async function callSampler(prompt){
  const ids=goals.criteria.map(c=>c.id).join(", ");
  return await sampler.json(prompt+`\n\nReply with only a JSON object with keys: company, role, location, mode, salLo, salHi, summary, dealbreakers (array of strings), ratings (array of {id, score, reason}) where id is one of: ${ids}.`);
}
function applyAi(res){
  const str=v=>typeof v==="string"?v.trim().slice(0,400):"";
  const fill=(n,v)=>{if(v&&!String(form[n].value).trim())form[n].value=v};
  fill("company",str(res.company));fill("role",str(res.role));fill("location",str(res.location));
  if(["Remote","Hybrid","Onsite"].includes(res.mode))fill("mode",res.mode);
  const lo=Math.round(+res.salLo)||0,hi=Math.round(+res.salHi)||0;if(lo>0)fill("salLo",String(lo));if(hi>0)fill("salHi",String(hi));
  const ids=new Set(goals.criteria.map(c=>c.id));draft.reasons={};
  for(const r of Array.isArray(res.ratings)?res.ratings:[]){if(!ids.has(r?.id))continue;const n=Math.round(+r.score);if(n>=1&&n<=5)draft.ratings[r.id]=n;else delete draft.ratings[r.id];draft.reasons[r.id]=str(r.reason)}
  draft.flags=(Array.isArray(res.dealbreakers)?res.dealbreakers:[]).filter(x=>goals.dealbreakers.includes(x));
  draft.summary=str(res.summary);showAiOut();renderRates();
}
$("#aiBtn").onclick=async()=>{
  if(!aiReady()){dlg.close();location.hash="#goals";setTimeout(()=>$("#aiSet").scrollIntoView({behavior:"smooth"}),50);return}
  const posting=$("#fPosting").value.trim();
  if(posting.length<80){$("#aiMsg").textContent="Paste the job posting first (at least a few sentences).";return}
  const b=$("#aiBtn");b.disabled=true;b.textContent="Grading…";$("#aiMsg").textContent="Usually takes 10–30 seconds.";
  try{const res=sampler?await callSampler(aiPrompt(posting.slice(0,60000))):await callApi(aiPrompt(posting.slice(0,60000)));applyAi(res);$("#aiMsg").textContent="Done. Check the ratings below, adjust anything, then save."}
  catch(e){$("#aiMsg").textContent=e?.code==="rate_limited"?"Too many requests. Try again in a minute.":e?.code==="not_granted"?"AI grading isn't allowed in this view.":(e?.message||"Something went wrong.")}
  finally{b.disabled=false;b.textContent="Grade with AI"}
};
function renderAiSet(){
  const el=$("#aiSetBody");
  if(sampler){el.innerHTML=`<p class="sub">AI grading runs on your Claude account here, so no API key is needed. Open any application and paste the job posting.</p>`;return}
  const k=getKey(), saved=!!savedKey();
  el.innerHTML=`<p class="sub">Paste a job posting into any application and Claude fills in the details, rates it against your criteria and flags dealbreakers. It uses your own Anthropic API key, sent only to api.anthropic.com, straight from this browser. Each grading costs about 2–5 cents. Create a key in the <a href="https://console.anthropic.com/settings/keys" rel="noopener noreferrer" style="color:var(--acc2)">Claude Console</a>, and setting a monthly spend limit there is a good idea.</p>
  <p class="sub" id="keyState" style="margin-top:6px"></p>
  <div class="db" style="grid-template-columns:minmax(0,1fr) auto"><input id="keyIn" type="password" autocomplete="off" spellcheck="false" placeholder="sk-ant-…" aria-label="Anthropic API key"><button class="btn pri" type="button" id="keySave">Use key</button></div>
  <label class="cb"><input type="checkbox" id="keyRemember"${saved?" checked":""}> Remember the key on this device (skip this on a shared computer)</label>
  ${k?`<div><button class="btn warn" type="button" id="keyDel">Forget key</button></div>`:""}`;
  $("#keyState").textContent=k?(saved?"A key ending in "+k.slice(-4)+" is saved in this browser.":"A key ending in "+k.slice(-4)+" is in use for this visit only. It's gone when you close or reload the page."):"No key set. Everything else works without one.";
}
$("#aiSetBody").addEventListener("click",e=>{
  if(e.target.id==="keySave"){const v=$("#keyIn").value.trim();if(!/^sk-ant-[\w-]{10,}$/.test(v)){$("#gMsg").textContent="That doesn't look like an Anthropic API key.";return}
    memKey=v;try{localStorage.removeItem(KEYK);if($("#keyRemember").checked)localStorage.setItem(KEYK,v)}catch{}
    renderAiSet();$("#gMsg").textContent="API key ready."}
  if(e.target.id==="keyDel"){memKey="";try{localStorage.removeItem(KEYK)}catch{}renderAiSet();$("#gMsg").textContent="API key forgotten."}
});
$("#aiSetBody").addEventListener("change",e=>{if(e.target.id!=="keyRemember")return;const k=getKey();if(!k)return;
  try{if(e.target.checked)localStorage.setItem(KEYK,k);else{memKey=k;localStorage.removeItem(KEYK)}}catch{}renderAiSet()});

/* ---------- validation of stored, synced or imported data ---------- */
const S=(v,n=500)=>typeof v==="string"?v.slice(0,n):typeof v==="number"&&isFinite(v)?String(v).slice(0,n):"";
const isDay=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:"";
function normJob(j){
  if(!j||typeof j!=="object")return null;
  const id=S(j.id,60).replace(/[^\w.~:@+-]/g,"");const company=S(j.company,200).trim();if(!id||!company)return null;
  const ratings={},reasons={};
  if(j.ratings&&typeof j.ratings==="object")for(const[k,v]of Object.entries(j.ratings).slice(0,40)){const n=Math.round(+v);if(n>=1&&n<=5)ratings[S(k,60)]=n}
  if(j.aiReasons&&typeof j.aiReasons==="object")for(const[k,v]of Object.entries(j.aiReasons).slice(0,40))reasons[S(k,60)]=S(v,400);
  return {id,company,role:S(j.role,200),status:STAGES.includes(j.status)?j.status:"Saved",applied:isDay(j.applied),location:S(j.location,200),
    mode:["Remote","Hybrid","Onsite"].includes(j.mode)?j.mode:"",salLo:S(j.salLo,20),salHi:S(j.salHi,20),url:/^https:\/\//i.test(S(j.url,2000))?S(j.url,2000):"",
    contact:S(j.contact,300),next:S(j.next,300),notes:S(j.notes,10000),posting:S(j.posting,60000),
    ratings,flags:Array.isArray(j.flags)?j.flags.map(f=>S(f,200)).filter(Boolean).slice(0,30):[],aiReasons:reasons,aiSummary:S(j.aiSummary,1500),
    history:Array.isArray(j.history)?j.history.filter(h=>h&&STAGES.includes(h.s)&&isDay(h.d)).map(h=>({s:h.s,d:h.d})).slice(-100):[],
    created:S(j.created,40),updated:S(j.updated,40),...(j.sample===true?{sample:true}:{})};
}
const normJobs=a=>Array.isArray(a)?a.map(normJob).filter(Boolean).slice(0,2000):[];

/* ---------- backup export and import ---------- */
function backupJson(){return JSON.stringify({app:"job-tracker",version:1,exported:new Date().toISOString(),goals,jobs:jobs.filter(j=>!j.sample)},null,2)}
$("#exportBtn").onclick=async()=>{
  const name="job-tracker-backup-"+today()+".json";
  if(local){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([backupJson()],{type:"application/json"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);$("#gMsg").textContent="Backup downloaded.";return}
  try{await navigator.clipboard.writeText(backupJson());$("#gMsg").textContent="Backup copied to the clipboard. Paste it into a .json file to keep it."}catch{$("#gMsg").textContent="Copy was blocked by the browser."}
};
let pendingImport=null;
$("#importFile").addEventListener("change",async e=>{
  const f=e.target.files[0];e.target.value="";if(!f)return;
  if(f.size>5e6){$("#gMsg").textContent="That file is too large to be a backup.";return}
  try{const d=JSON.parse(await f.text());const js=normJobs(d.jobs);if(!d||d.app!=="job-tracker")throw 0;
    pendingImport={goals:normGoals(d.goals),jobs:js};$("#impMsg").textContent=`Replace your current data with ${js.length} application${js.length===1?"":"s"} and the goals from this backup?`;$("#impConfirm").hidden=false}
  catch{$("#gMsg").textContent="That file isn't a job tracker backup."}
});
$("#impNo").onclick=()=>{pendingImport=null;$("#impConfirm").hidden=true};
$("#impYes").onclick=async()=>{
  if(!pendingImport)return;const {goals:g,jobs:js}=pendingImport;pendingImport=null;$("#impConfirm").hidden=true;
  const keep=new Set(js.map(j=>j.id));
  for(const j of jobs.filter(j=>!keep.has(j.id)))await deleteJob(j.id);
  await commitGoals(g);for(const j of js)await saveJob(j);
  $("#gMsg").textContent="Backup imported.";
};
/* ---------- sample data (first visit to the standalone demo) ---------- */
const d0=n=>{const d=new Date();d.setDate(d.getDate()-n);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
function sampleJobs(){const mk=(o,h)=>({created:new Date().toISOString(),updated:new Date().toISOString(),flags:[],aiReasons:{},aiSummary:"",history:h,...o});return [
  mk({id:"s1",sample:true,company:"Brightline Analytics",role:"Business Analyst",status:"Interviewing",applied:d0(16),location:"Chicago",mode:"Hybrid",salLo:"72000",salHi:"85000",next:"Case interview Thursday",ratings:{biz:5,tech:4,pay:3,time:4,own:3,mentor:4,variety:4},notes:"Rotational analyst program; SQL and client work."},[{s:"Applied",d:d0(16)},{s:"Screening",d:d0(10)},{s:"Interviewing",d:d0(3)}]),
  mk({id:"s2",sample:true,company:"Harbor & Co.",role:"Associate Product Manager",status:"Applied",applied:d0(5),location:"Remote US",mode:"Remote",salLo:"90000",salHi:"105000",ratings:{biz:5,tech:3,pay:4,time:3,own:5,mentor:4,variety:5},notes:"40-person startup, early equity, founders mentor APMs."},[{s:"Applied",d:d0(5)}]),
  mk({id:"s3",sample:true,company:"Summit Capital",role:"Investment Banking Analyst",status:"Screening",applied:d0(12),location:"New York",mode:"Onsite",salLo:"110000",salHi:"120000",ratings:{biz:4,tech:2,pay:5,time:1,own:3,mentor:3,variety:2},flags:["Regular long hours or weekends"],notes:"80+ hour weeks are normal in year one."},[{s:"Applied",d:d0(12)},{s:"Screening",d:d0(6)}]),
  mk({id:"s4",sample:true,company:"Kestrel Systems",role:"Solutions Engineer",status:"Saved",location:"Remote US",mode:"Remote",salLo:"85000",salHi:"100000",ratings:{biz:4,tech:5,pay:4},notes:"Demo-heavy technical sales role. Need to research the team."},[]),
  mk({id:"s5",sample:true,company:"Northgate Retail",role:"Operations Associate",status:"Rejected",applied:d0(30),location:"Milwaukee",mode:"Onsite",salLo:"52000",salHi:"56000",ratings:{biz:3,tech:1,pay:2,time:4,own:2,mentor:2,variety:2}},[{s:"Applied",d:d0(30)},{s:"Rejected",d:d0(20)}])]}
function showDemo(){$("#demoBar").hidden=!(local&&jobs.some(j=>j.sample))}
$("#demoClear").onclick=()=>{jobs=jobs.filter(j=>!j.sample);persistLocal();render();showDemo();showSetup()};

/* ---------- routing ---------- */
function route(){const g=location.hash==="#goals";$("#viewA").hidden=g;$("#viewG").hidden=!g;$("#addBtn").hidden=g;$("#tabA").classList.toggle("on",!g);$("#tabG").classList.toggle("on",g);if(g){renderGoals();renderAiSet()}showSetup()}
addEventListener("hashchange",route);route();render();
$("#list").innerHTML=`<div class="empty">Loading your applications…</div>`;

/* ---------- connect store ---------- */
(async()=>{
  const timer=setTimeout(()=>setBanner("Your saved applications can't be reached yet. Changes may not be saved."),10000);
  for(let i=0;i<15&&!window.claude?.use;i++)await new Promise(r=>setTimeout(r,100));
  if(!window.claude?.use){
    // Standalone (e.g. GitHub Pages or opened as a file): keep data in this browser.
    clearTimeout(timer);local=true;
    try{const d=JSON.parse(localStorage.getItem(LKEY)||"null");if(d){goals=normGoals(d.goals);jobs=normJobs(d.jobs)}else{jobs=sampleJobs();persistLocal()}}catch{jobs=sampleJobs()}
    $("#saveNote").firstChild.textContent="Your data is saved in this browser on this device. Use “Back up data” on the Goals tab to keep a copy. Grades are a weighted average of your 1–5 ratings, and any dealbreaker drops a role to F.";
    ready=true;render();showDemo();if(location.hash==="#goals"){renderGoals();renderAiSet()}showSetup();return}
  claude.use("sample").then(s=>{sampler=s||null;if(location.hash==="#goals")renderAiSet()}).catch(()=>{});
  try{db=await claude.use("db")}catch{db=null}
  if(!db){clearTimeout(timer);ready=true;showSetup();setBanner("Saving isn't available in this view, so changes will be lost when you leave. Open the page signed in to keep your data.");render();return}
  db.collection("jobs").onSnapshot(s=>{if(!s.metadata.fromCache){clearTimeout(timer);setBanner("")}jobs=normJobs(s.docs.map(d=>({...d.data(),id:d.id})));render()},
    e=>{clearTimeout(timer);setBanner("Lost the connection to your saved data. Reload the page to reconnect.")});
  db.doc("config/goals").onSnapshot(s=>{if(s.exists){goals=normGoals(s.data());render();if(location.hash==="#goals")renderGoals()}if(!s.metadata.fromCache){ready=true;showSetup()}},()=>{});
})();
}
