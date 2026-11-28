import { parseYouTube,sanitizeTheme,defaultTheme,readableInk,fallback,demoBrief,nextEvent,roleReply,interpret,formatKst,kstDate,statuses,previewDemo } from "./workroom-model.js?v=20261128-mini-home";
const get=id=>document.getElementById(id);
const one=selector=>document.querySelector(selector);
const storageKey = "doitcodex-workroom-theme-v1";
const local = ["127.0.0.1","localhost","[::1]"].includes(location.hostname);
let theme;
try { theme=sanitizeTheme(JSON.parse(localStorage.getItem(storageKey))); } catch { theme={...defaultTheme}; }
let currentTrack=fallback;
let originalTrack=fallback;
let brief=null;
let fixture=null;
let currentPreview=null;
let countdown=25*60*1000;
let deadline=0;
let timerId;
const room=get("miniroom");

function applyTheme(){
  const root=document.documentElement.style;
  root.setProperty("--accent",theme.accent);
  one('meta[name="theme-color"]').content=theme.accent;
  root.setProperty("--accent-fg",readableInk(theme.accent));
  root.setProperty("--outfit",theme.outfit);
  room.style.setProperty("--photo-position",theme.position+"%");
  room.style.setProperty("--photo-zoom",theme.zoom+"%");
  if(theme.image) room.style.setProperty("--cover","url("+theme.image+")");
  else room.style.removeProperty("--cover");
  room.classList.toggle("custom-bg",Boolean(theme.image));
  get("theme-color").value=theme.accent;
  get("outfit-color").value=theme.outfit;
  get("image-position").value=theme.position;
  get("image-zoom").value=theme.zoom;
}
function displayTrack(track){
  currentTrack=track;
  get("track-image").src="https://i.ytimg.com/vi/"+track.id+"/hqdefault.jpg";
  get("youtube-link").href="https://www.youtube.com/watch?v="+track.id;
  get("track-name").textContent=track.title;
  get("track-label").textContent=track.label;
}
const personalTrack=id=>({id,title:"내가 고른 YouTube 영상",label:"내 BGM"});
function stopVideo(){
  get("player").replaceChildren();
  get("player").hidden=true;
}
function playVideo(){
  const player=get("player");
  if(player.firstChild){player.scrollIntoView({block:"nearest"});return;}
  const src=new URL("https://www.youtube-nocookie.com/embed/"+currentTrack.id);
  player.hidden=false;
  player.scrollIntoView({block:"nearest"});
  const rect=player.getBoundingClientRect();
  const height=Math.max(0,Math.min(window.innerHeight,rect.bottom)-Math.max(0,rect.top));
  if(height>=rect.height/2) src.searchParams.set("autoplay","1");
  if(location.origin!=="null")src.searchParams.set("origin",location.origin);
  const frame=document.createElement("iframe");
  frame.title="YouTube 작업용 음악 플레이어";
  frame.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen=true;
  frame.referrerPolicy="strict-origin-when-cross-origin";
  frame.src=src.href;
  player.append(frame);
}
get("play").addEventListener("click",playVideo);
get("music-form").addEventListener("submit",event=>{
  event.preventDefault();
  const id=parseYouTube(get("video-url").value);
  if(!id){get("music-status").textContent="YouTube 영상 링크로 입력해 주세요.";return;}
  theme.track=id;
  stopVideo();
  displayTrack(personalTrack(id));
  get("music-status").textContent="배너를 바꿨어요. 다시 열 때 쓰려면 미니룸 꾸미기에서 테마를 저장하세요.";
});
function showTimer(ms){
  const seconds=Math.max(0,Math.ceil(ms/1000));
  get("timer").textContent=String(Math.floor(seconds/60)).padStart(2,"0")+":"+String(seconds%60).padStart(2,"0");
}
function pause(reason){
  if(timerId) clearInterval(timerId);
  timerId=undefined;
  room.classList.remove("working");
  get("pause").hidden=true;
  get("start").disabled=false;
  get("work-status").textContent=reason;
  stopVideo();
}
get("start").addEventListener("click",()=>{
  if(timerId) return;
  if(countdown===0) countdown=25*60*1000;
  deadline=Date.now()+countdown;
  room.classList.add("working");
  get("start").disabled=true;
  get("pause").hidden=false;
  get("profile-status").textContent="집중하는 중";
  get("greeting").textContent="모찌도 곁에서 함께 작업해요.";
  get("work-status").textContent="집중 시간을 시작했어요.";
  playVideo();
  timerId=setInterval(()=>{
    countdown=Math.max(0,deadline-Date.now());
    showTimer(countdown);
    if(countdown===0) {get("profile-status").textContent="한 세션 완료";pause("25분을 마쳤어요. 잠깐 쉬어요.");}
  },250);
});
get("pause").addEventListener("click",()=>{
  countdown=Math.max(0,deadline-Date.now());
  get("profile-status").textContent="잠깐 쉬는 중";
  pause("타이머를 멈췄어요. 작업 시작을 누르면 이어집니다.");
});
function renderList(id,rows,format){
  const values=rows.length ? rows.map(format) : ["기록 없음"];
  get(id).replaceChildren(...values.map(value=>{const li=document.createElement("li");li.textContent=value;return li;}));
}
function renderBrief(){
  const task=brief.open_tasks[0];
  const next=nextEvent(brief,new Date());
  get("priority").textContent=task?.title??"미결 업무 기록 없음";
  get("next-event").textContent=next ? formatKst(next.start)+" · "+next.title : "남은 일정 기록 없음";
  get("source-mark").textContent=brief.source_label+" · "+brief.date;
  renderList("calendar-list",brief.schedule,x=>formatKst(x.start)+" "+x.title);
  renderList("mail-list",brief.mail,x=>x.category+" · "+x.summary);
  renderList("messenger-list",brief.messenger,x=>x.category+" · "+x.summary);
  renderList("task-list",brief.open_tasks,x=>x.title+" · "+(statuses[x.status]??"미결"));
}
function say(role){
  const response=roleReply(role,brief,new Date());
  get("answer").textContent=response;
  get("greeting").textContent=response.split("\n")[0];
}
get("chat-form").addEventListener("submit",event=>{
  event.preventDefault();
  say(interpret(get("question").value));
});
for(const button of document.querySelectorAll("[data-ask],[data-role]")){
  button.addEventListener("click",()=>say(button.dataset.ask??button.dataset.role));
}
get("read-brief").addEventListener("click",()=>{
  if(!brief){say("tasks");return;}
  get("answer").textContent=roleReply("tasks",brief,new Date())+"\n"+roleReply("calendar",brief,new Date())+"\n메일 "+brief.mail.length+"개 · 메신저 "+brief.messenger.length+"개";
  get("chat-title").scrollIntoView({block:"nearest"});
});
for(const [id,key,type] of [["theme-color","accent","color"],["outfit-color","outfit","color"],["image-position","position","number"],["image-zoom","zoom","number"]]){
  get(id).addEventListener("input",event=>{theme[key]=type==="number"?Number(event.target.value):event.target.value;applyTheme();});
}
get("background-file").addEventListener("change",async event=>{
  const file=event.target.files[0];
  if(!file) return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>2_000_000){
    get("theme-status").textContent="2MB 이하 PNG·JPG·WebP 이미지를 선택해 주세요.";return;
  }
  const reader=new FileReader();
  reader.onload=()=>{
    theme=sanitizeTheme({...theme,image:reader.result});
    applyTheme();
    get("theme-status").textContent=theme.image ? "사진을 넣었어요. 위치와 크기를 조절한 뒤 테마를 저장하세요." : "지원되는 이미지 형식을 확인해 주세요.";
  };
  reader.onerror=()=>{get("theme-status").textContent="사진을 읽지 못했어요.";};
  reader.readAsDataURL(file);
});
get("save-theme").addEventListener("click",()=>{
  try {localStorage.setItem(storageKey,JSON.stringify(theme));get("theme-status").textContent="이 브라우저에 테마를 저장했어요.";}
  catch {get("theme-status").textContent="저장 공간이 부족합니다. 더 작은 사진으로 다시 시도해 주세요.";}
});
get("reset-theme").addEventListener("click",()=>{
  theme={...defaultTheme};
  stopVideo();
  displayTrack(originalTrack);
  applyTheme();
  try {localStorage.removeItem(storageKey);} catch {}
  get("background-file").value="";
  get("video-url").value="";
  get("theme-status").textContent="기본 크리스마스 테마로 돌아왔어요.";
});
const cards=[
  ["오운완","오늘 운동 완료","퇴근하고 오운완!"],
  ["중꺾마","중요한 건 꺾이지 않는 마음","아직 한 번 더 해볼 수 있어. 중꺾마."],
  ["갓생","목표를 꾸준하게 실천하며 사는 생활","아침에 책 열 쪽을 읽으며 갓생을 시작했다."],
  ["꾸안꾸","꾸민 듯 안 꾸민 듯한 스타일","오늘은 꾸안꾸 차림으로 출근했어."],
];
let card=0;
get("next-word").addEventListener("click",()=>{
  card=(card+1)%cards.length;
  const [word,meaning,example]=cards[card];
  const name=document.createElement("strong");
  name.textContent=word;
  get("word").replaceChildren(name," · "+meaning);
  get("word-example").textContent="“"+example+"”";
});
function setFields(date) {
  get("event-start").value=date+"T11:00";
  get("event-end").value=date+"T11:30";
}
get("schedule-form").addEventListener("submit",async event=>{
  event.preventDefault();
  currentPreview=null;
  get("save-event").hidden=true;
  const body={title:get("event-title").value,start:get("event-start").value+":00+09:00",end:get("event-end").value+":00+09:00"};
  try {
    let result;
    if(local){
      const response=await fetch("./workroom-api/preview",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
      result=await response.json();
      if(!response.ok) throw new Error(result.error??"현지 일정 미리보기를 읽지 못했습니다.");
    } else {
      await initialized;
      if(!fixture) throw new Error("예시 메모를 불러오지 못했어요. 페이지를 다시 열어 주세요.");
      result=await previewDemo(fixture,body);
    }
    if(result.status!=="ready") {
      get("schedule-status").textContent=(result.status==="duplicate"?"같은 일정이 있어요. ":"시간이 겹쳐요. ")+result.conflicts.map(x=>x.title).join(", ");
      return;
    }
    currentPreview=result;
    get("schedule-status").textContent="겹치는 일정이 없어요. 파일을 받아 캘린더에서 열고 시간을 확인하세요.";
    get("save-event").hidden=false;
  } catch(error) {get("schedule-status").textContent=error.message;}
});
get("schedule-form").addEventListener("input",()=>{
  currentPreview=null;
  get("save-event").hidden=true;
  get("schedule-status").textContent="";
});
get("save-event").addEventListener("click",()=>{
  if(!currentPreview?.ics) return;
  const url=URL.createObjectURL(new Blob([currentPreview.ics],{type:"text/calendar;charset=utf-8"}));
  const anchor=document.createElement("a");
  anchor.href=url;
  anchor.download="workroom-focus.ics";
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
applyTheme();
displayTrack(theme.track?personalTrack(theme.track):fallback);
const now=new Date();
get("today").textContent=new Intl.DateTimeFormat("ko-KR",{dateStyle:"long",timeZone:"Asia/Seoul"}).format(now);
setFields(kstDate(now));
async function initialize(){
  try {
    const response=await fetch(local?"./workroom-api/brief":"./demo-data.json");
    if(!response.ok) throw new Error();
    const data=await response.json();
    if(local){brief=data;}else{fixture=data;brief=demoBrief(data,data.sample_date);}
    renderBrief();
    setFields(brief.date);
  } catch {get("priority").textContent="작업실 메모를 불러오지 못했어요.";}
  if(local){
    try {
      const response=await fetch("./workroom-api/bgm");
      if(!response.ok) return;
      const result=await response.json();
      if(!/^[A-Za-z0-9_-]{11}$/.test(result.id)) return;
      originalTrack=result;
      if(!theme.track&&!get("player").firstChild) displayTrack(result);
    } catch {}
  }
}
const initialized=initialize();

for(const link of document.querySelectorAll(".sidebar nav a")){
  link.addEventListener("click",()=>{
    for(const entry of document.querySelectorAll(".sidebar nav a")) entry.classList.toggle("active",entry===link);
    if(link.hash==="#decorate") get("decorate").open=true;
  });
}
for(const button of document.querySelectorAll("[data-outfit]")){
  button.addEventListener("click",()=>{theme.outfit=button.dataset.outfit;applyTheme();});
}
get("copy-skill").addEventListener("click",async()=>{
  try {await navigator.clipboard.writeText(get("skill-prompt").textContent);get("skill-status").textContent="코덱스 대화에 붙여 넣어 내 스킬을 만들어 보세요.";}
  catch {get("skill-status").textContent="위 프롬프트 문장을 선택해 복사해 주세요.";}
});
const dialog=get("mcp-dialog");
const hints={
  get_workroom_brief:"브리핑 날짜와 workroom.json의 날짜가 같은지 확인해 보세요. 열린 업무가 기한 순서로 보입니다.",
  preview_focus_schedule:"일정 미리보기 칸에 시작과 종료를 채우고, 이미 등록된 시간을 하나 비교해 보세요.",
};
get("open-mcp").addEventListener("click",()=>dialog.showModal());
get("mcp-tool").addEventListener("change",()=>{get("mcp-hint").hidden=true;get("mcp-result").textContent="도구를 실행하면 응답이 표시됩니다.";});
get("show-mcp-hint").addEventListener("click",()=>{
  const hint=get("mcp-hint");
  hint.textContent=hints[get("mcp-tool").value];
  hint.hidden=false;
});
get("run-mcp").addEventListener("click",async()=>{
  const tool=get("mcp-tool").value;
  const output=get("mcp-result");
  const button=get("run-mcp");
  button.disabled=true;
  output.textContent="응답을 확인하는 중이에요.";
  try {
    if(!local) await initialized;
    const input=tool==="get_workroom_brief"?{date:brief?.date??kstDate(new Date())}:{title:get("event-title").value,
      start:get("event-start").value+":00+09:00",end:get("event-end").value+":00+09:00"};
    let result;
    if(local){
      const response=await fetch("./workroom-api/practice",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tool,input})});
      result=await response.json();
      if(!response.ok) throw Error(result.error??"도구 실행을 다시 확인해 주세요.");
    } else {
      if(!fixture) throw Error("예시 메모를 불러오지 못했어요. 페이지를 다시 열어 주세요.");
      result=tool==="get_workroom_brief"?demoBrief(fixture,input.date):await previewDemo(fixture,input);
    }
    output.textContent=(local?"실제 MCP 도구 응답":"공개 페이지의 예시 응답")+"\n"+JSON.stringify(result,null,2);
  } catch(error) {output.textContent=error.message;}
  finally {button.disabled=false;}
});

document.addEventListener("visibilitychange",()=>{if(document.hidden)stopVideo();});
