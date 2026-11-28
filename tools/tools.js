const status = document.querySelector("#copy-status");
for (const button of document.querySelectorAll("[data-copy]")) {
  button.addEventListener("click", async () => {
    const prompt = button.closest(".recipe").querySelector(".prompt").textContent.trim();
    try {
      await navigator.clipboard.writeText(prompt);
      status.textContent = "프롬프트를 복사했습니다.";
    } catch {
      status.textContent = "프롬프트 문장을 선택해 복사하세요.";
    }
  });
}
