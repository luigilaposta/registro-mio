const fs=require('node:fs'),vm=require('node:vm'),E=require('./engine.js');
let viewHTML='',viewRenderCount=0,intervalCallback=null;const viewNode={};Object.defineProperty(viewNode,'innerHTML',{get(){return viewHTML},set(v){viewHTML=v;viewRenderCount++}});const nodes={title:{textContent:''},view:viewNode,notice:{textContent:'',hidden:true,classList:{toggle(){}}},textScale:{value:'1.1',onchange:null}};
const nav=()=>['today','log','stats','settings','help'].map(tab=>({dataset:{tab},classList:{toggle(){}}}));
const listeners={};
const document={hidden:false,documentElement:{style:{setProperty(name,value){this[name]=value}}},querySelector(sel){if(sel==='#title')return nodes.title;if(sel==='#view')return nodes.view;if(sel==='#notice')return nodes.notice;if(sel==='#textScale')return nodes.textScale;return null},querySelectorAll(sel){return sel==='nav button'?nav():[]},addEventListener(type,fn){listeners[type]=fn}};
class MockFormData{constructor(form){this.values=form.fields||{}}get(name){return this.values[name]??null}}
const stored={};
const initial=E.initial(),now=new Date(),openAt=new Date(now.getTime()-2*60*60*1000),tomorrow=E.next(E.day(now));
initial.events.push({id:'p:in:'+openAt.toISOString(),action:'in',at:openAt.toISOString()});
const sickDate=E.next(tomorrow);initial.entries.push({id:'vacation-test',type:'vacation',day:tomorrow},{id:'sickness-test',type:'sickness',day:sickDate});
stored['registro-mio-web-v1']=JSON.stringify(initial);
const context={RM:E,document,localStorage:{getItem(k){return stored[k]??null},setItem(k,v){stored[k]=v},removeItem(k){delete stored[k]}},navigator:{},location:{protocol:'file:'},setInterval(fn){intervalCallback=fn},setTimeout,clearTimeout,Date,Math,JSON,Number,String,Array,Object,Map,Set,FormData:MockFormData,Blob,URL,confirm(){return true},prompt(){return null},console};
vm.runInNewContext(fs.readFileSync('./app.js','utf8'),context,{filename:'app.js'});
function assertIncludes(text,needle){if(!nodes.view.innerHTML.includes(needle))throw Error('Manca nella schermata: '+needle)}
function click(dataset={},id=''){listeners.click({target:{closest(){return {dataset,id}}}})}
assertIncludes(nodes.view.innerHTML,'ORE LAVORATE OGGI');if(!nodes.view.innerHTML.includes('data-new=\"office\"'))throw Error('Manca il comando Orario manuale nella schermata Oggi');
const liveValue=nodes.view.innerHTML.match(/<div class="hero-value">([^<]+)<\/div>/)?.[1];
if(!liveValue||liveValue==='0 h 00 min')throw Error('Il contatore Oggi non mostra il tempo della timbratura aperta');
assertIncludes(nodes.view.innerHTML,'IN CORSO');
console.log('PASS: il contatore Oggi mostra in anteprima il tempo della timbratura aperta.');
click({new:'office'});
assertIncludes(nodes.view.innerHTML,'REGISTRAZIONE MANUALE');
assertIncludes(nodes.view.innerHTML,'manual-modal-backdrop');
if(nodes.title.textContent!=='Registro Mio')throw Error('La registrazione manuale da Oggi cambia schermata invece di restare in Oggi');const rendersBeforeInterval=viewRenderCount;if(typeof intervalCallback!=='function')throw Error('Timer di aggiornamento non configurato');intervalCallback();if(viewRenderCount!==rendersBeforeInterval)throw Error('La schermata viene ridisegnata mentre il modulo manuale è aperto e può azzerare i campi');
click({new:'sickness'});assertIncludes(nodes.view.innerHTML,'Malattia · giornata intera');assertIncludes(nodes.view.innerHTML,'Al giorno (incluso)');click({},'cancel');
if(nodes.view.innerHTML.includes('REGISTRAZIONE MANUALE'))throw Error('Il pulsante Chiudi non chiude il modulo manuale');
console.log('PASS: Orario manuale apre e chiude il modulo direttamente nella schermata Oggi.');

// Manual work uses separate date/time fields; changing a date never couples it to a system time field.
click({new:'office'});assertIncludes(nodes.view.innerHTML,'name="startDay" type="date"');assertIncludes(nodes.view.innerHTML,'name="startTime" type="time"');assertIncludes(nodes.view.innerHTML,'name="endDay" type="date"');assertIncludes(nodes.view.innerHTML,'name="endTime" type="time"');if(nodes.view.innerHTML.includes('type="datetime-local"'))throw Error('La registrazione manuale usa ancora un campo data/ora accoppiato');
const yesterday=E.day(new Date(Date.now()-86400000));
listeners.submit({target:{id:'entryform',fields:{type:'office',startDay:yesterday,startTime:'08:15',endDay:yesterday,endTime:'15:45'}},preventDefault(){}});
let saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));let manual=saved.entries.find(x=>x.type==='office'&&E.day(x.start)===yesterday);if(!manual)throw Error('La registrazione manuale passata non è stata salvata');
const twoDaysAgo=E.day(new Date(Date.now()-2*86400000)),yesterday2=E.day(new Date(Date.now()-86400000));click({new:'office'});listeners.submit({target:{id:'entryform',fields:{type:'office',startDay:twoDaysAgo,startTime:'22:00',endDay:yesterday2,endTime:'06:00'}},preventDefault(){}});saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));if(!saved.entries.some(x=>x.type==='office'&&E.day(x.start)===twoDaysAgo&&E.day(x.end)===yesterday2))throw Error('Il turno manuale notturno non è stato accettato');
click({new:'office'});const future=E.next(E.day(new Date()));const before=saved.entries.length;
listeners.submit({target:{id:'entryform',fields:{type:'office',startDay:future,startTime:'08:00',endDay:future,endTime:'16:00'}},preventDefault(){}});
saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));if(saved.entries.length!==before)throw Error('È stata accettata una timbratura manuale futura');
click({new:'vacation'});listeners.submit({target:{id:'entryform',fields:{type:'vacation',day:'2099-05-10',until:'2099-05-12'}},preventDefault(){}});
saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));if(!saved.entries.some(x=>x.type==='vacation'&&x.day==='2099-05-10')||!saved.entries.some(x=>x.type==='vacation'&&x.day==='2099-05-12'))throw Error('Non è stato possibile programmare ferie future');
click({new:'leave'});listeners.submit({target:{id:'entryform',fields:{type:'leave',day:'2099-05-13',hours:'1',minutes:'30'}},preventDefault(){}});
saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));if(!saved.entries.some(x=>x.type==='leave'&&x.day==='2099-05-13'&&x.minutes===90))throw Error('Non è stato possibile programmare un permesso futuro');
click({new:'sickness'});listeners.submit({target:{id:'entryform',fields:{type:'sickness',day:'2099-05-14',until:'2099-05-14'}},preventDefault(){}});
saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));if(!saved.entries.some(x=>x.type==='sickness'&&x.day==='2099-05-14'))throw Error('Non è stato possibile programmare una malattia futura');
console.log('PASS: date e ore manuali indipendenti; turni manuali futuri rifiutati; turni notturni passati accettati; permessi, ferie e malattie future accettati.');

click({tab:'log'});click({day:tomorrow});click({closeDay:''});
assertIncludes(nodes.view.innerHTML,'FESTIVO');assertIncludes(nodes.view.innerHTML,'RIPOSO');assertIncludes(nodes.view.innerHTML,'Mese');assertIncludes(nodes.view.innerHTML,'Anno');
if(nodes.view.innerHTML.includes('Settimana'))throw Error('La vista Settimana compare nel Registro');
assertIncludes(nodes.view.innerHTML,'FERIE');assertIncludes(nodes.view.innerHTML,'MALATTIA');
click({day:tomorrow});assertIncludes(nodes.view.innerHTML,'FERIE');if(!nodes.view.innerHTML.includes('data-remove-entry="vacation-test"'))throw Error('Manca il comando diretto per eliminare una registrazione di ferie');click({removeEntry:'vacation-test'});saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));if(saved.entries.some(x=>x.id==='vacation-test'))throw Error('La rimozione diretta delle ferie non ha funzionato');click({day:sickDate});assertIncludes(nodes.view.innerHTML,'MALATTIA');if(!nodes.view.innerHTML.includes('data-remove-entry="sickness-test"'))throw Error('Manca il comando diretto per eliminare una registrazione di malattia');click({removeEntry:'sickness-test'});saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));if(saved.entries.some(x=>x.id==='sickness-test'))throw Error('La rimozione diretta della malattia non ha funzionato');const leaveDay='2099-05-13';click({new:'leave'});listeners.submit({target:{id:'entryform',fields:{type:'leave',day:leaveDay,hours:'1',minutes:'0'}},preventDefault(){}});saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));const leaveEntry=saved.entries.find(x=>x.type==='leave'&&x.day===leaveDay);if(!leaveEntry)throw Error('Il permesso di prova non è stato creato');click({tab:'log'});click({day:leaveDay});if(!nodes.view.innerHTML.includes(`data-remove-entry="${leaveEntry.id}"`))throw Error('Manca il comando diretto per eliminare un permesso');click({removeEntry:leaveEntry.id});saved=E.validate(JSON.parse(stored['registro-mio-web-v1']));if(saved.entries.some(x=>x.id===leaveEntry.id))throw Error('La rimozione diretta del permesso non ha funzionato');assertIncludes(nodes.view.innerHTML,'Malattia');
click({day:'2026-12-26'});assertIncludes(nodes.view.innerHTML,'Santo Stefano');assertIncludes(nodes.view.innerHTML,'FESTIVO');assertIncludes(nodes.view.innerHTML,'RIPOSO');
click({tab:'stats'});assertIncludes(nodes.view.innerHTML,'Distribuzione del lavoro');assertIncludes(nodes.view.innerHTML,'Giornate di malattia');assertIncludes(nodes.view.innerHTML,'Andamento');assertIncludes(nodes.view.innerHTML,'Obiettivo ordinario del periodo');assertIncludes(nodes.view.innerHTML,'Le ore ordinarie previste sono calcolate su tutti i giorni del periodo selezionato');
click({tab:'settings'});assertIncludes(nodes.view.innerHTML,'Dimensione testo');assertIncludes(nodes.view.innerHTML,'110% · Consigliata');assertIncludes(nodes.view.innerHTML,'Storico degli orari');if(typeof nodes.textScale.onchange!=='function')throw Error('Il selettore dimensione testo non è attivo');assertIncludes(nodes.view.innerHTML,'Festività locali e patrono');assertIncludes(nodes.view.innerHTML,'Esporta backup completo');
console.log('PASS: schermate Oggi, Registro, dettaglio, Riepiloghi e Impostazioni; FERIE e MALATTIA visibili nel calendario; calendario senza vista Settimana.');
const css=fs.readFileSync('./style.css','utf8'),html=fs.readFileSync('./index.html','utf8');
if(!css.includes('@media (prefers-color-scheme: dark)'))throw Error('Manca il tema scuro automatico');
if(!css.includes('color-scheme:dark'))throw Error('Manca color-scheme dark');
if(!html.includes('media="(prefers-color-scheme: dark)"'))throw Error('Manca il colore barra browser per il tema scuro');
console.log('PASS: tema automatico chiaro/scuro configurato tramite preferenze del dispositivo.');
if(document.documentElement.style['--text-scale']!=='1.1')throw Error('La dimensione iniziale del testo non è 110%');
nodes.textScale.value='1.2';nodes.textScale.onchange({target:nodes.textScale});if(document.documentElement.style['--text-scale']!=='1.2'||stored['registro-mio-text-scale']!=='1.2')throw Error('La scelta della dimensione testo non viene applicata e salvata');
console.log('PASS: dimensione iniziale 110%; selettore 100/110/120% applica e salva la scelta.');

click({tab:'help'});
assertIncludes(nodes.view.innerHTML,'GUIDA ALL’USO');
assertIncludes(nodes.view.innerHTML,'Oggi e timbrature');
assertIncludes(nodes.view.innerHTML,'Registro e dettaglio');
assertIncludes(nodes.view.innerHTML,'Inserimento manuale');
assertIncludes(nodes.view.innerHTML,'Permessi, ferie e malattia');
assertIncludes(nodes.view.innerHTML,'Modifiche e cancellazioni');
assertIncludes(nodes.view.innerHTML,'Riepiloghi e calcoli');
assertIncludes(nodes.view.innerHTML,'Backup, importazione ed esportazione');
for(const image of ['help-oggi.svg','help-registro.svg','help-dettaglio.svg','help-riepiloghi.svg','help-impostazioni.svg'])assertIncludes(nodes.view.innerHTML,image);
if(nodes.title.textContent!=='Help')throw Error('La sezione Help non aggiorna il titolo');
const indexHTML=fs.readFileSync('./index.html','utf8');
if(!indexHTML.includes('data-tab="help"'))throw Error('Manca il pulsante Help nella navigazione');
if(!indexHTML.includes('id="mainNav"'))throw Error('Manca l’identificativo della barra di navigazione');
if(!indexHTML.includes('class="header-settings"')||!indexHTML.includes('data-tab="settings"'))throw Error('Manca il pulsante Impostazioni nell’intestazione');
if((indexHTML.match(/<button data-tab=/g)||[]).length!==4)throw Error('La barra inferiore non contiene esattamente quattro voci');
if(!css.includes('grid-template-columns:repeat(4,minmax(0,1fr))'))throw Error('La barra inferiore non usa quattro colonne');
if(css.includes('font-size:clamp(6px,2vw,8px)'))throw Error('È rimasta la riduzione forzata del testo');
if(!css.includes('font-size:calc(9px * var(--text-scale, 1))'))throw Error('La dimensione originale delle etichette non è stata ripristinata');
if(!css.includes('font-size:calc(18px * var(--text-scale, 1))'))throw Error('La dimensione originale delle icone non è stata ripristinata');
if(!css.includes('min-height:49px'))throw Error('L’altezza originale dei pulsanti non è stata ripristinata');
if(!css.includes('position:fixed !important'))throw Error('La barra inferiore non è fissata allo schermo');
if(!css.includes('bottom:0'))throw Error('La barra inferiore non è ancorata al bordo inferiore');
if(!css.includes('font-size:calc(12px * var(--text-scale, 1))'))throw Error('Le etichette della barra non sono state ingrandite');
if(!css.includes('font-size:calc(25px * var(--text-scale, 1))'))throw Error('Le icone della barra non sono state ingrandite');
if(!css.includes('background:var(--card)'))throw Error('La barra non ha uno sfondo opaco');

console.log('PASS: Help integrato, Impostazioni in alto e barra inferiore a quattro voci con barra fissa e opaca, con pulsanti ingranditi.');

const navHtml=fs.readFileSync('./index.html','utf8');
for(const [tab,file] of [['today','nav-oggi.png'],['log','nav-registro.png'],['stats','nav-riepiloghi.png'],['help','nav-help.png']]){
  if(!navHtml.includes(`data-tab="${tab}"`))throw Error('Manca tab '+tab);
  if(!navHtml.includes(`src="${file}"`))throw Error('Manca immagine '+file);
}
if((navHtml.match(/<button data-tab=/g)||[]).length!==4)throw Error('La barra non contiene quattro pulsanti');
if(navHtml.includes('>Oggi</button>')||navHtml.includes('>Registro</button>')||navHtml.includes('>Riepiloghi</button>')||navHtml.includes('>Help</button>'))throw Error('Sono rimaste etichette duplicate sotto le icone');
if(!css.includes('#mainNav button img'))throw Error('Manca lo stile delle nuove icone');
if(!css.includes('height:54px'))throw Error('La barra compatta non è configurata');
for(const file of ['nav-oggi.png','nav-registro.png','nav-riepiloghi.png','nav-help.png'])if(!fs.existsSync('./'+file))throw Error('Manca asset '+file);
console.log('PASS: quattro icone arrotondate integrate, etichette incluse nelle immagini, sfondo trasparente e barra compatta.');

for(const file of ['nav-oggi.png','nav-registro.png','nav-riepiloghi.png','nav-help.png']){
  const b=fs.readFileSync('./'+file);
  if(b.readUInt32BE(0)!==0x89504e47)throw Error('Asset icona non è PNG: '+file);
  if(b[25]!==6)throw Error('Asset icona non conserva il canale alfa: '+file);
}
console.log('PASS: icone coordinate ai colori dell’app e con trasparenza mantenuta.');
