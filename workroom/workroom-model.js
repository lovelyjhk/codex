const supported = new Set(["www.youtube.com","youtube.com","m.youtube.com","youtu.be"]);
const videoId = /^[A-Za-z0-9_-]{11}$/;
export const fallback = { id:"5yx6BWlEVcY", title:"Chillhop Radio · Chillhop Music", label:"추천 BGM" };
export const defaultTheme = { accent:"#a9223c", outfit:"#db4861", image:"", position:55, zoom:100, track:null };

export function parseYouTube(input) {
  let url;
  try { url = new URL(input.trim()); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port || !supported.has(url.hostname)) return null;
  const [, part, pathId] = url.pathname.split("/");
  const id = url.hostname === "youtu.be" ? part : url.pathname === "/watch" ? url.searchParams.get("v")
    : ["embed","live","shorts"].includes(part) ? pathId : null;
  return videoId.test(id ?? "") ? id : null;
}

export function sanitizeTheme(value) {
  if (!value || typeof value !== "object") return { ...defaultTheme };
  const color = (v, initial) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : initial;
  const limit = (v, initial, low, high) => typeof v === "number" && Number.isFinite(v) ? Math.min(high,Math.max(low,v)) : initial;
  const image = typeof value.image === "string" && value.image.length < 2_850_000 &&
    /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value.image) ? value.image : "";
  return {
    accent:color(value.accent,defaultTheme.accent),outfit:color(value.outfit,defaultTheme.outfit),image,
    position:limit(value.position,55,0,100),zoom:limit(value.zoom,100,100,180),
    track:typeof value.track === "string" && videoId.test(value.track) ? value.track : null,
  };
}
export function readableInk(hex) {
  const levels = hex.slice(1).match(/../g).map(s => parseInt(s,16)/255)
    .map(s => s <= 0.04045 ? s/12.92 : ((s+0.055)/1.055)**2.4);
  const light = levels[0]*.2126+levels[1]*.7152+levels[2]*.0722;
  return light > .179 ? "#000000" : "#ffffff";
}
export const kstDate = now => new Date(now.getTime()+9*3600000).toISOString().slice(0,10);
export const formatKst = value => new Intl.DateTimeFormat("ko-KR",{timeZone:"Asia/Seoul",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(value));
export const statuses = { blocked:"확인 필요", in_progress:"진행 중", open:"할 일" };

export function demoBrief(input, date) {
  return {
    date,
    schedule: input.schedule.filter(x=>x.start.startsWith(date)),
    mail:input.mail.filter(x=>x.date===date),
    messenger:input.messenger.filter(x=>x.date===date),
    open_tasks:input.tasks.filter(x=>x.status!=="done").sort((a,b)=>(a.due_on??"9999").localeCompare(b.due_on??"9999")),
    source_label:"예시 브리핑",
  };
}

export function nextEvent(brief, now) {
  const compareDay = kstDate(now);
  return [...brief.schedule].sort((a,b)=>a.start.localeCompare(b.start))
    .find(item=>brief.date!==compareDay || Date.parse(item.end) >= now.getTime());
}
export function interpret(question) {
  if (/메신저|채팅|슬랙|팀즈|카톡|메일|메시지|편지/.test(question)) return "messages";
  if (/일정|예약|캘린더|회의|시간/.test(question)) return "calendar";
  if (/미결|할 일|뭐부터|작업|업무|브리핑|해야/.test(question)) return "tasks";
  return "fallback";
}
export function roleReply(role, brief, now) {
  if (!brief) return "브리핑을 확인한 다음 다시 물어봐 주세요.";
  const event = nextEvent(brief,now);
  if (role==="pet") return "모찌: 오늘도 왔구나! 한 가지씩 해보자.";
  if (role==="calendar") return event
    ? "일정 친구: "+formatKst(event.start)+"에 ‘"+event.title+"’이 있어요."
    : "일정 친구: 남은 일정이 로컬 메모에 없어요.";
  if (role==="messages") {
    const memo=[...brief.mail,...brief.messenger][0]?.summary;
    return "메일 메모 "+brief.mail.length+"개, 메신저 메모 "+brief.messenger.length+"개예요."+ (memo?"\n먼저 볼 내용 · "+memo:"");
  }
  if (role==="fallback") return "일정, 메일·메신저, 미결 업무 중에서 물어봐 주세요.";
  const t=brief.open_tasks[0];
  return t ? "먼저 ‘"+t.title+"’부터 확인해요. "+(statuses[t.status]??"미결")+(t.due_on?" · 기한 "+t.due_on:"")+"\n미결 업무 "+brief.open_tasks.length+"개가 있어요."
    : "로컬 메모에 등록된 미결 업무가 없어요.";
}
function fold(line) {
  const parts=[""];
  const bytes=new TextEncoder();
  for(const ch of line) {
    const last=parts.length-1;
    if(bytes.encode(parts[last]+ch).length>75) parts.push(" "+ch);
    else parts[last]+=ch;
  }
  return parts.join("\r\n");
}
const stamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g,"");
export async function previewDemo(input, { title,start,end }, now = new Date()) {
  title=title.trim().normalize("NFC");
  if(!title || title.length>70 || /[\u0000-\u001f\u007f\u2028\u2029]/.test(title)) throw new RangeError("일정 제목을 한 줄로 입력해 주세요.");
  const first=new Date(start), last=new Date(end);
  if(!Number.isFinite(+first) || !Number.isFinite(+last) || +first>=+last) throw new RangeError("종료를 시작보다 늦게 입력해 주세요.");
  const conflicts=input.schedule.filter(e=>+first<Date.parse(e.end) && Date.parse(e.start)<+last);
  if(conflicts.length){
    const same=conflicts.some(e=>e.kind==="focus"&&e.title===title&&+first===Date.parse(e.start)&&+last===Date.parse(e.end));
    return {status:same?"duplicate":"conflict",conflicts,ics:null};
  }
  const hashed=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify([title,first,last])));
  const booking_id=Array.from(new Uint8Array(hashed).slice(0,12),x=>x.toString(16).padStart(2,"0")).join("");
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Do it! Codex//My Workroom//KO","BEGIN:VEVENT",
    "UID:"+booking_id+"@workroom.example","DTSTAMP:"+stamp(now),"DTSTART:"+stamp(first),"DTEND:"+stamp(last),
    "SUMMARY:"+title.replace(/[\\,;]/g,"\\$&"),"END:VEVENT","END:VCALENDAR"];
  return {status:"ready",booking_id,ics:lines.map(fold).join("\r\n")+"\r\n"};
}
