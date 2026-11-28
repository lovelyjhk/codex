(() => {
  const get = (id) => document.getElementById(id);
  const groupSelect = get("group");
  const search = get("search");
  const resultList = get("results");
  const count = get("count");
  let skills = [];
  function render() {
    const needle = search.value.trim().toLocaleLowerCase("ko-KR");
    const items = skills.filter((skill) => (!groupSelect.value || skill.group === groupSelect.value)
      && [skill.title, skill.description, skill.group_name, skill.id].join(" ").toLocaleLowerCase("ko-KR").includes(needle));
    count.textContent = items.length ? items.length + "가지 스킬" : "다른 검색어를 입력해 보세요.";
    resultList.replaceChildren(...items.map((skill) => {
      const card = document.createElement("li");
      card.className = "skill";
      const category = document.createElement("p");
      category.className = "tag";
      category.textContent = skill.group_name;
      const title = document.createElement("h2");
      title.textContent = skill.title;
      const description = document.createElement("p");
      description.textContent = skill.description;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "button border";
      button.textContent = "요청문 복사";
      button.setAttribute("aria-label", skill.title + " 요청문 복사");
      button.addEventListener("click", async () => {
        const prompt = "doitcodex에서 " + skill.id + " 스킬을 찾아 줘. 받을 자료와 진행 순서를 알려 주고, 내가 준비한 자료로 한 단계씩 진행해 줘.";
        try {
          await navigator.clipboard.writeText(prompt);
          count.textContent = skill.title + " 요청문을 복사했습니다.";
        } catch {
          const visible = document.createElement("p");
          visible.className = "prompt";
          visible.textContent = prompt;
          card.append(visible);
          button.disabled = true;
          count.textContent = "카드에 표시된 요청문을 선택해 복사하세요.";
        }
      });
      card.append(category, title, description, button);
      return card;
    }));
  }
  groupSelect.addEventListener("change", render);
  search.addEventListener("input", render);
  fetch("./catalog.json").then((res) => {
    if (!res.ok) throw Error("catalog");
    return res.json();
  }).then((data) => {
    if (!Array.isArray(data.skills) || data.skills.length !== 100) throw Error("catalog format");
    skills = data.skills;
    const groups = new Map();
    for (const skill of skills) groups.set(skill.group, skill.group_name);
    groups.forEach((name,id) => {
      const option = document.createElement("option");
      option.value = id;
      option.textContent = name;
      groupSelect.append(option);
    });
    render();
  }).catch(() => { count.textContent = "스킬 목록을 불러오지 못했습니다. 페이지를 새로고침해 보세요."; });
})();