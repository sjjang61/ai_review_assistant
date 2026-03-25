// 확장 설치 시 기본 API URL 설정
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.sync.set({ apiBase: "http://localhost:8000" });
});

// content script에서 API 요청 중계 (CORS 우회용)
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GENERATE_FEEDBACK") {
    chrome.storage.sync.get({ apiBase: "http://localhost:8000" }, async (items) => {
      try {
        const res = await fetch(`${items.apiBase}/api/feedback/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(message.payload),
        });
        const data = await res.json();
        sendResponse({ success: true, data });
      } catch (e: unknown) {
        sendResponse({
          success: false,
          error: e instanceof Error ? e.message : "알 수 없는 오류",
        });
      }
    });
    return true; // async response
  }
});
