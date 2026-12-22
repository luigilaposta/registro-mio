const assert=require('node:assert/strict');
const E=require('./engine.js');
const now=new Date('2026-12-31T23:59:59+01:00');
const base=()=>{let s=E.initial();s.trackingStart='2026-12-01';s.scheduleHistory=[{from:'2026-12-01',schedule:[432,432,432,432,432,0,0]}];s.schedule=s.scheduleHistory[0].schedule.slice();return s};
const interval=(id,type,start,end)=>({id,type,start:new Date(start).toISOString(),end:new Date(end).toISOString()});
// National holidays: fixed dates, Easter and Easter Monday.
assert.equal(E.nationalHolidays(2026).get('2026-12-25'),'Natale');
assert.equal(E.nationalHolidays(2026).get('2026-12-26'),'Santo Stefano');
assert.equal(E.nationalHolidays(2026).get('2026-04-05'),'Pasqua');
assert.equal(E.nationalHolidays(2026).get('2026-04-06'),'Lunedì dell’Angelo (Pasquetta)');
// Ordinary working day balance.
let s=base();s.entries.push(interval('mon','office','2026-12-07T08:00:00+01:00','2026-12-07T16:00:00+01:00'));
let d=E.stats(s,'day','2026-12-07',now).days[0];assert.equal(d.worked,480);assert.equal(d.balance,48);assert.equal(d.ordinaryWorked,480);
// Paid leave covers a partial day without being counted as work.
s=base();s.entries.push(interval('tue','office','2026-12-09T08:00:00+01:00','2026-12-09T13:12:00+01:00'),{id:'leave',type:'leave',day:'2026-12-09',minutes:120});
d=E.stats(s,'day','2026-12-09',now).days[0];assert.equal(d.worked,312);assert.equal(d.leave,120);assert.equal(d.covered,432);assert.equal(d.balance,0);
// Vacation covers a scheduled day and is not actual work.
s=base();s.entries.push({id:'vac',type:'vacation',day:'2026-12-10'});d=E.stats(s,'day','2026-12-10',now).days[0];assert.equal(d.vacation,432);assert.equal(d.worked,0);assert.equal(d.balance,0);assert.equal(d.vacationDays,1);
// Saturday work is separate from ordinary balance.
s=base();s.entries.push(interval('sat','office','2026-12-19T08:00:00+01:00','2026-12-19T13:00:00+01:00'));
d=E.stats(s,'day','2026-12-19',now).days[0];assert.equal(d.target,0);assert.equal(d.restWork,300);assert.equal(d.holidayWork,0);assert.equal(d.balance,0);
// Work on a weekday national holiday is classified only as holiday work.
s=base();s.entries.push(interval('xmas','remote','2026-12-25T09:00:00+01:00','2026-12-25T12:00:00+01:00'));
d=E.stats(s,'day','2026-12-25',now).days[0];assert.equal(d.isHoliday,true);assert.equal(d.holiday,432);assert.equal(d.holidayWork,180);assert.equal(d.restWork,0);assert.equal(d.balance,0);assert.deepEqual(d.holidayNames,['Natale']);
// Holiday coinciding with weekly rest is both holiday and rest, but work is counted once.
s=base();s.entries.push(interval('stephen','office','2026-12-26T09:00:00+01:00','2026-12-26T10:00:00+01:00'));
d=E.stats(s,'day','2026-12-26',now).days[0];assert.equal(d.isHoliday,true);assert.equal(d.isRestDay,true);assert.equal(d.holidayWork,60);assert.equal(d.restWork,0);assert.equal(d.balance,0);
// Vacation and leave do not consume or cover a public holiday.
s=base();s.entries.push({id:'v-xmas',type:'vacation',day:'2026-12-25'},{id:'l-xmas',type:'leave',day:'2026-12-25',minutes:120});
d=E.stats(s,'day','2026-12-25',now).days[0];assert.equal(d.vacation,0);assert.equal(d.leave,0);assert.equal(d.holiday,432);assert.equal(d.balance,0);assert.equal(d.conflicts.length,2);
// Local holiday recurrence.
s=base();s.customHolidays=[{id:'patron',name:'Festa locale',annual:true,month:5,day:27}];assert.equal(E.dayMeta(s,'2027-05-27').holidayNames[0],'Festa locale');
// Historical schedule change applies only from its effective date.
s=base();s.scheduleHistory.push({from:'2026-12-15',schedule:[480,480,480,480,480,0,0]});s.schedule=[480,480,480,480,480,0,0];assert.equal(E.dayMeta(s,'2026-12-10').planned,432);assert.equal(E.dayMeta(s,'2026-12-16').planned,480);
// Overnight sessions are split at midnight.
s=base();s.entries.push(interval('night','remote','2026-12-07T22:00:00+01:00','2026-12-08T02:00:00+01:00'));assert.equal(E.stats(s,'day','2026-12-07',now).worked,120);assert.equal(E.stats(s,'day','2026-12-08',now).worked,120);
// Overlaps are counted once.
s=base();s.entries.push(interval('one','remote','2026-12-07T22:00:00+01:00','2026-12-08T02:00:00+01:00'),interval('two','office','2026-12-07T23:00:00+01:00','2026-12-08T00:00:00+01:00'));d=E.stats(s,'day','2026-12-07',now).days[0];assert.equal(d.worked,120);assert.equal(E.stats(s,'day','2026-12-07',now).overlaps,1);
// Full December 2026 scenario: ordinary target excludes public-holiday coverage, work on rest/holidays is separate.
s=base();for(let day=1;day<=31;day++){let dt=new Date(2026,11,day),iso=E.day(dt),wd=dt.getDay();if(wd===0||wd===6||['2026-12-08','2026-12-25'].includes(iso))continue;if(iso==='2026-12-07'){s.entries.push({id:'vac-dec',type:'vacation',day:iso});continue}let start='08:00',end='15:12';if(iso==='2026-12-03')end='16:00';if(iso==='2026-12-04')end='13:12';if(!['2026-12-03','2026-12-04'].includes(iso)){s.entries.push(interval('w-'+iso,'office',iso+'T08:00:00+01:00',iso+'T15:12:00+01:00'))}else{s.entries.push(interval('w-'+iso,'office',iso+'T08:00:00+01:00',iso+'T'+end+':00+01:00'))}if(iso==='2026-12-04')s.entries.push({id:'leave-dec',type:'leave',day:iso,minutes:120})}s.entries.push(interval('rest-dec','office','2026-12-19T08:00:00+01:00','2026-12-19T13:00:00+01:00'),interval('holiday-dec','office','2026-12-25T09:00:00+01:00','2026-12-25T12:00:00+01:00'));let dec=E.stats(s,'month','2026-12-01',now);assert.equal(dec.ordinaryTarget,9072);assert.equal(dec.holidayTarget,864);assert.equal(dec.target,9936);assert.equal(dec.ordinaryWorked,8568);assert.equal(dec.restWork,300);assert.equal(dec.holidayWork,180);assert.equal(dec.worked,9048);assert.equal(dec.balance,48);
// An open punch is not accumulated into final hours or balance.
s=base();s.events.push(E.parsePunch('REGISTROMIO|in|2026-12-07T08:00:00+01:00'));let r=E.stats(s,'day','2026-12-07',now);assert.equal(r.worked,0);assert.equal(r.incomplete,true);assert.ok(r.open);
// Import format and v1 backup migration.
assert.throws(()=>E.parsePunch('REGISTROMIO|out|invalid'));
assert.equal(E.parsePunch('REGISTROMIO|in|2026-12-07T08:00:00+01:00').id,E.parsePunch('REGISTROMIO|in|2026-12-07T07:00:00Z').id);
let old={version:1,trackingStart:'2026-12-01',schedule:[432,432,432,432,432,0,0],entries:[],events:[]};let migrated=E.validate(old);assert.equal(migrated.version,2);assert.equal(migrated.scheduleHistory.length,1);
assert.equal(E.validate(s).version,2);
console.log('PASS: festività italiane e Pasqua, lavoro ordinario, permessi, ferie, riposo, festivi, coincidenze, orari storici, turni notturni, sovrapposizioni, turni aperti, migrazione backup v1.');
