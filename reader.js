(() => {
  const DAY = 86_400_000;
  const KST = 9 * 3_600_000;
  const START = Date.UTC(2026, 10, 28) / DAY;
  const COMPLETE_KEY = "doitcodex-completed-v1";
  const WELCOME_KEY = "doitcodex-welcome-v1";
  const get = (id) => document.getElementById(id);
  const welcome = get("welcome");
  const copy = get("copy");
  const hint = get("hint");
  const complete = get("complete");
  let challenges = [];
  let selected = 0;
  let today = 0;
  let displayedDay = 0;

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function write(key, data) {
    try { localStorage.setItem(key, data); return true; } catch { return false; }
  }

  let saved;
  try { saved = JSON.parse(read(COMPLETE_KEY)); } catch { saved = []; }
  const completed = new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : []);

  function calendarDay() {
    return Math.floor((Date.now() + KST) / DAY);
  }
  function dailyIndex(day) {
    return ((day - START) % challenges.length + challenges.length) % challenges.length;
  }
  function status(text) {
    get("status").textContent = text;
  }
  function lessonButton(challenge, index) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "lesson";
    if (index === selected) button.setAttribute("aria-current", "true");
    button.append(challenge.title);
    const label = document.createElement("span");
    label.className = "lesson-state";
    label.textContent = completed.has(challenge.id) ? "완료" : index === today ? "오늘" : "";
    button.append(label);
    button.addEventListener("click", () => {
      selected = index;
      render();
      get("challenge-title").focus();
    });
    item.append(button);
    return item;
  }

  function render() {
    const current = challenges[selected];
    const done = completed.has(current.id);
    get("day-label").textContent = selected === today ? "오늘의 챌린지" : "선택한 실습";
    get("date").textContent = new Intl.DateTimeFormat("ko-KR",{dateStyle:"long",timeZone:"UTC"})
      .format(new Date(displayedDay * DAY)) + " (한국시간)";
    get("challenge-title").textContent = current.title;
    get("challenge-title").tabIndex = -1;
    get("prompt").textContent = current.prompt;
    get("answer-request").textContent = "doitcodex 답안 점검 스킬로 " + current.id + " 실습의 내 답안을 봐 줘. 확인된 기준과 보완할 한 가지를 알려 줘. 내 답안은 [여기에 붙여 넣기].";
    get("hint-text").textContent = current.hint;
    get("hint-text").hidden = true;
    hint.textContent = "첫 힌트 보기";
    hint.setAttribute("aria-expanded","false");
    complete.textContent = done ? "완료 취소" : "완료 표시";
    complete.setAttribute("aria-pressed", String(done));
    const count = challenges.filter((challenge) => completed.has(challenge.id)).length;
    get("progress").textContent = count + " / " + challenges.length + " 완료";
    get("progress-bar").max = challenges.length;
    get("progress-bar").value = count;
    get("challenge-list").replaceChildren(...challenges.map(lessonButton));
    status("");
  }

  function showWelcome() {
    if (typeof welcome.showModal === "function") {
      if (!welcome.open) welcome.showModal();
    } else {
      welcome.setAttribute("open", "");
    }
  }
  get("open-welcome").addEventListener("click", showWelcome);
  welcome.addEventListener("close", () => {
    write(WELCOME_KEY, "seen");
    if (welcome.returnValue === "start") get("daily").scrollIntoView({block:"start"});
  });
  if (!read(WELCOME_KEY)) showWelcome();

  hint.addEventListener("click", () => {
    const panel = get("hint-text");
    panel.hidden = !panel.hidden;
    hint.setAttribute("aria-expanded", String(!panel.hidden));
    hint.textContent = panel.hidden ? "첫 힌트 보기" : "힌트 접기";
  });

  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(challenges[selected].prompt);
      status("복사했습니다. 연결한 코덱스 대화에 붙여 넣으세요.");
    } catch {
      const range = document.createRange();
      range.selectNodeContents(get("prompt"));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status("프롬프트를 선택했습니다. Ctrl+C 또는 Command+C로 복사하세요.");
    }
  });

  get("copy-answer").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(get("answer-request").textContent);
      status("점검 요청문을 복사했습니다. 코덱스 대화에서 내 답안을 붙여 넣으세요.");
    } catch {
      status("아래 요청문을 선택해 직접 복사해 주세요.");
    }
  });

  complete.addEventListener("click", () => {
    const id = challenges[selected].id;
    const adding = !completed.has(id);
    if (adding) completed.add(id);
    else completed.delete(id);
    const stored = write(COMPLETE_KEY, JSON.stringify([...completed]));
    render();
    status(stored ? (adding ? "실습을 완료로 표시했습니다." : "완료 표시를 취소했습니다.") : "현재 열린 페이지에 반영했습니다.");
  });

  function refreshDay() {
    const day = calendarDay();
    if (!challenges.length || displayedDay === day) return;
    const followToday = selected === today;
    displayedDay = day;
    today = dailyIndex(day);
    if (followToday) selected = today;
    render();
  }

  fetch("./daily-challenges.json").then((response) => {
    if (!response.ok) throw new Error("challenge list");
    return response.json();
  }).then((items) => {
    if (!Array.isArray(items) || !items.length ||
        !items.every((item) => ["id","title","prompt","hint"].every((key) => typeof item[key] === "string"))) {
      throw new Error("challenge format");
    }
    challenges = items;
    displayedDay = calendarDay();
    today = dailyIndex(displayedDay);
    selected = today;
    render();
    [copy, hint, complete].forEach((button) => { button.disabled = false; });
    window.addEventListener("focus", refreshDay);
    setInterval(refreshDay, 60_000);
  }).catch(() => {
    get("challenge-title").textContent = "실습을 불러오지 못했습니다";
    status("페이지를 새로고침하거나 위의 튜토리얼을 열어 주세요.");
  });
})();
