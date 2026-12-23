const fs=require('node:fs'),vm=require('node:vm'),E=require('./engine.js');
const nodes={title:{textContent:''},view:{innerHTML:''},notice:{textContent:'',hidden:true,classList:{toggle(){}}}};
const nav=()=>['today','log','stats','settings'].map(tab=>({dataset:{tab},classList:{toggle(){}}}));
const listeners={};
const document={hidden:false,querySelector(sel){if(sel==='#title')return nodes.title;if(sel==='#view')return nodes.view;if(sel==='#notice')return nodes.notice;return null},querySelectorAll(sel){return sel==='nav button'?nav():[]},addEventListener(type,fn){listeners[type]=fn}};
const context={RM:E,document,localStorage:{getItem(){return null},setItem(){},removeItem(){}},navigator:{},location:{protocol:'file:'},setInterval(){},setTimeout,clearTimeout,Date,Math,JSON,Number,String,Array,Object,Map,Set,FormData,Blob,URL,confirm(){return true},prompt(){return null},console};
vm.runInNewContext(fs.readFileSync('./app.js','utf8'),context,{filename:'app.js'});
function assertIncludes(text,needle){if(!nodes.view.innerHTML.includes(needle))throw Error('Manca nella schermata: '+needle)}
function click(dataset,id){listeners.click({target:{closest(){return {dataset,id}}}})}
assertIncludes(nodes.view.innerHTML,'ORE LAVORATE OGGI');
click({tab:'log'});assertIncludes(nodes.view.innerHTML,'FESTIVO');assertIncludes(nodes.view.innerHTML,'RIPOSO');assertIncludes(nodes.view.innerHTML,'Mese');assertIncludes(nodes.view.innerHTML,'Anno');if(nodes.view.innerHTML.includes('Settimana'))throw Error('La vista Settimana compare nel Registro');
click({day:'2026-12-26'});assertIncludes(nodes.view.innerHTML,'Santo Stefano');assertIncludes(nodes.view.innerHTML,'FESTIVO');assertIncludes(nodes.view.innerHTML,'RIPOSO');
click({tab:'stats'});assertIncludes(nodes.view.innerHTML,'Distribuzione del lavoro');assertIncludes(nodes.view.innerHTML,'Andamento');
click({tab:'settings'});assertIncludes(nodes.view.innerHTML,'Storico degli orari');assertIncludes(nodes.view.innerHTML,'Festività locali e patrono');assertIncludes(nodes.view.innerHTML,'Esporta backup completo');
console.log('PASS: schermate Oggi, Registro, dettaglio, Riepiloghi e Impostazioni renderizzate; Registro senza vista Settimana; 26 dicembre mostra FESTIVO e RIPOSO.');

const css=fs.readFileSync('./style.css','utf8'),html=fs.readFileSync('./index.html','utf8');
if(!css.includes('@media (prefers-color-scheme: dark)'))throw Error('Manca il tema scuro automatico');
if(!css.includes('color-scheme:dark'))throw Error('Manca color-scheme dark');
if(!html.includes('media="(prefers-color-scheme: dark)"'))throw Error('Manca il colore barra browser per il tema scuro');
console.log('PASS: tema automatico chiaro/scuro configurato tramite preferenze del dispositivo.');
