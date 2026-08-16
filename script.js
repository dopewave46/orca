/* =====================================================================
   COMEBACK OS — script.js
   Vanilla JS. No frameworks. No backend. localStorage only.
   ===================================================================== */

(function(){
"use strict";

/* ---------------------------------------------------------------------
   0. CONSTANTS / DEFAULTS
--------------------------------------------------------------------- */
const STORAGE_KEY = "comebackOS_v1";
const TODAY_ISO = () => new Date().toISOString().slice(0,10);

const DEFAULT_SETTINGS = {
  name: "",
  age: 18,
  collegeStart: "09:00",
  collegeEnd: "13:00",
  matchDay: 6, // Saturday
  callsTarget: 25,
  outreachTarget: 50,
  avgTicket: 6000,
  intlPrice: 700,
  savingsGoal: 500000,
  carGoal: 200000,
  quranTarget: 2,
  prayerTimes: { fajr:"05:50", dhuhr:"13:30", asr:"17:40", maghrib:"19:09", isha:"21:00" },
  weights: { business:40, deen:25, body:15, football:10, grooming:10 },
  theme: "dark",
  startDate: TODAY_ISO()
};

const BODY_ITEMS = [
  { id:"run", label:"Run" },
  { id:"bodyweight", label:"Bodyweight training" },
  { id:"core", label:"Core work" },
  { id:"mobility", label:"Mobility" },
  { id:"recovery", label:"Recovery" }
];

const FOOTBALL_ITEMS = [
  { id:"ballmastery", label:"20 min ball mastery" },
  { id:"dribbling", label:"15 min dribbling" },
  { id:"passing", label:"15 min passing" },
  { id:"weakfoot", label:"10 min weak foot" },
  { id:"finishing", label:"10 min finishing" }
];

const GROOMING_DAILY = [
  { id:"facewash", label:"Face wash" },
  { id:"sunscreen", label:"Sunscreen" },
  { id:"hygiene", label:"Personal hygiene" },
  { id:"hair", label:"Hair / grooming" },
  { id:"clothes", label:"Clean clothes" },
  { id:"oral", label:"Oral hygiene" }
];

const GROOMING_WEEKLY = [
  { id:"hairmaint", label:"Hair maintenance" },
  { id:"nails", label:"Nails" },
  { id:"beard", label:"Beard / facial grooming" },
  { id:"wardrobe", label:"Wardrobe check" }
];

const PRAYERS = ["fajr","dhuhr","asr","maghrib","isha"];
const PRAYER_LABELS = { fajr:"Fajr", dhuhr:"Dhuhr", asr:"Asr", maghrib:"Maghrib", isha:"Isha" };

const FUNNEL_STAGES = [
  { key:"leads", label:"Leads" },
  { key:"contacted", label:"Contacted" },
  { key:"interested", label:"Interested" },
  { key:"demosOffered", label:"Demo Offered" },
  { key:"demosAccepted", label:"Demo Accepted" },
  { key:"demosSent", label:"Demo Sent" },
  { key:"followups", label:"Follow-up" },
  { key:"meetings", label:"Meeting" },
  { key:"proposals", label:"Proposal" },
  { key:"closed", label:"Closed" }
];

/* ---------------------------------------------------------------------
   1. STATE
--------------------------------------------------------------------- */
let state = null;

function freshState(){
  return {
    settings: JSON.parse(JSON.stringify(DEFAULT_SETTINGS)),
    savings: 1500,
    revenue: [], // {id, client, amount, status, date}
    leads: [],   // {id, business, industry, ...}
    days: {},    // isoDate -> dayRecord
    matches: [], // match reviews
    weeklyReviews: [],
    notes: {}    // viewKey -> [{id, text, done}]
  };
}

function freshDay(){
  return {
    counters: { calls:0, outreach:0, emails:0, dms:0, wa:0, demosOffered:0, demosAccepted:0, demosSent:0, followups:0, meetings:0, proposals:0, closed:0 },
    prayers: { fajr:false, dhuhr:false, asr:false, maghrib:false, isha:false },
    quran: 0,
    body: { run:false, bodyweight:false, core:false, mobility:false, recovery:false, runDistance:null, runDuration:null, bodyweightKg:null },
    football: {},
    grooming: { daily:{}, weekly:{} },
    mustWins: null, // computed default when needed
    mustWinsCustom: {}, // id -> done override
    morning: { energy:null, priority:"", calls:null, outreach:null, obstacle:"" },
    energy:null, focus:null, mood:null, whatHappened:"",
    evening: null,
    journal: ""
  };
}

function getDay(iso){
  if(!state.days[iso]) state.days[iso] = freshDay();
  // backfill any missing nested fields (for forward compatibility)
  const d = state.days[iso];
  if(!d.body) d.body = freshDay().body;
  if(!d.football) d.football = {};
  if(!d.grooming) d.grooming = { daily:{}, weekly:{} };
  if(!d.mustWinsCustom) d.mustWinsCustom = {};
  if(!d.morning) d.morning = { energy:null, priority:"", calls:null, outreach:null, obstacle:"" };
  return d;
}

function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function load(){
  const raw = localStorage.getItem(STORAGE_KEY);
  if(raw){
    try{
      state = JSON.parse(raw);
      // merge in any new default settings keys
      state.settings = Object.assign({}, DEFAULT_SETTINGS, state.settings);
      state.settings.prayerTimes = Object.assign({}, DEFAULT_SETTINGS.prayerTimes, state.settings.prayerTimes||{});
      state.settings.weights = Object.assign({}, DEFAULT_SETTINGS.weights, state.settings.weights||{});
      if(!state.notes) state.notes = {};
    }catch(e){
      state = freshState();
    }
  } else {
    state = freshState();
  }
}

/* ---------------------------------------------------------------------
   2. UTIL
--------------------------------------------------------------------- */
function fmtINR(n){
  n = Math.round(n||0);
  return "₹" + n.toLocaleString("en-IN");
}
function clamp(v,min,max){ return Math.max(min, Math.min(max, v)); }
function dayNumber(){
  const start = new Date(state.settings.startDate + "T00:00:00");
  const now = new Date(TODAY_ISO() + "T00:00:00");
  const diff = Math.round((now - start) / 86400000) + 1;
  return clamp(diff, 1, 90);
}
function isoDateNDaysAgo(n){
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0,10);
}
function last7Dates(){
  const arr = [];
  for(let i=6;i>=0;i--) arr.push(isoDateNDaysAgo(i));
  return arr;
}
function rangeDates(n){
  const arr = [];
  for(let i=n-1;i>=0;i--) arr.push(isoDateNDaysAgo(i));
  return arr;
}
function fmtDateHuman(iso){
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-IN", { weekday:"short", day:"numeric", month:"short" });
}

/* ---------------------------------------------------------------------
   3. SCORE ENGINE
--------------------------------------------------------------------- */
function scoreForDay(iso){
  const d = getDay(iso);
  const w = state.settings.weights;

  // Business (0-1): average of calls% and outreach% (capped at 1)
  const callsPct = clamp((d.counters.calls||0) / (state.settings.callsTarget||25), 0, 1);
  const outreachPct = clamp((d.counters.outreach||0) / (state.settings.outreachTarget||50), 0, 1);
  const businessFrac = (callsPct + outreachPct) / 2;

  // Deen (0-1): prayers 70%, quran 30%
  const prayedCount = PRAYERS.filter(p=>d.prayers[p]).length;
  const prayerFrac = prayedCount/5;
  const quranFrac = clamp((d.quran||0) / (state.settings.quranTarget||2), 0, 1);
  const deenFrac = prayerFrac*0.7 + quranFrac*0.3;

  // Body (0-1): checked items / total
  const bodyChecked = BODY_ITEMS.filter(it=>d.body[it.id]).length;
  const bodyFrac = bodyChecked / BODY_ITEMS.length;

  // Football (0-1): checked items / total selected today (if none set, 0)
  const fbKeys = Object.keys(d.football);
  const fbFrac = fbKeys.length ? (fbKeys.filter(k=>d.football[k]).length / fbKeys.length) : 0;

  // Grooming (0-1): daily checklist weighted 100%
  const gKeys = Object.keys(d.grooming.daily);
  const gFrac = GROOMING_DAILY.filter(it=>d.grooming.daily[it.id]).length / GROOMING_DAILY.length;

  const business = businessFrac * w.business;
  const deen = deenFrac * w.deen;
  const body = bodyFrac * w.body;
  const football = fbFrac * w.football;
  const grooming = gFrac * w.grooming;

  const total = business + deen + body + football + grooming;

  return {
    business, deen, body, football, grooming, total,
    max: { business:w.business, deen:w.deen, body:w.body, football:w.football, grooming:w.grooming }
  };
}

/* ---------------------------------------------------------------------
   4. MUST-WINS
--------------------------------------------------------------------- */
function defaultMustWins(iso){
  const d = getDay(iso);
  return [
    { id:"calls", text:`Complete ${state.settings.callsTarget} calls`, done: (d.counters.calls||0) >= state.settings.callsTarget },
    { id:"outreach", text:`Complete ${state.settings.outreachTarget} international outreach attempts`, done: (d.counters.outreach||0) >= state.settings.outreachTarget },
    { id:"deen", text:"Complete all 5 prayers + Quran", done: PRAYERS.every(p=>d.prayers[p]) && (d.quran||0) >= state.settings.quranTarget }
  ];
}

/* ---------------------------------------------------------------------
   5. RULE-BASED ADAPTATION (no AI)
--------------------------------------------------------------------- */
function adaptiveMessage(){
  const msgs = [];
  const yISO = isoDateNDaysAgo(1);
  const y = state.days[yISO];
  if(y){
    if((y.counters.calls||0) < state.settings.callsTarget || (y.counters.outreach||0) < state.settings.outreachTarget){
      msgs.push("Yesterday's outreach was below target. Today's priority is to recover the gap.");
    }
    const prayed = PRAYERS.filter(p=>y.prayers[p]).length;
    if(prayed < 5){
      msgs.push("Protect your prayer anchors today.");
    }
    const callsPct = (y.counters.calls||0)/(state.settings.callsTarget||25);
    const outreachPct = (y.counters.outreach||0)/(state.settings.outreachTarget||50);
    if(((callsPct+outreachPct)/2) >= 1){
      msgs.push("Business execution was strong yesterday. Maintain the pace.");
    }
    if(y.evening && y.evening.sleepQuality === "poor"){
      msgs.push("Sleep was poor. Reduce training intensity and prioritize recovery.");
    }
  }
  const today = new Date();
  if(today.getDay() === (( (state.settings.matchDay + 6) % 7 ))){
    // day before match day
    msgs.push("Football match is tomorrow. Prioritize recovery and light technical work.");
  }
  if(msgs.length===0){
    msgs.push("No red flags from yesterday. Execute today's Must-Wins first.");
  }
  return msgs.join(" ");
}

/* ---------------------------------------------------------------------
   6. NAVIGATION
--------------------------------------------------------------------- */
function switchView(view){
  document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));
  const target = document.getElementById("view-"+view);
  if(target) target.classList.add("active");
  document.querySelectorAll(".nav-item").forEach(n=>n.classList.toggle("active", n.dataset.view===view));
  document.querySelectorAll(".bn-item").forEach(n=>n.classList.toggle("active", n.dataset.view===view));
  window.scrollTo({top:0});
  renderView(view);
  renderNotesWidget(view);
}

function renderView(view){
  switch(view){
    case "command": renderCommand(); break;
    case "today": renderToday(); break;
    case "business": renderBusiness(); break;
    case "crm": renderCRM(); break;
    case "money": renderMoney(); break;
    case "deen": renderDeen(); break;
    case "body": renderBody(); break;
    case "football": renderFootball(); break;
    case "grooming": renderGrooming(); break;
    case "journal": renderJournal(); break;
    case "progress": renderProgress(7); break;
    case "calendar90": renderCalendar90(); break;
    case "weekly": renderWeekly(); break;
    case "settings": renderSettings(); break;
  }
}

/* ---------------------------------------------------------------------
   7. RENDER: COMMAND CENTER
--------------------------------------------------------------------- */
function drawScoreRing(canvas, pct){
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  const cx=w/2, cy=h/2, r=w/2-10;
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#232326";
  ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke();
  const frac = clamp(pct/100,0,1);
  ctx.strokeStyle = frac >= 0.8 ? "#34c77b" : frac >= 0.5 ? "#e8a33d" : "#e1362f";
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx,cy,r, -Math.PI/2, -Math.PI/2 + frac*Math.PI*2);
  ctx.stroke();
}

function renderCommand(){
  const iso = TODAY_ISO();
  const d = getDay(iso);
  const s = scoreForDay(iso);
  const scoreVal = Math.round(s.total);

  document.getElementById("cmdDate").textContent = fmtDateHuman(iso);
  document.getElementById("cmdDay").textContent = dayNumber();
  document.getElementById("cmdScore").textContent = scoreVal;
  document.getElementById("sidebarScore").textContent = scoreVal;
  document.getElementById("topbarScore").textContent = scoreVal;
  drawScoreRing(document.getElementById("scoreRing"), scoreVal);

  document.getElementById("adaptiveBanner").textContent = adaptiveMessage();

  // must wins
  const mw = defaultMustWins(iso).map(mw => {
    if(d.mustWinsCustom[mw.id] !== undefined) mw.done = mw.done || d.mustWinsCustom[mw.id];
    return mw;
  });
  const list = document.getElementById("mustWinsList");
  list.innerHTML = "";
  mw.forEach(item=>{
    const row = document.createElement("div");
    row.className = "mustwin-item" + (item.done ? " done":"");
    row.innerHTML = `<input type="checkbox" ${item.done?"checked":""} data-mw="${item.id}"><span>${item.text}</span>`;
    list.appendChild(row);
  });
  list.querySelectorAll("input[data-mw]").forEach(cb=>{
    cb.addEventListener("change", e=>{
      d.mustWinsCustom[e.target.dataset.mw] = e.target.checked;
      save();
      renderCommand();
    });
  });
  const allDone = mw.every(m=>m.done);
  const statusEl = document.getElementById("mustWinStatus");
  const allTasksDone = allDone && PRAYERS.every(p=>d.prayers[p]) && BODY_ITEMS.every(b=>d.body[b.id]) && GROOMING_DAILY.every(g=>d.grooming.daily[g.id]);
  if(allTasksDone){ statusEl.textContent="PERFECT EXECUTION"; statusEl.className="mustwin-status perfect"; }
  else if(allDone){ statusEl.textContent="DAY WON ✓"; statusEl.className="mustwin-status won"; }
  else { statusEl.textContent="RESET. TOMORROW IS ANOTHER DAY."; statusEl.className="mustwin-status reset"; }

  // pillars
  document.getElementById("cmdCalls").textContent = d.counters.calls;
  document.getElementById("cmdCallsT").textContent = state.settings.callsTarget;
  document.getElementById("cmdOutreach").textContent = d.counters.outreach;
  document.getElementById("cmdOutreachT").textContent = state.settings.outreachTarget;
  document.getElementById("cmdPrayers").textContent = PRAYERS.filter(p=>d.prayers[p]).length;
  document.getElementById("cmdQuran").textContent = d.quran||0;
  document.getElementById("cmdQuranT").textContent = state.settings.quranTarget;
  document.getElementById("cmdBody").textContent = `${BODY_ITEMS.filter(b=>d.body[b.id]).length}/${BODY_ITEMS.length}`;
  const fbKeys = Object.keys(d.football);
  document.getElementById("cmdFootball").textContent = fbKeys.length ? `${fbKeys.filter(k=>d.football[k]).length}/${fbKeys.length}` : "0/5";
  document.getElementById("cmdGrooming").textContent = `${GROOMING_DAILY.filter(g=>d.grooming.daily[g.id]).length}/${GROOMING_DAILY.length}`;

  // money
  const goal = state.settings.savingsGoal;
  const pct = clamp((state.savings/goal)*100,0,999);
  document.getElementById("cmdSavings").textContent = fmtINR(state.savings);
  document.getElementById("cmdMoneyPct").textContent = Math.round(pct)+"%";
  document.getElementById("cmdMoneyBar").style.width = clamp(pct,0,100)+"%";
  const reality = realityStatus();
  const relEl = document.getElementById("cmdReality");
  relEl.textContent = reality.label;
  relEl.className = "reality-tag " + reality.cls;

  // followups due today
  const due = state.leads.filter(l=>l.nextFollowup === iso);
  const fEl = document.getElementById("cmdFollowups");
  if(due.length===0){ fEl.innerHTML = `<p class="muted">No follow-ups due.</p>`; }
  else {
    fEl.innerHTML = due.map(l=>`<div class="followup-item"><span>${escapeHTML(l.business)}</span><span>${l.status}</span></div>`).join("");
  }

  document.getElementById("goEveningBtn").onclick = ()=>{ switchView("today"); document.getElementById("eveningCard").scrollIntoView({behavior:"smooth"}); };
}

function realityStatus(){
  const goal = state.settings.savingsGoal;
  const start = new Date(state.settings.startDate+"T00:00:00");
  const now = new Date(TODAY_ISO()+"T00:00:00");
  const daysElapsed = Math.max(1, Math.round((now-start)/86400000)+1);
  const totalWindowDays = 30; // "this month" target
  const expectedProgress = clamp(daysElapsed/totalWindowDays,0,1);
  const actualProgress = clamp((state.savings)/goal,0,1);
  if(actualProgress >= expectedProgress*0.9) return {label:"ON TRACK", cls:"on-track"};
  if(actualProgress >= expectedProgress*0.5) return {label:"AT RISK", cls:"at-risk"};
  return {label:"BEHIND", cls:"behind"};
}

function escapeHTML(str){
  const div = document.createElement("div");
  div.textContent = str||"";
  return div.innerHTML;
}

/* ---------------------------------------------------------------------
   8. RENDER: TODAY
--------------------------------------------------------------------- */
function renderToday(){
  const iso = TODAY_ISO();
  const d = getDay(iso);

  document.getElementById("miEnergy").value = d.morning.energy ?? "";
  document.getElementById("miPriority").value = d.morning.priority || "";
  document.getElementById("miCalls").value = d.morning.calls ?? "";
  document.getElementById("miOutreach").value = d.morning.outreach ?? "";
  document.getElementById("miObstacle").value = d.morning.obstacle || "";

  // checklist combining must-wins (auto-tracked ones stay read-only since they're
  // driven by counters/prayers; manual override still available via the checkbox)
  const mw = defaultMustWins(iso).map(item=>{
    if(d.mustWinsCustom[item.id] !== undefined) item.done = item.done || d.mustWinsCustom[item.id];
    return item;
  });
  const cl = document.getElementById("todayChecklist");
  cl.innerHTML = "";
  mw.forEach(item=>{
    const row = document.createElement("div");
    row.className = "check-item" + (item.done?" done":"");
    row.innerHTML = `<input type="checkbox" data-tmw="${item.id}" ${item.done?"checked":""}><span>${item.text}</span>`;
    cl.appendChild(row);
  });
  cl.querySelectorAll("[data-tmw]").forEach(cb=>{
    cb.addEventListener("change", e=>{
      d.mustWinsCustom[e.target.dataset.tmw] = e.target.checked;
      save();
      renderToday();
      renderCommand();
    });
  });

  document.getElementById("dayEnergy").value = d.energy ?? "";
  document.getElementById("dayFocus").value = d.focus ?? "";
  document.getElementById("dayMood").value = d.mood ?? "";
  document.getElementById("dayWhatHappened").value = d.whatHappened || "";

  if(d.evening){
    document.getElementById("evCalls").value = d.evening.calls ?? "";
    document.getElementById("evOutreach").value = d.evening.outreach ?? "";
    document.getElementById("evDemos").value = d.evening.demos ?? "";
    document.getElementById("evFollowups").value = d.evening.followups ?? "";
    document.getElementById("evRevenue").value = d.evening.revenue ?? "";
    document.getElementById("evEnergy").value = d.evening.energy ?? "";
    document.getElementById("evFocus").value = d.evening.focus ?? "";
    document.getElementById("evPrayed").value = d.evening.prayed || "yes";
    document.getElementById("evQuran").value = d.evening.quran ?? "";
    document.getElementById("evWorkout").value = d.evening.workout || "yes";
    document.getElementById("evFootball").value = d.evening.football || "yes";
    document.getElementById("evGrooming").value = d.evening.grooming || "yes";
    document.getElementById("evGood").value = d.evening.good || "";
    document.getElementById("evBad").value = d.evening.bad || "";
    document.getElementById("evTomorrow").value = d.evening.tomorrow || "";
  }

  const banner = document.getElementById("dayResultBanner");
  banner.className = "day-result";
  banner.textContent = "";
}

/* ---------------------------------------------------------------------
   9. RENDER: BUSINESS
--------------------------------------------------------------------- */
const COUNTER_IDS = ["calls","outreach","emails","dms","wa","demosOffered","demosAccepted","demosSent","followups","meetings","proposals","closed"];
const COUNTER_DOM = { calls:"ctrCalls", outreach:"ctrOutreach", emails:"ctrEmails", dms:"ctrDms", wa:"ctrWa",
  demosOffered:"ctrDemosOffered", demosAccepted:"ctrDemosAccepted", demosSent:"ctrDemosSent",
  followups:"ctrFollowups", meetings:"ctrMeetings", proposals:"ctrProposals", closed:"ctrClosed" };

function renderBusiness(){
  const iso = TODAY_ISO();
  const d = getDay(iso);
  COUNTER_IDS.forEach(id=>{
    const el = document.getElementById(COUNTER_DOM[id]);
    if(el) el.textContent = d.counters[id]||0;
  });

  // funnel (today's counters mapped to stages, leads = contacted count from CRM added today as proxy for "leads")
  const leadsToday = state.leads.filter(l=>l.dateContacted===iso).length;
  const funnelVals = {
    leads: leadsToday || d.counters.calls + d.counters.outreach,
    contacted: d.counters.calls + d.counters.outreach,
    interested: state.leads.filter(l=>["Interested","Demo Offered","Demo Accepted","Demo Sent","Follow-up","Meeting","Proposal","Won"].includes(l.status)).length,
    demosOffered: d.counters.demosOffered,
    demosAccepted: d.counters.demosAccepted,
    demosSent: d.counters.demosSent,
    followups: d.counters.followups,
    meetings: d.counters.meetings,
    proposals: d.counters.proposals,
    closed: d.counters.closed
  };
  const maxVal = Math.max(1, ...Object.values(funnelVals));
  const fv = document.getElementById("funnelViz");
  fv.innerHTML = FUNNEL_STAGES.map(st=>{
    const val = funnelVals[st.key]||0;
    const pct = Math.round((val/maxVal)*100);
    return `<div class="funnel-row"><span class="funnel-label">${st.label}</span><div class="funnel-bar-wrap"><div class="funnel-bar" style="width:${pct}%"></div></div><span class="funnel-val">${val}</span></div>`;
  }).join("");

  // all-time funnel stats
  let totCalls=0, totOutreach=0, totDemos=0, totMeetings=0, totClosed=0, totRevenue=0;
  Object.values(state.days).forEach(dd=>{
    totCalls += dd.counters.calls||0;
    totOutreach += dd.counters.outreach||0;
    totDemos += dd.counters.demosSent||0;
    totMeetings += dd.counters.meetings||0;
    totClosed += dd.counters.closed||0;
  });
  totRevenue = state.revenue.reduce((a,r)=>a+Number(r.amount||0),0);
  const totalOutreachActions = totCalls+totOutreach;
  const contactToDemo = totalOutreachActions ? Math.round((totDemos/totalOutreachActions)*100) : 0;
  const demoToMeeting = totDemos ? Math.round((totMeetings/totDemos)*100) : 0;
  const meetingToClose = totMeetings ? Math.round((totClosed/totMeetings)*100) : 0;
  const overallClose = totalOutreachActions ? Math.round((totClosed/totalOutreachActions)*100) : 0;
  const avgTicket = totClosed ? Math.round(totRevenue/totClosed) : 0;
  const revPerOutreach = totalOutreachActions ? Math.round(totRevenue/totalOutreachActions) : 0;

  document.getElementById("funnelStats").innerHTML = `
    <div><span>Contact → Demo</span><strong>${contactToDemo}%</strong></div>
    <div><span>Demo → Meeting</span><strong>${demoToMeeting}%</strong></div>
    <div><span>Meeting → Close</span><strong>${meetingToClose}%</strong></div>
    <div><span>Overall Close Rate</span><strong>${overallClose}%</strong></div>
    <div><span>Average Ticket</span><strong>${fmtINR(avgTicket)}</strong></div>
    <div><span>Revenue / Outreach</span><strong>${fmtINR(revPerOutreach)}</strong></div>
  `;
}

function bindCounters(){
  document.querySelectorAll(".ctr-btn").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const key = btn.dataset.ctr;
      const delta = Number(btn.dataset.d);
      const iso = TODAY_ISO();
      const d = getDay(iso);
      d.counters[key] = Math.max(0, (d.counters[key]||0) + delta);
      save();
      renderBusiness();
      renderCommand();
    });
  });
}

/* ---------------------------------------------------------------------
   10. RENDER: CRM
--------------------------------------------------------------------- */
let editingLeadId = null;

function renderCRM(){
  const search = document.getElementById("crmSearch").value.toLowerCase();
  const statusFilter = document.getElementById("crmStatusFilter").value;
  const rows = state.leads.filter(l=>{
    if(statusFilter && l.status !== statusFilter) return false;
    if(search && !(`${l.business} ${l.industry} ${l.city} ${l.country}`.toLowerCase().includes(search))) return false;
    return true;
  });
  const tbody = document.getElementById("crmTableBody");
  if(rows.length===0){
    tbody.innerHTML = `<tr><td colspan="8" class="muted">No leads yet. Add your first lead.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows.map(l=>`
    <tr data-id="${l.id}">
      <td>${escapeHTML(l.business)}</td>
      <td>${escapeHTML(l.industry)}</td>
      <td>${escapeHTML(l.city)}${l.city&&l.country?", ":""}${escapeHTML(l.country)}</td>
      <td>${escapeHTML(l.source)}</td>
      <td><span class="status-pill status-${l.status}">${l.status}</span></td>
      <td>${l.nextFollowup||"—"}</td>
      <td>${l.value?fmtINR(l.value):"—"}</td>
      <td><button class="edit-link" data-edit="${l.id}">Edit</button></td>
    </tr>
  `).join("");
  tbody.querySelectorAll("[data-edit]").forEach(btn=>{
    btn.addEventListener("click", ()=>openLeadModal(btn.dataset.edit));
  });
}

function openLeadModal(id){
  editingLeadId = id || null;
  const backdrop = document.getElementById("leadModalBackdrop");
  const l = id ? state.leads.find(x=>x.id===id) : null;
  document.getElementById("leadModalTitle").textContent = l ? "Edit Lead" : "Add Lead";
  document.getElementById("leadBusiness").value = l?.business || "";
  document.getElementById("leadIndustry").value = l?.industry || "";
  document.getElementById("leadCountry").value = l?.country || "";
  document.getElementById("leadCity").value = l?.city || "";
  document.getElementById("leadContact").value = l?.contact || "";
  document.getElementById("leadInstagram").value = l?.instagram || "";
  document.getElementById("leadEmail").value = l?.email || "";
  document.getElementById("leadPhone").value = l?.phone || "";
  document.getElementById("leadWhatsapp").value = l?.whatsapp || "";
  document.getElementById("leadSource").value = l?.source || "Instagram";
  document.getElementById("leadStatus").value = l?.status || "New";
  document.getElementById("leadDateContacted").value = l?.dateContacted || TODAY_ISO();
  document.getElementById("leadNextFollowup").value = l?.nextFollowup || "";
  document.getElementById("leadValue").value = l?.value || "";
  document.getElementById("leadNotes").value = l?.notes || "";
  document.getElementById("deleteLeadBtn").style.display = l ? "inline-block" : "none";
  backdrop.classList.add("show");
}

function closeLeadModal(){
  document.getElementById("leadModalBackdrop").classList.remove("show");
  editingLeadId = null;
}

function saveLeadFromModal(){
  const data = {
    business: document.getElementById("leadBusiness").value.trim(),
    industry: document.getElementById("leadIndustry").value.trim(),
    country: document.getElementById("leadCountry").value.trim(),
    city: document.getElementById("leadCity").value.trim(),
    contact: document.getElementById("leadContact").value.trim(),
    instagram: document.getElementById("leadInstagram").value.trim(),
    email: document.getElementById("leadEmail").value.trim(),
    phone: document.getElementById("leadPhone").value.trim(),
    whatsapp: document.getElementById("leadWhatsapp").value.trim(),
    source: document.getElementById("leadSource").value,
    status: document.getElementById("leadStatus").value,
    dateContacted: document.getElementById("leadDateContacted").value,
    nextFollowup: document.getElementById("leadNextFollowup").value,
    value: Number(document.getElementById("leadValue").value)||0,
    notes: document.getElementById("leadNotes").value.trim()
  };
  if(!data.business){ alert("Business name is required."); return; }
  if(editingLeadId){
    const l = state.leads.find(x=>x.id===editingLeadId);
    Object.assign(l, data);
  } else {
    data.id = "lead_"+Date.now();
    state.leads.push(data);
  }
  save();
  closeLeadModal();
  renderCRM();
  renderCommand();
}

function deleteLead(){
  if(!editingLeadId) return;
  if(!confirm("Delete this lead? This cannot be undone.")) return;
  state.leads = state.leads.filter(x=>x.id!==editingLeadId);
  save();
  closeLeadModal();
  renderCRM();
}

/* ---------------------------------------------------------------------
   11. RENDER: MONEY
--------------------------------------------------------------------- */
function renderMoney(){
  const goal = state.settings.savingsGoal;
  const remaining = Math.max(0, goal - state.savings);
  const pct = clamp((state.savings/goal)*100,0,999);

  const start = new Date(state.settings.startDate+"T00:00:00");
  const now = new Date(TODAY_ISO()+"T00:00:00");
  const daysElapsed = Math.max(1, Math.round((now-start)/86400000)+1);
  const daysRemaining = Math.max(1, 30 - daysElapsed);
  const reqDaily = remaining/daysRemaining;
  const reqWeekly = reqDaily*7;

  document.getElementById("mSavings").textContent = fmtINR(state.savings);
  document.getElementById("mTarget").textContent = fmtINR(goal);
  document.getElementById("mRemaining").textContent = fmtINR(remaining);
  document.getElementById("mProgress").textContent = Math.round(pct)+"%";
  document.getElementById("mDaily").textContent = fmtINR(reqDaily);
  document.getElementById("mWeekly").textContent = fmtINR(reqWeekly);
  document.getElementById("mBar").style.width = clamp(pct,0,100)+"%";
  document.getElementById("mSavingsInput").value = state.savings;
  const reality = realityStatus();
  const relEl = document.getElementById("mReality");
  relEl.textContent = reality.label;
  relEl.className = "reality-tag " + reality.cls;

  // revenue rows
  const rr = document.getElementById("revenueRows");
  if(state.revenue.length===0){
    rr.innerHTML = `<p class="muted">No revenue entries yet.</p>`;
  } else {
    rr.innerHTML = state.revenue.slice().reverse().map(r=>`
      <div class="rev-row"><span>${escapeHTML(r.client)} <span class="muted small">(${r.date})</span></span><span class="${r.status}">${fmtINR(r.amount)} · ${r.status}</span></div>
    `).join("");
  }
  const collected = state.revenue.filter(r=>r.status==="collected").reduce((a,r)=>a+Number(r.amount),0);
  const pending = state.revenue.filter(r=>r.status==="pending").reduce((a,r)=>a+Number(r.amount),0);
  const clients = state.revenue.length;
  const avgDeal = clients ? Math.round((collected+pending)/clients) : 0;
  document.getElementById("mClients").textContent = clients;
  document.getElementById("mAvgDeal").textContent = fmtINR(avgDeal);
  document.getElementById("mCollected").textContent = fmtINR(collected);
  document.getElementById("mPending").textContent = fmtINR(pending);
}

/* ---------------------------------------------------------------------
   12. RENDER: DEEN
--------------------------------------------------------------------- */
function computeStreak(predicate){
  let streak = 0;
  for(let i=0;i<400;i++){
    const iso = isoDateNDaysAgo(i);
    const d = state.days[iso];
    if(d && predicate(d)) streak++;
    else break;
  }
  return streak;
}

function renderDeen(){
  const iso = TODAY_ISO();
  const d = getDay(iso);
  const list = document.getElementById("prayerList");
  list.innerHTML = PRAYERS.map(p=>`
    <div class="check-item ${d.prayers[p]?'done':''}">
      <input type="checkbox" data-prayer="${p}" ${d.prayers[p]?"checked":""}>
      <span>${PRAYER_LABELS[p]} — <span class="muted small">${state.settings.prayerTimes[p]}</span></span>
    </div>
  `).join("");
  list.querySelectorAll("[data-prayer]").forEach(cb=>{
    cb.addEventListener("change", e=>{
      d.prayers[e.target.dataset.prayer] = e.target.checked;
      save();
      renderDeen();
      renderCommand();
    });
  });
  document.getElementById("prayerCount").textContent = `${PRAYERS.filter(p=>d.prayers[p]).length}/5`;
  document.getElementById("prayerStreak").textContent = computeStreak(dd=>PRAYERS.every(p=>dd.prayers[p])) + " days";

  document.getElementById("quranPagesInput").value = d.quran||0;
  document.getElementById("quranCount").textContent = `${d.quran||0}/${state.settings.quranTarget}`;
  document.getElementById("quranStreak").textContent = computeStreak(dd=>(dd.quran||0) >= state.settings.quranTarget) + " days";
}

/* ---------------------------------------------------------------------
   13. RENDER: BODY
--------------------------------------------------------------------- */
function renderBody(){
  const iso = TODAY_ISO();
  const d = getDay(iso);
  const cl = document.getElementById("bodyChecklist");
  cl.innerHTML = BODY_ITEMS.map(it=>`
    <div class="check-item ${d.body[it.id]?'done':''}">
      <input type="checkbox" data-body="${it.id}" ${d.body[it.id]?"checked":""}>
      <span>${it.label}</span>
    </div>
  `).join("");
  cl.querySelectorAll("[data-body]").forEach(cb=>{
    cb.addEventListener("change", e=>{
      d.body[e.target.dataset.body] = e.target.checked;
      save();
      renderBody();
      renderCommand();
    });
  });
  document.getElementById("runDistance").value = d.body.runDistance ?? "";
  document.getElementById("runDuration").value = d.body.runDuration ?? "";
  document.getElementById("bodyweightInput").value = d.body.bodyweightKg ?? "";
}

/* ---------------------------------------------------------------------
   14. RENDER: FOOTBALL
--------------------------------------------------------------------- */
function renderFootball(){
  const iso = TODAY_ISO();
  const d = getDay(iso);
  if(Object.keys(d.football).length===0){
    FOOTBALL_ITEMS.forEach(it=>{ d.football[it.id]=false; });
  }
  const cl = document.getElementById("footballChecklist");
  cl.innerHTML = FOOTBALL_ITEMS.map(it=>`
    <div class="check-item ${d.football[it.id]?'done':''}">
      <input type="checkbox" data-fb="${it.id}" ${d.football[it.id]?"checked":""}>
      <span>${it.label}</span>
    </div>
  `).join("");
  cl.querySelectorAll("[data-fb]").forEach(cb=>{
    cb.addEventListener("change", e=>{
      d.football[e.target.dataset.fb] = e.target.checked;
      save();
      renderFootball();
      renderCommand();
    });
  });

  // weekly football score = % of last 7 days' football checklist completion
  const dates = last7Dates();
  let doneCount=0, total=0;
  dates.forEach(dt=>{
    const dd = state.days[dt];
    if(dd && Object.keys(dd.football).length){
      total += Object.keys(dd.football).length;
      doneCount += Object.values(dd.football).filter(Boolean).length;
    }
  });
  document.getElementById("weeklyFootballScore").textContent = total ? Math.round((doneCount/total)*100)+"%" : "0%";

  const hist = document.getElementById("matchHistory");
  if(state.matches.length===0){ hist.innerHTML=""; }
  else {
    hist.innerHTML = state.matches.slice().reverse().slice(0,10).map(m=>`
      <div class="log-entry"><div class="log-date">${m.date}</div>
      <p>Goals: ${m.goals} · Assists: ${m.assists} · Passes: ${m.passes} · Mistakes: ${m.mistakes} · Energy: ${m.energy}/10 · Confidence: ${m.confidence}/10${m.improve?`\nImprove: ${m.improve}`:""}</p></div>
    `).join("");
  }
}

/* ---------------------------------------------------------------------
   15. RENDER: GROOMING
--------------------------------------------------------------------- */
function renderGrooming(){
  const iso = TODAY_ISO();
  const d = getDay(iso);
  const dEl = document.getElementById("groomingDaily");
  dEl.innerHTML = GROOMING_DAILY.map(it=>`
    <div class="check-item ${d.grooming.daily[it.id]?'done':''}">
      <input type="checkbox" data-gd="${it.id}" ${d.grooming.daily[it.id]?"checked":""}>
      <span>${it.label}</span>
    </div>
  `).join("");
  dEl.querySelectorAll("[data-gd]").forEach(cb=>{
    cb.addEventListener("change", e=>{
      d.grooming.daily[e.target.dataset.gd] = e.target.checked;
      save(); renderGrooming(); renderCommand();
    });
  });
  const wEl = document.getElementById("groomingWeekly");
  wEl.innerHTML = GROOMING_WEEKLY.map(it=>`
    <div class="check-item ${d.grooming.weekly[it.id]?'done':''}">
      <input type="checkbox" data-gw="${it.id}" ${d.grooming.weekly[it.id]?"checked":""}>
      <span>${it.label}</span>
    </div>
  `).join("");
  wEl.querySelectorAll("[data-gw]").forEach(cb=>{
    cb.addEventListener("change", e=>{
      d.grooming.weekly[e.target.dataset.gw] = e.target.checked;
      save(); renderGrooming();
    });
  });
  const pct = Math.round((GROOMING_DAILY.filter(it=>d.grooming.daily[it.id]).length/GROOMING_DAILY.length)*100);
  document.getElementById("groomingScore").textContent = pct+"%";
}

/* ---------------------------------------------------------------------
   16. RENDER: JOURNAL
--------------------------------------------------------------------- */
function renderJournal(){
  const iso = TODAY_ISO();
  const d = getDay(iso);
  document.getElementById("journalDateLabel").textContent = fmtDateHuman(iso);
  document.getElementById("journalText").value = d.journal || "";

  const entries = Object.keys(state.days)
    .filter(k=>state.days[k].journal && state.days[k].journal.trim())
    .sort().reverse();
  const hist = document.getElementById("journalHistory");
  if(entries.length===0){ hist.innerHTML = `<p class="muted">No previous entries.</p>`; }
  else {
    hist.innerHTML = entries.map(k=>`
      <div class="log-entry"><div class="log-date">${k}</div><p>${escapeHTML(state.days[k].journal)}</p></div>
    `).join("");
  }
}

/* ---------------------------------------------------------------------
   17. RENDER: PROGRESS (charts)
--------------------------------------------------------------------- */
const chartGeometry = {}; // canvasId -> {pad, stepX, min, range, values, dates, unit}

function lineChart(canvas, values, color, dates, unit){
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height, pad=24;
  ctx.clearRect(0,0,w,h);
  if(values.length===0) return;
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const range = (max-min)||1;
  const stepX = (w-2*pad) / Math.max(1,values.length-1);
  chartGeometry[canvas.id] = { pad, stepX, min, range, values, dates, unit, h };
  // gridlines
  ctx.strokeStyle = "#1c1c1f";
  ctx.lineWidth=1;
  for(let i=0;i<=4;i++){
    const y = pad + (h-2*pad)*i/4;
    ctx.beginPath(); ctx.moveTo(pad,y); ctx.lineTo(w-pad,y); ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  values.forEach((v,i)=>{
    const x = pad + i*stepX;
    const y = h-pad - ((v-min)/range)*(h-2*pad);
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  });
  ctx.stroke();
  // points
  ctx.fillStyle = color;
  values.forEach((v,i)=>{
    const x = pad + i*stepX;
    const y = h-pad - ((v-min)/range)*(h-2*pad);
    ctx.beginPath(); ctx.arc(x,y,3,0,Math.PI*2); ctx.fill();
  });
}

function setupChartTooltip(canvasId){
  const canvas = document.getElementById(canvasId);
  const tip = document.getElementById("tt-"+canvasId);
  if(!canvas || !tip) return;
  canvas.addEventListener("mousemove", e=>{
    const geo = chartGeometry[canvasId];
    if(!geo || geo.values.length===0) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const xOnCanvas = (e.clientX - rect.left) * scaleX;
    let idx = Math.round((xOnCanvas - geo.pad) / geo.stepX);
    idx = clamp(idx, 0, geo.values.length-1);
    const val = geo.values[idx];
    const dateLabel = geo.dates[idx] ? fmtDateHuman(geo.dates[idx]) : "";
    const valLabel = canvasId==="chartRevenue" ? fmtINR(val) : `${val}${geo.unit||""}`;
    tip.querySelector(".tt-date")?.remove();
    tip.querySelector(".tt-val")?.remove();
    tip.innerHTML = `<div class="tt-date">${dateLabel}</div><div class="tt-val">${valLabel}</div>`;
    tip.classList.add("show");
    const leftPct = (e.clientX - rect.left) / rect.width * 100;
    tip.style.left = clamp(leftPct, 8, 88) + "%";
    tip.style.top = "6px";
  });
  canvas.addEventListener("mouseleave", ()=> tip.classList.remove("show"));
}

let currentRange = 7;
let tooltipsBound = false;
function renderProgress(range){
  currentRange = range || currentRange;
  const dates = rangeDates(currentRange);
  const scores = dates.map(iso=>Math.round(scoreForDay(iso).total));
  const calls = dates.map(iso=>getDay(iso).counters.calls||0);
  const outreach = dates.map(iso=>getDay(iso).counters.outreach||0);
  const revenue = dates.map(iso=>state.revenue.filter(r=>r.date===iso).reduce((a,r)=>a+Number(r.amount),0));
  const prayers = dates.map(iso=>PRAYERS.filter(p=>getDay(iso).prayers[p]).length);

  lineChart(document.getElementById("chartScore"), scores, "#e1362f", dates, " score");
  lineChart(document.getElementById("chartCalls"), calls, "#e8a33d", dates, " calls");
  lineChart(document.getElementById("chartOutreach"), outreach, "#34c77b", dates, " outreach");
  lineChart(document.getElementById("chartRevenue"), revenue, "#e1362f", dates, "");
  lineChart(document.getElementById("chartPrayers"), prayers, "#8a8a8e", dates, "/5");

  if(!tooltipsBound){
    ["chartScore","chartCalls","chartOutreach","chartRevenue","chartPrayers"].forEach(setupChartTooltip);
    tooltipsBound = true;
  }
}

/* ---------------------------------------------------------------------
   18. RENDER: 90-DAY CALENDAR
--------------------------------------------------------------------- */
function renderCalendar90(){
  const start = new Date(state.settings.startDate+"T00:00:00");
  const grid = document.getElementById("cal90Grid");
  let html = "";
  for(let i=0;i<90;i++){
    const d = new Date(start);
    d.setDate(d.getDate()+i);
    const iso = d.toISOString().slice(0,10);
    const isFuture = iso > TODAY_ISO();
    let cls = "future", label = i+1;
    if(!isFuture){
      const rec = state.days[iso];
      if(rec){
        const s = scoreForDay(iso).total;
        if(s>=70) cls="won";
        else if(s>=35) cls="partial";
        else cls="missed";
      } else {
        cls = "missed";
      }
    }
    html += `<div class="cal90-cell ${cls}" title="${iso}">${label}</div>`;
  }
  grid.innerHTML = html;
}

/* ---------------------------------------------------------------------
   19. RENDER: WEEKLY REVIEW
--------------------------------------------------------------------- */
function renderWeekly(){
  const dates = last7Dates();
  let calls=0,outreach=0,demos=0,meetings=0,closed=0,revenue=0,scoreSum=0,prayerSum=0,quranSum=0,workoutDays=0,footballSessions=0,groomingSum=0;
  dates.forEach(iso=>{
    const d = getDay(iso);
    calls += d.counters.calls||0;
    outreach += d.counters.outreach||0;
    demos += d.counters.demosSent||0;
    meetings += d.counters.meetings||0;
    closed += d.counters.closed||0;
    scoreSum += scoreForDay(iso).total;
    prayerSum += PRAYERS.filter(p=>d.prayers[p]).length;
    quranSum += (d.quran||0) >= state.settings.quranTarget ? 1 : 0;
    workoutDays += BODY_ITEMS.some(b=>d.body[b.id]) ? 1 : 0;
    footballSessions += Object.values(d.football).some(Boolean) ? 1 : 0;
    groomingSum += GROOMING_DAILY.filter(g=>d.grooming.daily[g.id]).length / GROOMING_DAILY.length;
  });
  revenue = state.revenue.filter(r=>dates.includes(r.date)).reduce((a,r)=>a+Number(r.amount),0);

  document.getElementById("weeklyStats").innerHTML = `
    <div><span>Total Calls</span><strong>${calls}</strong></div>
    <div><span>Total Outreach</span><strong>${outreach}</strong></div>
    <div><span>Total Demos</span><strong>${demos}</strong></div>
    <div><span>Total Meetings</span><strong>${meetings}</strong></div>
    <div><span>Clients Closed</span><strong>${closed}</strong></div>
    <div><span>Revenue</span><strong>${fmtINR(revenue)}</strong></div>
    <div><span>Current Savings</span><strong>${fmtINR(state.savings)}</strong></div>
    <div><span>Avg Daily Score</span><strong>${Math.round(scoreSum/7)}</strong></div>
    <div><span>Prayer %</span><strong>${Math.round((prayerSum/35)*100)}%</strong></div>
    <div><span>Quran %</span><strong>${Math.round((quranSum/7)*100)}%</strong></div>
    <div><span>Workout Days</span><strong>${workoutDays}/7</strong></div>
    <div><span>Football Sessions</span><strong>${footballSessions}</strong></div>
    <div><span>Grooming %</span><strong>${Math.round((groomingSum/7)*100)}%</strong></div>
  `;

  const hist = document.getElementById("weeklyHistory");
  if(state.weeklyReviews.length===0){ hist.innerHTML=""; }
  else {
    hist.innerHTML = state.weeklyReviews.slice().reverse().map(w=>`
      <div class="log-entry"><div class="log-date">Week of ${w.weekStart}</div>
      <p><strong>Worked:</strong> ${escapeHTML(w.worked)}<br><strong>Didn't:</strong> ${escapeHTML(w.didnt)}<br><strong>Change:</strong> ${escapeHTML(w.change)}</p></div>
    `).join("");
  }
}

/* ---------------------------------------------------------------------
   20. RENDER: SETTINGS
--------------------------------------------------------------------- */
function renderSettings(){
  const s = state.settings;
  document.getElementById("setName").value = s.name;
  document.getElementById("setAge").value = s.age;
  document.getElementById("setCollegeStart").value = s.collegeStart;
  document.getElementById("setCollegeEnd").value = s.collegeEnd;
  document.getElementById("setMatchDay").value = s.matchDay;
  document.getElementById("setStartDate").value = s.startDate;
  document.getElementById("setCallsTarget").value = s.callsTarget;
  document.getElementById("setOutreachTarget").value = s.outreachTarget;
  document.getElementById("setAvgTicket").value = s.avgTicket;
  document.getElementById("setIntlPrice").value = s.intlPrice;
  document.getElementById("setSavingsGoal").value = s.savingsGoal;
  document.getElementById("setCarGoal").value = s.carGoal;
  document.getElementById("setQuranTarget").value = s.quranTarget;
  document.getElementById("setFajr").value = s.prayerTimes.fajr;
  document.getElementById("setDhuhr").value = s.prayerTimes.dhuhr;
  document.getElementById("setAsr").value = s.prayerTimes.asr;
  document.getElementById("setMaghrib").value = s.prayerTimes.maghrib;
  document.getElementById("setIsha").value = s.prayerTimes.isha;
  document.getElementById("setWBusiness").value = s.weights.business;
  document.getElementById("setWDeen").value = s.weights.deen;
  document.getElementById("setWBody").value = s.weights.body;
  document.getElementById("setWFootball").value = s.weights.football;
  document.getElementById("setWGrooming").value = s.weights.grooming;
  updateWeightTotal();
  document.querySelectorAll("[data-theme]").forEach(b=>b.classList.toggle("active", b.dataset.theme===s.theme));
}

function updateWeightTotal(){
  const total = ["setWBusiness","setWDeen","setWBody","setWFootball","setWGrooming"]
    .reduce((a,id)=>a+(Number(document.getElementById(id).value)||0),0);
  document.getElementById("weightTotal").textContent = total;
}

function saveSettingsFromForm(){
  const s = state.settings;
  s.name = document.getElementById("setName").value.trim();
  s.age = Number(document.getElementById("setAge").value)||s.age;
  s.collegeStart = document.getElementById("setCollegeStart").value;
  s.collegeEnd = document.getElementById("setCollegeEnd").value;
  s.matchDay = Number(document.getElementById("setMatchDay").value);
  s.startDate = document.getElementById("setStartDate").value || s.startDate;
  s.callsTarget = Number(document.getElementById("setCallsTarget").value)||25;
  s.outreachTarget = Number(document.getElementById("setOutreachTarget").value)||50;
  s.avgTicket = Number(document.getElementById("setAvgTicket").value)||6000;
  s.intlPrice = Number(document.getElementById("setIntlPrice").value)||700;
  s.savingsGoal = Number(document.getElementById("setSavingsGoal").value)||500000;
  s.carGoal = Number(document.getElementById("setCarGoal").value)||200000;
  s.quranTarget = Number(document.getElementById("setQuranTarget").value)||2;
  s.prayerTimes = {
    fajr: document.getElementById("setFajr").value,
    dhuhr: document.getElementById("setDhuhr").value,
    asr: document.getElementById("setAsr").value,
    maghrib: document.getElementById("setMaghrib").value,
    isha: document.getElementById("setIsha").value
  };
  s.weights = {
    business: Number(document.getElementById("setWBusiness").value)||0,
    deen: Number(document.getElementById("setWDeen").value)||0,
    body: Number(document.getElementById("setWBody").value)||0,
    football: Number(document.getElementById("setWFootball").value)||0,
    grooming: Number(document.getElementById("setWGrooming").value)||0
  };
  save();
  renderCommand();
  alert("Settings saved.");
}

/* ---------------------------------------------------------------------
   21. DATA EXPORT / IMPORT / RESET
--------------------------------------------------------------------- */
function exportData(){
  const blob = new Blob([JSON.stringify(state,null,2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `comeback-os-backup-${TODAY_ISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importData(file){
  const reader = new FileReader();
  reader.onload = e=>{
    try{
      const parsed = JSON.parse(e.target.result);
      if(!parsed || typeof parsed !== "object") throw new Error("invalid");
      if(!confirm("Import this data? It will replace everything currently stored.")) return;
      state = parsed;
      state.settings = Object.assign({}, DEFAULT_SETTINGS, state.settings||{});
      save();
      switchView("command");
      alert("Data imported successfully.");
    }catch(err){
      alert("Could not import this file. Make sure it's a valid Comeback OS export.");
    }
  };
  reader.readAsText(file);
}

function resetData(){
  if(!confirm("This will permanently delete ALL data (leads, revenue, logs, settings). Type OK to confirm you understand this cannot be undone.")) return;
  if(!confirm("Are you absolutely sure? This is your last chance to cancel.")) return;
  state = freshState();
  save();
  switchView("command");
}

/* ---------------------------------------------------------------------
   21b. NOTES WIDGET (reusable across every view, max 20 per view)
--------------------------------------------------------------------- */
const NOTES_MAX = 20;

function renderNotesWidget(key){
  const container = document.getElementById("notes-"+key);
  if(!container) return;
  const list = state.notes[key] || [];
  let html = "";
  if(list.length===0){
    html += `<p class="notes-empty">No notes yet. Add up to ${NOTES_MAX} — reminders, ideas, anything.</p>`;
  } else {
    html += list.map(n=>`
      <div class="note-row ${n.done?'done':''}">
        <input type="checkbox" data-note-toggle="${n.id}" ${n.done?"checked":""}>
        <span>${escapeHTML(n.text)}</span>
        <button class="note-del" data-note-del="${n.id}" title="Delete note">×</button>
      </div>
    `).join("");
  }
  html += `
    <div class="note-add-row">
      <input type="text" maxlength="140" placeholder="Add a note..." data-note-input="${key}">
      <button class="btn" data-note-add="${key}">Add</button>
    </div>
    <div class="notes-count">${list.length}/${NOTES_MAX}</div>
  `;
  container.innerHTML = html;

  container.querySelectorAll("[data-note-toggle]").forEach(cb=>{
    cb.addEventListener("change", e=>{
      const n = list.find(x=>x.id===e.target.dataset.noteToggle);
      if(n){ n.done = e.target.checked; save(); renderNotesWidget(key); }
    });
  });
  container.querySelectorAll("[data-note-del]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      state.notes[key] = list.filter(x=>x.id!==btn.dataset.noteDel);
      save();
      renderNotesWidget(key);
    });
  });
  const addBtn = container.querySelector("[data-note-add]");
  const addInput = container.querySelector("[data-note-input]");
  function doAdd(){
    const text = addInput.value.trim();
    if(!text) return;
    if(!state.notes[key]) state.notes[key] = [];
    if(state.notes[key].length >= NOTES_MAX){ alert(`Limit of ${NOTES_MAX} notes per page reached. Delete one to add another.`); return; }
    state.notes[key].push({ id:"note_"+Date.now(), text, done:false });
    save();
    renderNotesWidget(key);
  }
  if(addBtn) addBtn.addEventListener("click", doAdd);
  if(addInput) addInput.addEventListener("keydown", e=>{ if(e.key==="Enter") doAdd(); });
}

/* ---------------------------------------------------------------------
   21c. LIVE CLOCK + MIDNIGHT ROLLOVER
--------------------------------------------------------------------- */
let lastKnownDate = TODAY_ISO();
function tickClock(){
  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-IN", { hour:"2-digit", minute:"2-digit", second:"2-digit", hour12:true });
  const dateStr = now.toLocaleDateString("en-IN", { weekday:"short", day:"numeric", month:"short" });
  const full = `${dateStr} · ${timeStr}`;
  const a = document.getElementById("liveClockText");
  const b = document.getElementById("liveClockTextMobile");
  if(a) a.textContent = full;
  if(b) b.textContent = full;

  const nowISO = TODAY_ISO();
  if(nowISO !== lastKnownDate){
    lastKnownDate = nowISO;
    // day rolled over at midnight — refresh whatever view is active so Day X/90,
    // must-wins, prayers etc. all point at the new day's (empty) record.
    const activeView = document.querySelector(".nav-item.active, .bn-item.active");
    renderView(activeView ? activeView.dataset.view : "command");
  }
}

/* ---------------------------------------------------------------------
   22. EVENT BINDING
--------------------------------------------------------------------- */
function bindNav(){
  document.querySelectorAll(".nav-item, .bn-item[data-view]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      switchView(btn.dataset.view);
      closeDrawer();
    });
  });
  const hamburger = document.getElementById("hamburgerBtn");
  const moreBtn = document.getElementById("moreMenuBtn");
  const backdrop = document.getElementById("drawerBackdrop");
  const closeBtn = document.getElementById("drawerClose");
  if(hamburger) hamburger.addEventListener("click", openDrawer);
  if(moreBtn) moreBtn.addEventListener("click", openDrawer);
  if(closeBtn) closeBtn.addEventListener("click", closeDrawer);
  if(backdrop) backdrop.addEventListener("click", e=>{ if(e.target.id==="drawerBackdrop") closeDrawer(); });
}
function openDrawer(){ document.getElementById("drawerBackdrop").classList.add("show"); }
function closeDrawer(){ document.getElementById("drawerBackdrop").classList.remove("show"); }

function bindToday(){
  document.getElementById("saveMorningBtn").addEventListener("click", ()=>{
    const d = getDay(TODAY_ISO());
    d.morning = {
      energy: Number(document.getElementById("miEnergy").value)||null,
      priority: document.getElementById("miPriority").value.trim(),
      calls: Number(document.getElementById("miCalls").value)||null,
      outreach: Number(document.getElementById("miOutreach").value)||null,
      obstacle: document.getElementById("miObstacle").value.trim()
    };
    save();
    alert("Morning check-in saved.");
  });

  document.getElementById("saveDayNoteBtn").addEventListener("click", ()=>{
    const d = getDay(TODAY_ISO());
    d.energy = Number(document.getElementById("dayEnergy").value)||null;
    d.focus = Number(document.getElementById("dayFocus").value)||null;
    d.mood = Number(document.getElementById("dayMood").value)||null;
    d.whatHappened = document.getElementById("dayWhatHappened").value;
    save();
    alert("Saved.");
  });

  document.getElementById("saveEveningBtn").addEventListener("click", ()=>{
    const iso = TODAY_ISO();
    const d = getDay(iso);
    d.evening = {
      calls: Number(document.getElementById("evCalls").value)||0,
      outreach: Number(document.getElementById("evOutreach").value)||0,
      demos: Number(document.getElementById("evDemos").value)||0,
      followups: Number(document.getElementById("evFollowups").value)||0,
      revenue: Number(document.getElementById("evRevenue").value)||0,
      energy: Number(document.getElementById("evEnergy").value)||null,
      focus: Number(document.getElementById("evFocus").value)||null,
      prayed: document.getElementById("evPrayed").value,
      quran: Number(document.getElementById("evQuran").value)||0,
      workout: document.getElementById("evWorkout").value,
      football: document.getElementById("evFootball").value,
      grooming: document.getElementById("evGrooming").value,
      good: document.getElementById("evGood").value.trim(),
      bad: document.getElementById("evBad").value.trim(),
      tomorrow: document.getElementById("evTomorrow").value.trim()
    };
    save();
    const s = scoreForDay(iso);
    const banner = document.getElementById("dayResultBanner");
    const mw = defaultMustWins(iso);
    const allDone = mw.every(m=>m.done || d.mustWinsCustom[m.id]);
    banner.classList.add("show");
    if(Math.round(s.total)>=90){ banner.textContent="PERFECT EXECUTION"; banner.className="day-result show perfect"; }
    else if(allDone){ banner.textContent="DAY WON ✓"; banner.className="day-result show won"; }
    else { banner.textContent="RESET. TOMORROW IS ANOTHER DAY."; banner.className="day-result show reset"; }
    renderCommand();
  });
}

function bindBusinessMisc(){
  bindCounters();
}

function bindCRM(){
  document.getElementById("addLeadBtn").addEventListener("click", ()=>openLeadModal(null));
  document.getElementById("leadModalClose").addEventListener("click", closeLeadModal);
  document.getElementById("saveLeadBtn").addEventListener("click", saveLeadFromModal);
  document.getElementById("deleteLeadBtn").addEventListener("click", deleteLead);
  document.getElementById("leadModalBackdrop").addEventListener("click", e=>{
    if(e.target.id==="leadModalBackdrop") closeLeadModal();
  });
  document.getElementById("crmSearch").addEventListener("input", renderCRM);
  document.getElementById("crmStatusFilter").addEventListener("change", renderCRM);
}

function bindMoney(){
  document.getElementById("saveSavingsBtn").addEventListener("click", ()=>{
    state.savings = Number(document.getElementById("mSavingsInput").value)||0;
    save();
    renderMoney();
    renderCommand();
  });
  document.getElementById("addRevenueBtn").addEventListener("click", ()=>{
    const client = document.getElementById("revClient").value.trim();
    const amount = Number(document.getElementById("revAmount").value);
    const status = document.getElementById("revStatus").value;
    if(!client || !amount){ alert("Enter a client name and amount."); return; }
    state.revenue.push({ id:"rev_"+Date.now(), client, amount, status, date:TODAY_ISO() });
    if(status==="collected") state.savings += amount;
    document.getElementById("revClient").value = "";
    document.getElementById("revAmount").value = "";
    save();
    renderMoney();
    renderCommand();
  });
}

function bindDeen(){
  document.getElementById("saveQuranBtn").addEventListener("click", ()=>{
    const d = getDay(TODAY_ISO());
    d.quran = Number(document.getElementById("quranPagesInput").value)||0;
    save();
    renderDeen();
    renderCommand();
  });
}

function bindBody(){
  document.getElementById("saveRunBtn").addEventListener("click", ()=>{
    const d = getDay(TODAY_ISO());
    d.body.runDistance = Number(document.getElementById("runDistance").value)||null;
    d.body.runDuration = Number(document.getElementById("runDuration").value)||null;
    d.body.run = true;
    save();
    renderBody();
    renderCommand();
  });
  document.getElementById("saveBodyweightBtn").addEventListener("click", ()=>{
    const val = Number(document.getElementById("bodyweightInput").value);
    if(!val){ alert("Enter your current weight in kg first."); return; }
    const d = getDay(TODAY_ISO());
    d.body.bodyweightKg = val;
    save();
    renderBody();
    alert("Bodyweight saved: " + val + " kg");
  });
}

function bindFootball(){
  document.getElementById("saveMatchBtn").addEventListener("click", ()=>{
    const m = {
      date: TODAY_ISO(),
      goals: Number(document.getElementById("matchGoals").value)||0,
      assists: Number(document.getElementById("matchAssists").value)||0,
      passes: Number(document.getElementById("matchPasses").value)||0,
      mistakes: Number(document.getElementById("matchMistakes").value)||0,
      energy: Number(document.getElementById("matchEnergy").value)||null,
      confidence: Number(document.getElementById("matchConfidence").value)||null,
      improve: document.getElementById("matchImprove").value.trim()
    };
    state.matches.push(m);
    save();
    ["matchGoals","matchAssists","matchPasses","matchMistakes","matchEnergy","matchConfidence","matchImprove"].forEach(id=>document.getElementById(id).value="");
    renderFootball();
  });
}

function bindJournal(){
  document.getElementById("saveJournalBtn").addEventListener("click", ()=>{
    const d = getDay(TODAY_ISO());
    d.journal = document.getElementById("journalText").value;
    save();
    renderJournal();
  });
}

function bindProgress(){
  document.querySelectorAll(".chip[data-range]").forEach(chip=>{
    chip.addEventListener("click", ()=>{
      document.querySelectorAll(".chip[data-range]").forEach(c=>c.classList.remove("active"));
      chip.classList.add("active");
      renderProgress(Number(chip.dataset.range));
    });
  });
}

function bindWeekly(){
  document.getElementById("saveWeeklyBtn").addEventListener("click", ()=>{
    state.weeklyReviews.push({
      weekStart: last7Dates()[0],
      worked: document.getElementById("wrWorked").value.trim(),
      didnt: document.getElementById("wrDidnt").value.trim(),
      change: document.getElementById("wrChange").value.trim()
    });
    save();
    ["wrWorked","wrDidnt","wrChange"].forEach(id=>document.getElementById(id).value="");
    renderWeekly();
  });
}

function bindSettings(){
  document.getElementById("saveSettingsBtn").addEventListener("click", saveSettingsFromForm);
  ["setWBusiness","setWDeen","setWBody","setWFootball","setWGrooming"].forEach(id=>{
    document.getElementById(id).addEventListener("input", updateWeightTotal);
  });
  document.querySelectorAll("[data-theme]").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      document.querySelectorAll("[data-theme]").forEach(b=>b.classList.remove("active"));
      btn.classList.add("active");
      state.settings.theme = btn.dataset.theme;
      document.body.classList.toggle("contrast-theme", btn.dataset.theme==="contrast");
      save();
    });
  });
  document.getElementById("exportDataBtn").addEventListener("click", exportData);
  document.getElementById("importDataInput").addEventListener("change", e=>{
    if(e.target.files[0]) importData(e.target.files[0]);
  });
  document.getElementById("resetDataBtn").addEventListener("click", resetData);
}

/* ---------------------------------------------------------------------
   23. INIT
--------------------------------------------------------------------- */
function init(){
  load();
  bindNav();
  bindToday();
  bindBusinessMisc();
  bindCRM();
  bindMoney();
  bindDeen();
  bindBody();
  bindFootball();
  bindJournal();
  bindProgress();
  bindWeekly();
  bindSettings();
  switchView("command");
  tickClock();
  setInterval(tickClock, 1000);
}

document.addEventListener("DOMContentLoaded", init);

})();
