(() => {
  const form=document.getElementById("faq-form");
  const question=document.getElementById("question");
  const response=document.getElementById("response");
  const send=document.getElementById("send");
  const endpoint="https://doit-codex-reader-mcp.deareft14.chatgpt.site/codex-faq";
  const element=(tag,text)=>{const result=document.createElement(tag);result.textContent=text;return result;};
  for(const button of form.querySelectorAll("[data-question]")) {
    button.addEventListener("click",()=>{question.value=button.dataset.question;form.requestSubmit();});
  }
  form.addEventListener("submit",async(event)=>{
    event.preventDefault();
    if(send.disabled)return;
    send.disabled=true;
    response.textContent="공식 문서를 확인하고 있습니다.";
    try {
      const reply=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({question:question.value.trim()})});
      const body=await reply.json();
      if(!reply.ok)throw Error(body?.error||"질문을 다시 확인해 주세요.");
      response.replaceChildren(element("h2","공식 문서 안내"));
      if(body.checkedAt)response.append(element("p", "확인 시점 " + new Intl.DateTimeFormat("ko-KR",{dateStyle:"medium",timeStyle:"short",timeZone:"Asia/Seoul"}).format(new Date(body.checkedAt))));
      if(body.status==="stale")response.append(element("p","직전 확인 자료입니다. 최신 조건은 원문 링크에서 확인하세요."));
      const summary=Array.isArray(body.summary)?body.summary:[body.summary];
      for(const item of summary)if(typeof item==="string"&&item)response.append(element("p",item));
      const refs=document.createElement("ul");
      for(const page of body.sources||[]){
        if(typeof page.url!=="string"||!/^https:\/\/(learn\.chatgpt\.com|help\.openai\.com|openai\.com|developers\.openai\.com|chatgpt\.com)\//.test(page.url))continue;
        const item=document.createElement("li");
        const link=element("a",page.title||page.label||"공식 문서");
        link.href=page.url;
        item.append(link);
        if(typeof page.excerpt==="string"&&page.excerpt)item.append(element("p",page.excerpt));
        if(Array.isArray(page.excerpts))for(const excerpt of page.excerpts)if(typeof excerpt==="string")item.append(element("p",excerpt));
        refs.append(item);
      }
      response.append(refs);
    }catch(err){
      response.textContent=err instanceof Error?err.message:"잠시 후 다시 시도해 주세요.";
    }finally{send.disabled=false;}
  });
})();