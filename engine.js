(function(root){
'use strict';
const pad=n=>String(n).padStart(2,'0');
const day=d=>{d=d instanceof Date?d:new Date(d);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
const date=s=>{const [y,m,d]=String(s).split('-').map(Number);return new Date(y,m-1,d)};
const next=s=>{let d=date(s);d.setDate(d.getDate()+1);return day(d)};
const validDay=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;let d=date(s);return Number.isFinite(+d)&&day(d)===s};
const mins=(a,b)=>Math.max(0,Math.round((b-a)/60000));
const actions=['in','remote','out'];
const types=['office','remote','leave','vacation','sickness','holiday'];
const validSchedule=a=>Array.isArray(a)&&a.length===7&&a.every(n=>Number.isInteger(n)&&n>=0&&n<=1440);
function parsePunch(t){let [tag,action,stamp,...extra]=t.trim().split('|');if(tag!=='REGISTROMIO'||!actions.includes(action)||extra.length||!/^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?(?:Z|[+-][0-9]{2}:?[0-9]{2})$/.test(stamp)||!Number.isFinite(Date.parse(stamp)))throw Error('Timbratura non valida');let at=new Date(stamp).toISOString();return {id:'p:'+action+':'+at,action,at}}
function punches(events){let sessions=[],issues=[],open=null;for(let p of [...events].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id))){if(p.action==='out'){if(!open||Date.parse(p.at)<=Date.parse(open.at)){issues.push(p);continue}sessions.push({id:open.id,type:open.action==='remote'?'remote':'office',start:open.at,end:p.at,punch:true});open=null}else if(open){issues.push(p)}else open=p}return {sessions,issues,open}}
function bounds(period,s){let d=date(s),a=new Date(d),b=new Date(d);if(period==='week'){a.setDate(a.getDate()-(a.getDay()+6)%7);b=new Date(a);b.setDate(b.getDate()+7)}else if(period==='month'){a.setDate(1);b=new Date(a);b.setMonth(b.getMonth()+1)}else if(period==='year'){a.setMonth(0,1);b=new Date(a);b.setFullYear(b.getFullYear()+1)}else b.setDate(b.getDate()+1);return [day(a),day(b)]}
function easterSunday(year){const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),dayNum=((h+l-7*m+114)%31)+1;return new Date(year,month-1,dayNum)}
function nationalHolidays(year){let list=[
 [`${year}-01-01`,'Capodanno'],[`${year}-01-06`,'Epifania'],
 [`${year}-04-25`,'Festa della Liberazione'],[`${year}-05-01`,'Festa dei Lavoratori'],
 [`${year}-06-02`,'Festa della Repubblica'],[`${year}-08-15`,'Ferragosto'],
 [`${year}-11-01`,'Tutti i Santi'],[`${year}-12-08`,'Immacolata Concezione'],
 [`${year}-12-25`,'Natale'],[`${year}-12-26`,'Santo Stefano']
 ];let easter=easterSunday(year),monday=new Date(easter);monday.setDate(monday.getDate()+1);list.push([day(easter),'Pasqua'],[day(monday),'Lunedì dell’Angelo (Pasquetta)']);return new Map(list)}
function holidayInfo(s,state){let names=[];const y=date(s).getFullYear(),nat=nationalHolidays(y).get(s);if(nat)names.push(nat);for(let h of state.customHolidays||[]){if(h.date===s||(h.annual&&h.month===date(s).getMonth()+1&&h.day===date(s).getDate()))names.push(h.name)}for(let x of state.entries||[]){if(x.type==='holiday'&&x.day===s)names.push(x.name||'Festività personalizzata')}return {isHoliday:names.length>0,names:[...new Set(names)]}}
function scheduleForDay(state,s){let all=(state.scheduleHistory||[]).slice().sort((a,b)=>a.from.localeCompare(b.from)),history=all.filter(x=>x.from<=s);return (history.length?history[history.length-1].schedule:all.length?all[0].schedule:state.schedule).slice()}
function dayMeta(state,s){let schedule=scheduleForDay(state,s),planned=schedule[(date(s).getDay()+6)%7]||0,holiday=holidayInfo(s,state);return {day:s,schedule,planned,isHoliday:holiday.isHoliday,holidayNames:holiday.names,isRestDay:planned===0}}
function stats(state,period,selected,now=new Date()){
 let [start,end]=bounds(period,selected),today=day(now),p=punches(state.events),items=[...state.entries.filter(x=>['office','remote'].includes(x.type)),...p.sessions];
 // The planned hours describe the entire selected calendar period, independently of trackingStart or today's date.
 let periodTargets={ordinaryTarget:0,holidayTarget:0,target:0,holidayDays:0,restDays:0};
 for(let s=start;s<end;s=next(s)){let meta=dayMeta(state,s);periodTargets.target+=meta.planned;if(meta.isHoliday){periodTargets.holidayTarget+=meta.planned;periodTargets.holidayDays++}else periodTargets.ordinaryTarget+=meta.planned;if(meta.isRestDay)periodTargets.restDays++}
 let out={worked:0,ordinaryWorked:0,ordinaryTarget:periodTargets.ordinaryTarget,holidayTarget:periodTargets.holidayTarget,office:0,remote:0,remoteDays:0,target:periodTargets.target,leave:0,leaveRecorded:0,vacation:0,vacationDays:0,sickness:0,sicknessDays:0,holiday:0,holidayDays:periodTargets.holidayDays,holidayWork:0,restWork:0,restDays:periodTargets.restDays,extra:0,missing:0,balance:0,covered:0,days:[],overlaps:0,conflicts:[],incomplete:false,open:p.open};
 // Iterate through every date so future vacation, leave and sickness requests appear in details and period summaries.
 // Only elapsed dates contribute to the current balance: future working days are not yet missing hours.
 for(let s=start;s<end;s=next(s)){
  let elapsed=s<=today,a=+date(s),b=+date(next(s)),intervals=items.map(x=>({type:x.type,a:Math.max(a,Date.parse(x.start)),b:Math.min(b,Date.parse(x.end))})).filter(x=>x.b>x.a).sort((x,y)=>x.a-y.a||x.b-y.b),office=0,remote=0,last=a;
  for(let x of intervals){if(x.a<last)out.overlaps++;let m=mins(Math.max(last,x.a),x.b);if(x.type==='remote')remote+=m;else office+=m;last=Math.max(last,x.b)}
  const meta=dayMeta(state,s),target=meta.planned,worked=office+remote,abs=state.entries.filter(x=>x.day===s),vacEntry=abs.some(x=>x.type==='vacation'),sicknessEntry=abs.some(x=>x.type==='sickness'),leaveRecorded=abs.filter(x=>x.type==='leave').reduce((n,x)=>n+x.minutes,0),hasHoliday=meta.isHoliday;
  let sickness=(!hasHoliday&&target>0&&sicknessEntry)?target:0;
  let vacation=(!hasHoliday&&target>0&&!sicknessEntry&&vacEntry)?target:0;
  let leave=(!hasHoliday&&target>0&&!sicknessEntry&&!vacation)?leaveRecorded:0;
  let holiday=hasHoliday?target:0;
  let ordinaryWorked=(!hasHoliday&&target>0)?worked:0;
  let holidayWork=hasHoliday?worked:0;
  let restWork=(!hasHoliday&&target===0)?worked:0;
  // Future dates are planned, not overdue: their balance/missing hours remain zero until the day passes.
  let delta=(!elapsed||hasHoliday||target===0)?0:ordinaryWorked+sickness+vacation+leave-target;
  let extra=Math.max(0,delta),missing=Math.max(0,-delta),covered=hasHoliday?holiday:ordinaryWorked+sickness+vacation+leave;
  let conflicts=[];
  if(hasHoliday&&vacEntry)conflicts.push('Ferie non conteggiate: la data è festiva.');
  if(hasHoliday&&leaveRecorded)conflicts.push('Permesso non riconosciuto: la data è festiva.');
  if(target===0&&!hasHoliday&&vacEntry)conflicts.push('Ferie non conteggiate: la data è di riposo.');
  if(target===0&&!hasHoliday&&leaveRecorded)conflicts.push('Permesso non riconosciuto: la data è di riposo.');
  if(sicknessEntry&&vacEntry)conflicts.push('Malattia e ferie presenti nello stesso giorno: è stata data precedenza alla malattia.');
  if(sicknessEntry&&leaveRecorded)conflicts.push('Malattia e permesso presenti nello stesso giorno: è stata data precedenza alla malattia.');
  if(sicknessEntry&&worked)conflicts.push('Lavoro registrato in una giornata di malattia: verifica la registrazione.');
  if(vacation&&leaveRecorded)conflicts.push('Ferie e permesso presenti nello stesso giorno: è stata data precedenza alle ferie.');
  if(vacation&&worked)conflicts.push('Lavoro registrato in una giornata di ferie: verifica la registrazione.');
  let incomplete=!!(p.open&&day(p.open.at)===s);
  let ordinaryTarget=hasHoliday?0:target,holidayTarget=hasHoliday?target:0;
  let values={worked,ordinaryWorked,ordinaryTarget,holidayTarget,office,remote,target,leave,leaveRecorded,vacation,sickness,sicknessDays:sicknessEntry?1:0,holiday,holidayWork,restWork,extra,missing,balance:delta,covered,remoteDays:remote>0?1:0,vacationDays:vacation>0?1:0,holidayDays:hasHoliday?1:0,restDays:target===0?1:0,isHoliday:hasHoliday,holidayNames:meta.holidayNames,isRestDay:meta.isRestDay,incomplete,conflicts};
  for(let k of ['worked','ordinaryWorked','office','remote','leave','leaveRecorded','vacation','vacationDays','sickness','sicknessDays','holiday','holidayWork','restWork','extra','missing','balance','covered','remoteDays'])out[k]+=values[k];
  if(conflicts.length)out.conflicts.push({day:s,messages:conflicts});
  if(incomplete)out.incomplete=true;
  out.days.push({day:s,...values});
 }
 return out;
}
function initial(){let start=day(new Date()),schedule=[432,432,432,432,432,0,0];return {version:2,trackingStart:start,schedule:schedule.slice(),scheduleHistory:[{from:start,schedule:schedule.slice()}],customHolidays:[],entries:[],events:[]}}
function validate(input){
 if(!input||![1,2].includes(input.version)||!validDay(input.trackingStart)||!validSchedule(input.schedule)||!Array.isArray(input.events)||!Array.isArray(input.entries))throw Error('Archivio non valido');
 let s=JSON.parse(JSON.stringify(input));
 if(!s.scheduleHistory)s.scheduleHistory=[{from:s.trackingStart,schedule:s.schedule.slice()}];
 if(!Array.isArray(s.scheduleHistory)||!s.scheduleHistory.length)throw Error('Storico orari non valido');
 let seenDates=new Set();for(let x of s.scheduleHistory){if(!x||!validDay(x.from)||!validSchedule(x.schedule)||seenDates.has(x.from))throw Error('Storico orari non valido');seenDates.add(x.from)}
 s.scheduleHistory.sort((a,b)=>a.from.localeCompare(b.from));s.schedule=s.scheduleHistory[s.scheduleHistory.length-1].schedule.slice();
 if(!Array.isArray(s.customHolidays))s.customHolidays=[];
 let customIds=new Set();for(let h of s.customHolidays){if(!h||typeof h.id!=='string'||customIds.has(h.id)||typeof h.name!=='string'||!h.name.trim())throw Error('Festività personalizzata non valida');customIds.add(h.id);if(h.annual){if(!Number.isInteger(h.month)||h.month<1||h.month>12||!Number.isInteger(h.day)||h.day<1||h.day>31||!validDay(`2000-${pad(h.month)}-${pad(h.day)}`))throw Error('Data della festività non valida')}else if(!validDay(h.date))throw Error('Data della festività non valida')}
 let ids=new Set();for(let x of [...s.events,...s.entries]){if(!x||typeof x.id!=='string'||ids.has(x.id))throw Error('Identificativo non valido');ids.add(x.id)}
 for(let x of s.events){if(!actions.includes(x.action)||!Number.isFinite(Date.parse(x.at)))throw Error('Timbratura non valida')}
 for(let x of s.entries){if(!types.includes(x.type))throw Error('Tipo non valido');if(['office','remote'].includes(x.type)){if(!Number.isFinite(Date.parse(x.start))||!Number.isFinite(Date.parse(x.end))||Date.parse(x.end)<=Date.parse(x.start))throw Error('Turno non valido')}else if(!validDay(x.day)||(x.type==='leave'&&(!Number.isInteger(x.minutes)||x.minutes<1||x.minutes>1440))||(x.type==='holiday'&&x.name!==undefined&&typeof x.name!=='string'))throw Error('Assenza non valida')}
 s.version=2;return s;
}
const api={day,date,next,validDay,parsePunch,punches,bounds,easterSunday,nationalHolidays,holidayInfo,scheduleForDay,dayMeta,stats,initial,validate};
if(typeof module!=='undefined')module.exports=api;else root.RM=api;
})(typeof window==='undefined'?globalThis:window);
