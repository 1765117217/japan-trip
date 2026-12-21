export const FLIGHT_VAULT_KEY='japan-flight-centre-encrypted-v1';
const SESSION='japan-flight-centre-session-key-v1';
const FORMAT='japan-flight-v1';
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes)));
const unb64=str=>Uint8Array.from(atob(str),c=>c.charCodeAt(0));
const aad=kind=>enc.encode(FORMAT+':'+kind);
export function validEnvelope(v,kind){
  if(!v||v.format!==FORMAT||v.kind!==kind||v.kdf!=='PBKDF2-SHA256'||v.cipher!=='AES-256-GCM'||v.iterations!==600000)return false;
  try{return unb64(v.salt).length===16&&unb64(v.iv).length===12&&unb64(v.ciphertext).length>=16}catch{return false}
}
export async function deriveFlightKey(password,gate){
  if(!validEnvelope(gate,'gate'))throw Error('解锁资料格式不正确');
  const seed=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:unb64(gate.salt),iterations:gate.iterations},seed,{name:'AES-GCM',length:256},true,['encrypt','decrypt']);
}
export async function openEnvelope(key,gate,record,kind){
  if(!validEnvelope(record,kind)||gate.salt!==record.salt)throw Error('不兼容的加密文件');
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(record.iv),additionalData:aad(kind)},key,unb64(record.ciphertext));
  return JSON.parse(dec.decode(bytes));
}
export async function sealPassengers(key,gate,passengers){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const payload=enc.encode(JSON.stringify({passengers}));
  const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad('passengers')},key,payload);
  return {...gate,kind:'passengers',iv:b64(iv),ciphertext:b64(cipher)};
}
export async function saveSessionKey(key){
  // A tab-scoped unlocked session. Never include the key in application backups.
  try{sessionStorage.setItem(SESSION,b64(await crypto.subtle.exportKey('raw',key)))}catch{}
}
export async function readSessionKey(gate){
  try{
    const raw=sessionStorage.getItem(SESSION);
    if(!raw)return null;
    const key=await crypto.subtle.importKey('raw',unb64(raw),{name:'AES-GCM'},false,['encrypt','decrypt']);
    await openEnvelope(key,gate,gate,'gate');
    return key;
  }catch{clearSessionKey();return null}
}
export function clearSessionKey(){try{sessionStorage.removeItem(SESSION)}catch{}}
export function validatePassengers(input){
  const rows=Array.isArray(input)?input:input?.passengers;
  if(!Array.isArray(rows)||rows.length!==6)throw Error('必须包含6名乘客。');
  const text=(v,label,max=100)=>{
    if(v==null)return '';
    if(typeof v!=='string'||v.length>max||/[\u0000-\u001f]/.test(v))throw Error(label+'格式无效');
    return v.trim();
  };
  const ids=new Set();
  return rows.map(r=>{
    if(!r||typeof r!=='object')throw Error('乘客格式无效');
    const passengerId=text(r.passengerId,'乘客ID',50);
    if(!passengerId||ids.has(passengerId))throw Error('每位乘客须有独立ID。');
    ids.add(passengerId);
    const firstName=text(r.firstName,'名字'),lastName=text(r.lastName,'姓氏');
    if(!firstName||!lastName)throw Error('请填写乘客姓氏和名字。');
    const result={passengerId,firstName,lastName};
    for(const key of ['outbound','return']){
      const pnr=text(r[key+'PNR'],'PNR',12).toUpperCase();
      if(pnr&&!/^[A-Z0-9]{6}$/.test(pnr))throw Error('航空公司PNR须为6位字母及数字，未知时留空。');
      const seat=text(r[key+'Seat'],'座位',12).toUpperCase();
      const bag=r[key+'Baggage']??20;
      if(typeof bag!=='number'||!Number.isFinite(bag)||bag<0||bag>100)throw Error('托运行李公斤数无效。');
      if(r[key+'CheckedIn']!==undefined&&typeof r[key+'CheckedIn']!=='boolean')throw Error('值机状态必须为布尔值。');
      Object.assign(result,{[key+'PNR']:pnr,[key+'Seat']:seat,[key+'Baggage']:bag,[key+'CheckedIn']:r[key+'CheckedIn']===true});
    }
    return result;
  });
}
export function groupPassengers(passengers,leg){
  const groups=new Map();
  for(const row of passengers){
    const ref=row[leg+'PNR'];
    const groupId=ref?'pnr:'+ref:'missing:'+row.passengerId;
    if(!groups.has(groupId))groups.set(groupId,{ref,passengers:[]});
    groups.get(groupId).passengers.push(row);
  }
  return [...groups.values()];
}
export function anonymousPassengers(){
  return Array.from({length:6},(_,i)=>({
    passengerId:'demo-'+(i+1),firstName:'EXAMPLE '+(i+1),lastName:'DEMO',
    outboundPNR:i<3?'DEMOA1':'DEMOA2',returnPNR:'DEMOB'+Math.min(i+1,5),
    outboundBaggage:20,returnBaggage:20,outboundSeat:'',returnSeat:'',
    outboundCheckedIn:false,returnCheckedIn:false
  }));
}
