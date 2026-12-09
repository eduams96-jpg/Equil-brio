'use strict';

const crypto = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { writeVerifiedAtomic } = require('./verified-backup.cjs');

const scope = 'https://www.googleapis.com/auth/calendar.app.created';
const calendarApi = 'https://www.googleapis.com/calendar/v3/';
const tokenUrl = 'https://oauth2.googleapis.com/token';
const reminders = new Set([0, 900, 2340]);

function parseClient(json) {
  let client;
  try { client = JSON.parse(json).installed; } catch {}
  if (!client || !/^[\w-]{10,180}\.apps\.googleusercontent\.com$/.test(client.client_id || '') ||
      (client.client_secret !== undefined && !/^[\w-]{8,180}$/.test(client.client_secret)))
    throw Error('Escolhe o ficheiro JSON de um cliente OAuth do tipo Aplicação de computador.');
  return { client_id: client.client_id, ...(client.client_secret ? { client_secret: client.client_secret } : {}) };
}

function calendarEvent(space, row, reminder) {
  if (typeof space !== 'string' || !space || space.length > 200 || !row ||
      typeof row.id !== 'string' || !row.id || row.id.length > 250 ||
      typeof row.title !== 'string' || !row.title.trim() || row.title.length > 180 || !reminders.has(reminder) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !Number.isFinite(Date.parse(row.date))) throw Error('Aviso de calendário inválido.');
  const start = new Date(row.date + 'T00:00:00Z');
  if (start.toISOString().slice(0, 10) !== row.date) throw Error('Data de calendário inválida.');
  start.setUTCDate(start.getUTCDate() + 1);
  const id = 'eq' + crypto.createHash('sha256').update(JSON.stringify([space, row.id])).digest('hex');
  return {
    id, summary:row.title.trim(), start:{date:row.date}, end:{date:start.toISOString().slice(0,10)},
    reminders:{useDefault:false,overrides:reminder?[{method:'popup',minutes:reminder}]:[]},
    extendedProperties:{private:{equilibrio:id}},
  };
}

async function authorize(client, openBrowser, timeout = 180000) {
  const state = crypto.randomBytes(24).toString('base64url');
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const server = http.createServer();
  try {
    await new Promise((resolve,reject) => { server.once('error',reject);server.listen(0,'127.0.0.1',resolve); });
    const redirect = 'http://127.0.0.1:' + server.address().port + '/oauth/google';
    const auth = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    auth.search = new URLSearchParams({ client_id:client.client_id, redirect_uri:redirect, response_type:'code', scope, state,
      code_challenge:challenge, code_challenge_method:'S256', access_type:'offline', prompt:'consent select_account' });
    const result = await new Promise((resolve,reject) => {
      const finish = (error,code) => { clearTimeout(timer); if(error)reject(error);else resolve(code); };
      const timer = setTimeout(()=>finish(Error('A autorização Google expirou. Podes tentar novamente.')),timeout);
      server.on('request',(request,response)=>{
        let route;
        try { route=new URL(request.url,'http://127.0.0.1'); } catch {}
        if(request.method!=='GET'||route?.pathname!=='/oauth/google'||route.searchParams.get('state')!==state){
          response.writeHead(400,{'Content-Type':'text/plain; charset=utf-8'}).end('Pedido inválido.');return;
        }
        const code = route.searchParams.get('code');
        const ended = !route.searchParams.has('error') && typeof code==='string' && code.length>0 && code.length<=2048;
        response.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}).end(
          ended?'Volta ao Equilíbrio para concluir a ligação.':'Autorização cancelada. Podes fechar esta janela.',
          ()=>ended?finish(null,code):finish(Error('A autorização Google foi cancelada ou recusada.')),
        );
      });
      Promise.resolve().then(()=>openBrowser(auth.href)).catch(()=>finish(Error('Não foi possível abrir a autorização Google.')));
    });
    return {code:result,redirect_uri:redirect,code_verifier:verifier,grant_type:'authorization_code'};
  } finally { server.close();server.closeAllConnections(); }
}

function createGoogleCalendar(directory,{safeStorage,openBrowser,fetchRequest=fetch}={}) {
  const file = path.join(directory,'google-calendar.dat');
  let busy = false;
  async function change(action) {
    if(busy)throw Error('Já está em curso uma operação do Google Calendar.');
    busy=true;
    try { return await action(); } finally { busy=false; }
  }
  async function load() {
    let bytes;
    try { bytes=await fs.readFile(file); } catch(error) { if(error.code==='ENOENT')return {};throw error; }
    if (!safeStorage.isEncryptionAvailable()) throw Error('O Windows não disponibiliza proteção para as credenciais Google.');
    return JSON.parse(safeStorage.decryptString(bytes));
  }
  async function save(value) {
    if (!safeStorage.isEncryptionAvailable()) throw Error('O Windows não disponibiliza proteção para as credenciais Google.');
    await writeVerifiedAtomic(file,safeStorage.encryptString(JSON.stringify(value)));
  }
  async function request(url, options) {
    let response;
    try { response=await fetchRequest(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)}); }
    catch { throw Error('Não foi possível contactar o Google Calendar.'); }
    const body=await response.json().catch(()=>({}));
    return { status:response.status, ok:response.ok, body };
  }
  const token=(client,values)=>request(tokenUrl,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...client,...values})});
  const status=async()=>{const saved=await load();return{configured:!!saved.client,connected:!!saved.refreshToken,calendarReady:!!saved.calendarId};};
  function api(access, route, method='GET', value) {
    const headers={Authorization:'Bearer '+access};
    if(value)headers['Content-Type']='application/json';
    return request(calendarApi+route,{method,headers,...(value?{body:JSON.stringify(value)}:{})});
  }
  function configure(text){return change(async()=>{
    const client=parseClient(text),current=await load();
    if(current.refreshToken)throw Error('Desliga a conta Google antes de mudar as credenciais.');
    await save(current.client?.client_id===client.client_id?{...current,client}:{client});
    return status();
  });}
  function connect(){return change(async()=>{
    const saved=await load();
    if(!saved.client)throw Error('Importa primeiro o ficheiro de credenciais da aplicação.');
    const response=await token(saved.client,await authorize(saved.client,openBrowser));
    if(!response.ok||!response.body.refresh_token||!response.body.access_token)throw Error('O Google não concluiu a autorização. Confirma as credenciais e as permissões.');
    if(response.body.scope&&!response.body.scope.split(' ').includes(scope))throw Error('Na autorização, permite o acesso ao calendário criado pelo Equilíbrio.');
    if(saved.calendarId){
      const calendar=await api(response.body.access_token,'calendars/'+encodeURIComponent(saved.calendarId));
      if([404,410].includes(calendar.status))delete saved.calendarId;
      else if(!calendar.ok)throw Error('Não foi possível confirmar o calendário existente. Verifica a conta Google selecionada.');
    }
    await save({...saved,refreshToken:response.body.refresh_token});
    return status();
  });}
  function disconnect(){return change(async()=>{
    const saved=await load();
    let revoked=true;
    if(saved.refreshToken){
      const reply=await request('https://oauth2.googleapis.com/revoke',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:saved.refreshToken})}).catch(()=>null);
      revoked=Boolean(reply?.ok||reply?.body.error==='invalid_token');
      delete saved.refreshToken;await save(saved);
    }
    return {...await status(),revoked};
  });}
  function sync(space, rows, reminder){return change(async()=>{
    if(!Array.isArray(rows)||!rows.length||rows.length>50)throw Error('Seleciona entre 1 e 50 avisos.');
    const events=rows.map(row=>calendarEvent(space,row,reminder));
    if(new Set(events.map(event=>event.id)).size!==events.length)throw Error('A seleção inclui avisos repetidos.');
    const saved=await load();
    if(!saved.refreshToken)throw Error('Liga primeiro a tua conta Google.');
    const refresh=await token(saved.client,{grant_type:'refresh_token',refresh_token:saved.refreshToken});
    if(!refresh.ok||!refresh.body.access_token){
      if(refresh.body.error==='invalid_grant'){delete saved.refreshToken;await save(saved);throw Error('A autorização Google expirou. Liga a conta novamente.');}
      throw Error('O Google não confirmou a ligação. Tenta novamente mais tarde.');
    }
    const access=refresh.body.access_token;
    if(!saved.calendarId){
      const calendar=await api(access,'calendars','POST',{summary:'Equilíbrio',timeZone:'Europe/Lisbon'});
      if(!calendar.ok||!calendar.body.id)throw Error('Não foi possível criar o calendário Equilíbrio. Confirma que a API Google Calendar está ativa.');
      saved.calendarId=calendar.body.id;await save(saved);
    }
    const base='calendars/'+encodeURIComponent(saved.calendarId)+'/events';
    let created=0,updated=0;
    for (const event of events){
      try{
        const result=await api(access,base+'?sendUpdates=none','POST',event);
        if(result.ok){created++;continue;}
        if(result.status!==409)break;
        const route=base+'/'+event.id;
        const previous=await api(access,route);
        if(!previous.ok||previous.body.extendedProperties?.private?.equilibrio!==event.id)break;
        const {id,...fields}=event;
        if(!(await api(access,route+'?sendUpdates=none','PATCH',fields)).ok)break;
        updated++;
      }catch{break;}
    }
    return {created,updated,remaining:events.length-created-updated};
  });}
  return {status,configure,connect,disconnect,sync};
}

module.exports = { createGoogleCalendar, calendarEvent };
