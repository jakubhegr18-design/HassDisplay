// Small opt-in HTTP server for local management from another device on the LAN.
// It serves a single page plus a JSON API. All state-changing endpoints require
// a bearer session token obtained through a salted-hash challenge/response.
import {Buffer} from 'buffer';
import {NetworkInfo} from 'react-native-network-info';
import TcpSocket from 'react-native-tcp-socket';
import uuid from 'react-native-uuid';
import {BackgroundTaskManager, TaskState} from './backgroundtask';
import {CheyenneSocket} from './cheyenne';
import {APP_VERSION, MANAGEMENT_PORT} from './constants';
import {DeviceCompat} from './deviceCompat';
import {HAClient} from './haClient';
import {HASettings} from './haSettings';
import {HMLogger} from './logger';
import {IntegrationState} from './integrationState';
import {
  ManagementSettings,
  validatePin,
} from './managementSettings';
import {GroupActions} from './groupActions';
import {GroupSettings, normalizeInvite} from './groupSettings';
import {Settings} from './settings';
import {WakeLock} from './wakeLock';
import {WyomingServer} from './wyoming';
import {ZeroconfManager} from './zeroconf';

const Logger = new HMLogger('managementServer.ts');

const SESSION_TTL_MS = 60 * 60 * 1000;
const MAX_REQUEST_BYTES = 64 * 1024;
const SOCKET_TIMEOUT_MS = 30 * 1000;

const STATUS_TEXT: Record<number, string> = {
  200: 'OK',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  413: 'Payload Too Large',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
};

function randomToken(): string {
  return String(uuid.v4()).replace(/-/g, '') + String(uuid.v4()).replace(/-/g, '');
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseJson(body: string): Record<string, any> | null {
  if (!body) {
    return {};
  }
  try {
    const parsed = JSON.parse(body);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch (_) {
    // fall through
  }
  return null;
}

const PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>HassDisplay management</title>
<style>
:root{color-scheme:dark;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
body{margin:0;background:#101418;color:#e8edf2;padding:24px}
h1{margin:0 0 4px;font-size:22px}
h2{margin:0 0 12px;font-size:17px}
.sub{color:#9aa7b3;margin-bottom:20px}
.card{max-width:760px;background:#182028;border:1px solid #2a3642;border-radius:12px;padding:20px;margin:0 auto 16px}
label{display:block;font-size:13px;color:#b8c4cf;margin:12px 0 4px}
input[type=text],input[type=password],input[type=number]{width:100%;box-sizing:border-box;background:#0e1419;color:#e8edf2;border:1px solid #34424f;border-radius:8px;padding:9px 10px;font-size:14px}
input[type=checkbox]{width:18px;height:18px;vertical-align:middle}
.row{display:flex;align-items:center;gap:10px;margin:12px 0}
.row label{margin:0}
button{background:#2f81f7;color:#fff;border:0;border-radius:8px;padding:9px 16px;font-size:14px;cursor:pointer;margin:12px 8px 0 0}
button.secondary{background:#33414e}
button:disabled{opacity:.5;cursor:not-allowed}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}
.stat{background:#0e1419;border:1px solid #26323d;border-radius:8px;padding:10px}
.stat b{display:block;font-size:18px;margin-top:4px;word-break:break-all}
.ok{color:#3fb950}.bad{color:#f85149}.muted{color:#8b98a5}
#toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#26323d;color:#fff;padding:10px 16px;border-radius:8px;display:none;box-shadow:0 6px 20px #0008}
code{background:#0e1419;padding:2px 5px;border-radius:4px}
</style>
</head>
<body>
<div class="card">
  <h1>HassDisplay management</h1>
  <div class="sub" id="subtitle">Local control for your Android display</div>
  <div id="toast"></div>
</div>

<div class="card" id="login">
  <h2 id="loginTitle">Enter PIN / password</h2>
  <div class="muted" id="loginHint">Use the PIN you set in the HassDisplay app.</div>
  <label for="pin">PIN / password</label>
  <input id="pin" type="password" autocomplete="current-password">
  <div><button id="loginButton" onclick="doLogin()">Sign in</button></div>
</div>

<div class="card" id="main" style="display:none">
  <h2>Status</h2>
  <div class="grid" id="statusGrid"></div>
  <div class="muted" id="urlLine"></div>

  <h2 style="margin-top:24px">Settings</h2>
  <label for="haUrl">Home Assistant URL</label>
  <input id="haUrl" type="text" placeholder="http://192.168.1.10:8123">
  <label for="haToken">Long-lived access token (leave blank to keep current)</label>
  <input id="haToken" type="password" placeholder="unchanged">
  <label for="deviceName">Device name</label>
  <input id="deviceName" type="text">
  <div class="row"><input id="backgroundEnabled" type="checkbox"><label for="backgroundEnabled">Run in background (voice satellite)</label></div>
  <div class="row"><input id="managementEnabled" type="checkbox"><label for="managementEnabled">Enable web management</label></div>
  <div class="muted">Turning web management off here will disconnect this page. You can turn it back on from the app on the tablet.</div>
  <label for="micGain">Microphone gain (0-11)</label>
  <input id="micGain" type="number" min="0" max="11" step="1">
  <label for="announceVolume">Announcement volume (0-1)</label>
  <input id="announceVolume" type="number" min="0" max="1" step="0.05">
  <label for="playbackVolume">Playback volume (0-1)</label>
  <input id="playbackVolume" type="number" min="0" max="1" step="0.05">
  <div><button onclick="saveSettings()">Save settings</button><button class="secondary" onclick="testHa()">Test HA connection</button><button class="secondary" onclick="logout()">Sign out</button></div>

  <h2 style="margin-top:24px">Change PIN / password</h2>
  <label for="currentPin">Current PIN / password</label>
  <input id="currentPin" type="password">
  <label for="newPin">New PIN / password</label>
  <input id="newPin" type="password">
  <div><button class="secondary" onclick="changePin()">Change PIN</button></div>
</div>

<script>
var token = sessionStorage.getItem('hdToken') || '';
var challenge = '';
var salt = '';

function rightRotate(v,a){return (v>>>a)|(v<<(32-a));}
function sha256(ascii){
  var mathPow=Math.pow,maxWord=mathPow(2,32),i,j,result='',words=[];
  var asciiBitLength=ascii.length*8;
  var hash=sha256.h=sha256.h||[],k=sha256.k=sha256.k||[];
  var primeCounter=k.length,isComposite={};
  for(var candidate=2;primeCounter<64;candidate++){
    if(!isComposite[candidate]){
      for(i=0;i<313;i+=candidate){isComposite[i]=candidate;}
      hash[primeCounter]=(mathPow(candidate,.5)*maxWord)|0;
      k[primeCounter++]=(mathPow(candidate,1/3)*maxWord)|0;
    }
  }
  ascii+='\\x80';
  while(ascii.length%64-56)ascii+='\\x00';
  for(i=0;i<ascii.length;i++){
    j=ascii.charCodeAt(i);
    if(j>>8)return '';
    words[i>>2]|=j<<((3-i)%4)*8;
  }
  words[words.length]=((asciiBitLength/maxWord)|0);
  words[words.length]=(asciiBitLength);
  for(j=0;j<words.length;){
    var w=words.slice(j,j+=16),oldHash=hash;
    hash=hash.slice(0,8);
    for(i=0;i<64;i++){
      var w15=w[i-15],w2=w[i-2],a=hash[0],e=hash[4];
      var temp1=hash[7]+(rightRotate(e,6)^rightRotate(e,11)^rightRotate(e,25))+((e&hash[5])^((~e)&hash[6]))+k[i]+(w[i]=(i<16)?w[i]:(w[i-16]+(rightRotate(w15,7)^rightRotate(w15,18)^(w15>>>3))+w[i-7]+(rightRotate(w2,17)^rightRotate(w2,19)^(w2>>>10)))|0);
      var temp2=(rightRotate(a,2)^rightRotate(a,13)^rightRotate(a,22))+((a&hash[1])^(a&hash[2])^(hash[1]&hash[2]));
      hash=[(temp1+temp2)|0].concat(hash);
      hash[4]=(hash[4]+temp1)|0;
    }
    for(i=0;i<8;i++){hash[i]=(hash[i]+oldHash[i])|0;}
  }
  for(i=0;i<8;i++){
    for(j=3;j+1;j--){
      var b=(hash[i]>>(j*8))&255;
      result+=((b<16)?'0':'')+b.toString(16);
    }
  }
  return result;
}
function sha256u(value){
  var bytes=new TextEncoder().encode(value),s='';
  for(var i=0;i<bytes.length;i++){s+=String.fromCharCode(bytes[i]);}
  return sha256(s);
}
function proof(c,s,pin){return sha256u(c+sha256u(s+pin));}

function toast(message,isError){
  var el=document.getElementById('toast');
  el.textContent=message;
  el.style.display='block';
  el.style.background=isError?'#5a2424':'#26323d';
  setTimeout(function(){el.style.display='none';},3500);
}
function api(path,options){
  options=options||{};
  options.headers=options.headers||{};
  if(token){options.headers['Authorization']='Bearer '+token;}
  if(options.body&&typeof options.body!=='string'){
    options.headers['Content-Type']='application/json';
    options.body=JSON.stringify(options.body);
  }
  return fetch(path,options).then(function(r){
    return r.json().catch(function(){return {};}).then(function(j){
      if(!r.ok){throw new Error(j.error||('HTTP '+r.status));}
      return j;
    });
  });
}
function showLogin(){
  document.getElementById('login').style.display='block';
  document.getElementById('main').style.display='none';
}
function showMain(){
  document.getElementById('login').style.display='none';
  document.getElementById('main').style.display='block';
}
function stat(label,value,good){
  return '<div class="stat"><span class="muted">'+label+'</span><b class="'+(good===undefined?'':(good?'ok':'bad'))+'">'+value+'</b></div>';
}
function esc(value){
  return String(value==null?'':value).replace(/[&<>"]/g,function(c){
    return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];
  });
}
function fillSettings(s){
  document.getElementById('haUrl').value=s.haUrl||'';
  document.getElementById('haToken').value='';
  document.getElementById('deviceName').value=s.deviceName||'';
  document.getElementById('backgroundEnabled').checked=!!s.backgroundEnabled;
  document.getElementById('managementEnabled').checked=!!s.managementEnabled;
  document.getElementById('managementEnabled').disabled=!s.pinConfigured;
  document.getElementById('micGain').value=s.micGain;
  document.getElementById('announceVolume').value=s.announceVolume;
  document.getElementById('playbackVolume').value=s.playbackVolume;
}
function loadAll(){
  return Promise.all([api('/api/status'),api('/api/settings')]).then(function(r){
    var st=r[0],s=r[1];
    document.getElementById('statusGrid').innerHTML=
      stat('Home Assistant',esc(st.haState),st.haState==='connected')+
      stat('Background service',st.backgroundState+' ('+(st.backgroundEnabled?'on':'off')+')',st.backgroundState==='RUNNING')+
      stat('Wyoming',st.wyomingConnected?'connected':'waiting',st.wyomingConnected)+
      stat('Legacy integration',st.cheyenneConnected?'connected':'waiting',st.cheyenneConnected)+
      stat('Web management',st.managementEnabled?'enabled':'disabled',st.managementEnabled)+
      stat('PIN configured',st.pinConfigured?'yes':'no',st.pinConfigured)+
      stat('Device',esc(st.deviceName))+
      stat('Battery',st.batteryLevel==null?'unknown':st.batteryLevel+'%'+(st.batteryCharging?' · charging':''),st.batteryCharging)+
      stat('IP address',esc(st.localIP||'unknown'))+
      stat('Version',esc(st.appVersion));
    document.getElementById('urlLine').innerHTML='Open this page at <code>'+esc(st.managementUrl||'unknown')+'</code>';
    fillSettings(s);
  });
}
function init(){
  if(token){
    return api('/api/session').then(function(s){
      if(s.authenticated){return loadAll().then(showMain);}
      token='';sessionStorage.removeItem('hdToken');
      return refreshChallenge();
    }).catch(function(){token='';sessionStorage.removeItem('hdToken');return refreshChallenge();});
  }
  return refreshChallenge();
}
function refreshChallenge(){
  return api('/api/challenge').then(function(c){
    challenge=c.challenge;salt=c.salt;
    var settingUp=!c.hasPin;
    document.getElementById('loginTitle').textContent=settingUp?'Set management PIN':'Enter PIN / password';
    document.getElementById('loginHint').textContent=settingUp?'No PIN is set yet. Choose one now. This can only be done from the tablet network.':'Use the PIN you set in the HassDisplay app.';
    document.getElementById('loginButton').textContent=settingUp?'Set PIN & continue':'Sign in';
    showLogin();
  });
}
function doLogin(){
  var pin=document.getElementById('pin').value;
  var settingUp=document.getElementById('loginTitle').textContent.indexOf('Set')===0;
  var body=settingUp?{newPin:pin}:{challenge:challenge,response:proof(challenge,salt,pin)};
  api('/api/login',{method:'POST',body:body}).then(function(r){
    token=r.token;sessionStorage.setItem('hdToken',token);
    document.getElementById('pin').value='';
    return loadAll().then(showMain);
  }).catch(function(e){
    toast(e.message,true);
    challenge='';
    refreshChallenge();
  });
}
function saveSettings(){
  var body={
    haUrl:document.getElementById('haUrl').value,
    haToken:document.getElementById('haToken').value,
    deviceName:document.getElementById('deviceName').value,
    backgroundEnabled:document.getElementById('backgroundEnabled').checked,
    managementEnabled:document.getElementById('managementEnabled').checked,
    micGain:Number(document.getElementById('micGain').value),
    announceVolume:Number(document.getElementById('announceVolume').value),
    playbackVolume:Number(document.getElementById('playbackVolume').value)
  };
  api('/api/settings',{method:'POST',body:body}).then(function(){
    toast('Settings saved');return loadAll();
  }).catch(function(e){toast(e.message,true);});
}
function testHa(){
  var body={
    haUrl:document.getElementById('haUrl').value,
    haToken:document.getElementById('haToken').value
  };
  api('/api/ha/test',{method:'POST',body:body}).then(function(r){toast(r.message);}).catch(function(e){toast(e.message,true);});
}
function changePin(){
  var current=document.getElementById('currentPin').value;
  var next=document.getElementById('newPin').value;
  api('/api/challenge').then(function(c){
    return api('/api/pin',{method:'POST',body:{challenge:c.challenge,response:proof(c.challenge,c.salt,current),newPin:next}});
  }).then(function(){
    document.getElementById('currentPin').value='';
    document.getElementById('newPin').value='';
    toast('PIN changed');return loadAll();
  }).catch(function(e){toast(e.message,true);});
}
function logout(){
  api('/api/logout',{method:'POST'}).catch(function(){}).then(function(){
    token='';sessionStorage.removeItem('hdToken');return refreshChallenge();
  });
}
init().catch(function(e){toast(e.message,true);});
</script>
</body>
</html>`;

class ManagementServer_ {
  private server: TcpSocket.Server | null = null;
  private buffers = new Map<TcpSocket.Socket, string>();
  private sessions = new Map<string, number>();
  private failures = new Map<string, {count: number; until: number}>();

  start = async (): Promise<void> => {
    if (this.server) {
      return;
    }
    await ManagementSettings.waitForReady();
    if (!(await ManagementSettings.isEnabled())) {
      return;
    }
    // Android suspends the JS thread when the screen is off, which would make
    // the TCP server accept connections but never answer them ("Failed to fetch").
    WakeLock.acquire('Management');
    try {
      this.server = TcpSocket.createServer(socket => this.onConnection(socket));
      this.server.on('error', err => Logger.error(`Management server error: ${err}`));
      this.server.listen(
        {port: MANAGEMENT_PORT, host: '0.0.0.0'},
        () => {
          Logger.info(`Management server listening on ${MANAGEMENT_PORT}`);
          ZeroconfManager.StartGroupZeroconf().catch(e =>
            Logger.debug(`Unable to advertise setup group: ${e}`),
          );
        },
      );
    } catch (e) {
      this.server = null;
      WakeLock.release();
      Logger.error(`Unable to start management server: ${e}`);
    }
  };

  stop = async (): Promise<void> => {
    const server = this.server;
    this.server = null;
    this.sessions.clear();
    this.buffers.clear();
    if (!server) {
      WakeLock.release();
      return;
    }
    await new Promise<void>(resolve => {
      try {
        server.close(() => resolve());
      } catch (_) {
        resolve();
      }
    });
    WakeLock.release();
    try {
      ZeroconfManager.StopGroupZeroconf().catch(e =>
        Logger.debug(`Unable to stop setup group advertisement: ${e}`),
      );
    } catch (e) {
      Logger.debug(`Unable to stop setup group advertisement: ${e}`);
    }
    Logger.info('Management server stopped');
  };

  maybeStart = async (): Promise<void> => {
    await this.start();
  };

  setEnabled = async (enabled: boolean, deferStop = false): Promise<void> => {
    await ManagementSettings.setEnabled(enabled);
    if (enabled) {
      await this.start();
    } else if (deferStop) {
      setTimeout(() => {
        this.stop().catch(e => Logger.error(`Management stop failed: ${e}`));
      }, 300);
    } else {
      await this.stop();
    }
  };

  getUrl = async (): Promise<string> => {
    const ip = await NetworkInfo.getIPV4Address().catch(() => '');
    return ip ? `http://${ip}:${MANAGEMENT_PORT}/` : `http://<tablet-ip>:${MANAGEMENT_PORT}/`;
  };

  private onConnection = (socket: TcpSocket.Socket): void => {
    socket.setTimeout(SOCKET_TIMEOUT_MS);
    socket.on('data', chunk => this.onData(socket, chunk));
    socket.on('error', err => {
      Logger.debug(`Management socket error: ${err}`);
      this.buffers.delete(socket);
    });
    socket.on('close', () => this.buffers.delete(socket));
    socket.on('timeout', () => socket.destroy());
  };

  private onData = (socket: TcpSocket.Socket, chunk: string | Buffer): void => {
    const text = typeof chunk === 'string' ? chunk : chunk.toString('utf8');
    const existing = this.buffers.get(socket) ?? '';
    const raw = existing + text;
    if (raw.length > MAX_REQUEST_BYTES) {
      this.buffers.delete(socket);
      this.respond(socket, 413, 'Request too large', 'text/plain; charset=utf-8');
      socket.destroy();
      return;
    }
    const headerEnd = raw.indexOf('\r\n\r\n');
    if (headerEnd < 0) {
      this.buffers.set(socket, raw);
      return;
    }
    const lines = raw.slice(0, headerEnd).split('\r\n');
    const first = lines[0]?.split(' ') ?? [];
    const method = first[0] ?? '';
    const target = first[1] ?? '';
    const headers: Record<string, string> = {};
    lines.slice(1).forEach(line => {
      const idx = line.indexOf(':');
      if (idx > 0) {
        headers[line.slice(0, idx).toLowerCase().trim()] = line.slice(idx + 1).trim();
      }
    });
    const contentLength = parseInt(headers['content-length'] ?? '0', 10) || 0;
    const bodyStart = headerEnd + 4;
    if (raw.length < bodyStart + contentLength) {
      this.buffers.set(socket, raw);
      return;
    }
    const body = raw.slice(bodyStart, bodyStart + contentLength);
    this.buffers.delete(socket);
    void this.route(socket, method, target, headers, body);
  };

  private respond = (
    socket: TcpSocket.Socket,
    status: number,
    body: string,
    contentType: string,
  ): void => {
    const payload = Buffer.from(body, 'utf8');
    const head =
      `HTTP/1.1 ${status} ${STATUS_TEXT[status] ?? ''}\r\n` +
      `Content-Type: ${contentType}\r\n` +
      `Content-Length: ${payload.length}\r\n` +
      `Cache-Control: no-store\r\n` +
      `Connection: close\r\n` +
      `X-Content-Type-Options: nosniff\r\n\r\n`;
    try {
      // Writing and ending separately races the native socket close on some
      // devices and can truncate the response. `end(data)` writes the full
      // buffer before closing the connection.
      socket.end(Buffer.concat([Buffer.from(head, 'utf8'), payload]));
    } catch (e) {
      Logger.debug(`Unable to write management response: ${e}`);
      socket.destroy();
    }
  };

  private respondJson = (
    socket: TcpSocket.Socket,
    status: number,
    value: unknown,
  ): void => {
    this.respond(socket, status, JSON.stringify(value), 'application/json; charset=utf-8');
  };

  private bearer = (headers: Record<string, string>): string => {
    const header = headers.authorization ?? '';
    if (!header.toLowerCase().startsWith('bearer ')) {
      return '';
    }
    return header.slice(7).trim();
  };

  private groupProof = (headers: Record<string, string>): {
    challenge: string;
    response: string;
  } => ({
    challenge: headers['x-group-challenge'] ?? '',
    response: headers['x-group-response'] ?? '',
  });

  private isGroupAuthenticated = async (
    headers: Record<string, string>,
  ): Promise<boolean> => {
    const {challenge, response} = this.groupProof(headers);
    if (!challenge || !response) {
      return false;
    }
    if (!(await GroupSettings.isEnabled())) {
      return false;
    }
    return GroupSettings.verifyLocalResponse(challenge, response);
  };

  private isAuthenticated = (token: string): boolean => {
    if (!token) {
      return false;
    }
    const expires = this.sessions.get(token);
    if (!expires) {
      return false;
    }
    if (expires <= Date.now()) {
      this.sessions.delete(token);
      return false;
    }
    return true;
  };

  private issueSession = (): string => {
    const token = randomToken();
    this.sessions.set(token, Date.now() + SESSION_TTL_MS);
    return token;
  };

  private isLocked = (ip: string): boolean => {
    const entry = this.failures.get(ip);
    if (!entry) {
      return false;
    }
    if (entry.until <= Date.now()) {
      this.failures.delete(ip);
      return false;
    }
    return entry.count >= 5;
  };

  private recordFailure = (ip: string): void => {
    const entry = this.failures.get(ip) ?? {count: 0, until: 0};
    entry.count += 1;
    entry.until = Date.now() + 30 * 1000;
    this.failures.set(ip, entry);
  };

  private clearFailures = (ip: string): void => {
    this.failures.delete(ip);
  };

  private async safeGet<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch (e) {
      Logger.debug(`Status lookup failed: ${e}`);
      return fallback;
    }
  }

  private displayName = async (): Promise<string> => {
    const [configuredName, deviceInfo] = await Promise.all([
      this.safeGet(() => Settings.getDeviceName(), ''),
      this.safeGet(() => DeviceCompat.getInfo(), null),
    ]);
    return (
      configuredName ||
      [deviceInfo?.brand, deviceInfo?.model].filter(Boolean).join(' ').trim() ||
      ''
    );
  };

  private status = async (): Promise<Record<string, unknown>> => {
    const [localIP, managementEnabled, hasPin, backgroundEnabled, haConfigured] =
      await Promise.all([
        this.safeGet(() => NetworkInfo.getIPV4Address(), ''),
        ManagementSettings.isEnabled(),
        ManagementSettings.hasPin(),
        BackgroundTaskManager.getIsEnabled(),
        HASettings.isConfigured(),
      ]);
    const deviceName = await this.displayName();
    const uuidValue = await this.safeGet(() => Settings.getHMUUID(), '');
    const micGain = await this.safeGet(() => Settings.getMicGain(), 1);
    const announceVolume = await this.safeGet(() => Settings.getAnnounceVolume(), 1);
    const playbackVolume = await this.safeGet(() => Settings.getPlaybackVolume(), 1);
    const displayState = await this.safeGet(
      () => IntegrationState.getDisplayState(),
      null,
    );
    return {
      appVersion: APP_VERSION,
      deviceName,
      uuid: uuidValue,
      localIP,
      managementUrl: localIP
        ? `http://${localIP}:${MANAGEMENT_PORT}/`
        : `http://<tablet-ip>:${MANAGEMENT_PORT}/`,
      managementEnabled,
      pinConfigured: hasPin,
      haState: HAClient.getState(),
      haConfigured,
      backgroundEnabled,
      backgroundState: TaskState[BackgroundTaskManager.getTaskState()],
      wyomingConnected: WyomingServer.getConnectionState(),
      cheyenneConnected: CheyenneSocket.getConnectionState(),
      micGain,
      announceVolume,
      playbackVolume,
      battery_level: displayState?.battery_level ?? null,
      battery_charging: displayState?.battery_charging ?? false,
      batteryLevel: displayState?.battery_level ?? null,
      batteryCharging: displayState?.battery_charging ?? false,
    };
  };

  private currentSettings = async (): Promise<Record<string, unknown>> => {
    const [haUrl, haToken] = await Promise.all([
      HASettings.getUrl(),
      HASettings.getToken(),
    ]);
    const status = await this.status();
    return {
      haUrl,
      haTokenConfigured: haToken.length > 0,
      deviceName: status.deviceName,
      micGain: status.micGain,
      announceVolume: status.announceVolume,
      playbackVolume: status.playbackVolume,
      backgroundEnabled: status.backgroundEnabled,
      managementEnabled: status.managementEnabled,
      pinConfigured: status.pinConfigured,
    };
  };

  private route = async (
    socket: TcpSocket.Socket,
    method: string,
    target: string,
    headers: Record<string, string>,
    body: string,
  ): Promise<void> => {
    const path = target.split('?')[0];
    const ip = socket.remoteAddress ?? 'unknown';

    if (method === 'GET' && path === '/') {
      this.respond(socket, 200, PAGE, 'text/html; charset=utf-8');
      return;
    }
    if (method === 'GET' && path === '/favicon.ico') {
      this.respond(socket, 204, '', 'text/plain');
      return;
    }

    if (method === 'GET' && path === '/api/challenge') {
      const challenge = await ManagementSettings.newChallenge();
      this.respondJson(socket, 200, challenge);
      return;
    }

    if (method === 'GET' && path === '/api/session') {
      this.respondJson(socket, 200, {
        authenticated: this.isAuthenticated(this.bearer(headers)),
        hasPin: await ManagementSettings.hasPin(),
      });
      return;
    }

    if (method === 'POST' && path === '/api/login') {
      if (this.isLocked(ip)) {
        this.respondJson(socket, 429, {error: 'Too many attempts. Try again shortly.'});
        return;
      }
      const data = parseJson(body);
      if (!data) {
        this.respondJson(socket, 400, {error: 'Invalid JSON'});
        return;
      }
      try {
        if (!(await ManagementSettings.hasPin())) {
          const error = validatePin(String(data.newPin ?? ''));
          if (error) {
            this.respondJson(socket, 400, {error});
            return;
          }
          await ManagementSettings.setPin(String(data.newPin));
        } else {
          const ok = await ManagementSettings.verifyChallengeResponse(
            String(data.challenge ?? ''),
            String(data.response ?? ''),
          );
          if (!ok) {
            this.recordFailure(ip);
            this.respondJson(socket, 401, {error: 'Incorrect PIN / password'});
            return;
          }
        }
        this.clearFailures(ip);
        this.respondJson(socket, 200, {token: this.issueSession()});
      } catch (e: any) {
        this.respondJson(socket, 400, {error: e?.message ?? 'Unable to set PIN'});
      }
      return;
    }

    // Setup group endpoints. /join redeems an invite; the other endpoints use
    // a challenge derived from that invite instead of the management PIN.
    if (method === 'GET' && path === '/api/group/challenge') {
      this.respondJson(socket, 200, await GroupSettings.localChallenge());
      return;
    }

    if (method === 'POST' && path === '/api/group/join') {
      if (this.isLocked(ip)) {
        this.respondJson(socket, 429, {error: 'Too many attempts. Try again shortly.'});
        return;
      }
      const data = parseJson(body);
      if (!data) {
        this.respondJson(socket, 400, {error: 'Invalid JSON'});
        return;
      }
      if (!(await GroupSettings.isEnabled())) {
        this.respondJson(socket, 403, {error: 'Setup group is disabled on this device'});
        return;
      }
      if (!(await ManagementSettings.hasPin())) {
        this.respondJson(socket, 400, {error: 'Set a management PIN before joining a group'});
        return;
      }
      const invite = await GroupSettings.verifyInvite(
        normalizeInvite(String(data.invite ?? '')),
      );
      if (!invite) {
        this.recordFailure(ip);
        this.respondJson(socket, 401, {error: 'Invalid or expired invite'});
        return;
      }
      const host = String(data.host ?? '').trim();
      if (!/^[A-Za-z0-9.-]+$/.test(host)) {
        this.respondJson(socket, 400, {error: 'Invalid device address'});
        return;
      }
      const remoteUuid = String(data.uuid ?? '').slice(0, 128);
      const localUuid = await this.safeGet(() => Settings.getHMUUID(), '');
      if (remoteUuid && remoteUuid === localUuid) {
        this.respondJson(socket, 400, {error: 'A device cannot join itself'});
        return;
      }
      this.clearFailures(ip);
      const member = await GroupSettings.addMember({
        name: String(data.name ?? host).slice(0, 64) || host,
        host,
        url: `http://${host}:${MANAGEMENT_PORT}/`,
        uuid: remoteUuid,
        inviteId: invite.id,
      });
      this.respondJson(socket, 200, {
        ok: true,
        memberId: member.id,
        primary: {
          name: await this.displayName(),
          uuid: localUuid,
        },
      });
      return;
    }

    if (
      (method === 'GET' && path === '/api/group/status') ||
      (method === 'POST' && path === '/api/group/action')
    ) {
      if (!(await this.isGroupAuthenticated(headers))) {
        this.respondJson(socket, 401, {error: 'Invalid group invite'});
        return;
      }
      if (method === 'GET' && path === '/api/group/status') {
        this.respondJson(socket, 200, {
          ...(await this.status()),
          group: await GroupSettings.summary(),
        });
        return;
      }
      const data = parseJson(body);
      if (!data) {
        this.respondJson(socket, 400, {error: 'Invalid JSON'});
        return;
      }
      const action = String(data.action ?? '');
      if (!GroupActions.isSupported(action)) {
        this.respondJson(socket, 400, {error: 'Unsupported group action'});
        return;
      }
      try {
        await GroupActions.run(action, data);
        this.respondJson(socket, 200, {ok: true});
      } catch (e: any) {
        this.respondJson(socket, 400, {
          error: `Group action failed: ${e?.message ?? e}`,
        });
      }
      return;
    }

    if (!path.startsWith('/api/')) {
      this.respondJson(socket, 404, {error: 'Not found'});
      return;
    }

    const token = this.bearer(headers);
    if (!this.isAuthenticated(token)) {
      this.respondJson(socket, 401, {error: 'Unauthorized'});
      return;
    }

    if (method === 'POST' && path === '/api/logout') {
      this.sessions.delete(token);
      this.respondJson(socket, 200, {ok: true});
      return;
    }

    if (method === 'GET' && path === '/api/status') {
      this.respondJson(socket, 200, await this.status());
      return;
    }

    if (method === 'GET' && path === '/api/settings') {
      this.respondJson(socket, 200, await this.currentSettings());
      return;
    }

    if (method === 'POST' && path === '/api/settings') {
      const data = parseJson(body);
      if (!data) {
        this.respondJson(socket, 400, {error: 'Invalid JSON'});
        return;
      }
      try {
        if (typeof data.haUrl === 'string') {
          await HASettings.setUrl(data.haUrl);
        }
        if (typeof data.haToken === 'string' && data.haToken.length > 0) {
          await HASettings.setToken(data.haToken);
        }
        if (typeof data.deviceName === 'string') {
          await Settings.setDeviceName(data.deviceName.slice(0, 64));
        }
        if (typeof data.micGain === 'number' && isFinite(data.micGain)) {
          await Settings.setMicGain(clamp(data.micGain, 0, 11));
        }
        if (typeof data.announceVolume === 'number' && isFinite(data.announceVolume)) {
          await Settings.setAnnounceVolume(clamp(data.announceVolume, 0, 1));
        }
        if (typeof data.playbackVolume === 'number' && isFinite(data.playbackVolume)) {
          await Settings.setPlaybackVolume(clamp(data.playbackVolume, 0, 1));
        }
        if (typeof data.backgroundEnabled === 'boolean') {
          BackgroundTaskManager.setEnabled(data.backgroundEnabled);
          if (data.backgroundEnabled) {
            BackgroundTaskManager.run();
          } else {
            BackgroundTaskManager.stop();
          }
        }
        if (typeof data.managementEnabled === 'boolean') {
          if (data.managementEnabled && !(await ManagementSettings.hasPin())) {
            this.respondJson(socket, 400, {error: 'Set a PIN before enabling web management'});
            return;
          }
          await this.setEnabled(data.managementEnabled, !data.managementEnabled);
        }
        this.respondJson(socket, 200, {ok: true});
      } catch (e: any) {
        this.respondJson(socket, 400, {error: e?.message ?? 'Unable to save settings'});
      }
      return;
    }

    if (method === 'POST' && path === '/api/pin') {
      const data = parseJson(body);
      if (!data) {
        this.respondJson(socket, 400, {error: 'Invalid JSON'});
        return;
      }
      const error = validatePin(String(data.newPin ?? ''));
      if (error) {
        this.respondJson(socket, 400, {error});
        return;
      }
      const ok = await ManagementSettings.verifyChallengeResponse(
        String(data.challenge ?? ''),
        String(data.response ?? ''),
      );
      if (!ok) {
        this.respondJson(socket, 401, {error: 'Current PIN / password is incorrect'});
        return;
      }
      await ManagementSettings.setPin(String(data.newPin));
      this.respondJson(socket, 200, {ok: true});
      return;
    }

    if (method === 'POST' && path === '/api/ha/test') {
      const data = parseJson(body);
      if (!data) {
        this.respondJson(socket, 400, {error: 'Invalid JSON'});
        return;
      }
      try {
        const url = typeof data.haUrl === 'string' && data.haUrl
          ? data.haUrl
          : await HASettings.getUrl();
        const tokenValue =
          typeof data.haToken === 'string' && data.haToken
            ? data.haToken
            : await HASettings.getToken();
        await HAClient.testConnection(url, tokenValue);
        this.respondJson(socket, 200, {message: 'Connected to Home Assistant'});
      } catch (e: any) {
        this.respondJson(socket, 400, {
          error: `Home Assistant error: ${e?.message ?? e}`,
        });
      }
      return;
    }

    this.respondJson(socket, 404, {error: 'Not found'});
  };
}

export const ManagementServer = new ManagementServer_();
