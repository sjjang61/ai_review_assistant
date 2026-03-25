// Content script — 향후 사내 평가 시스템 페이지 자동 감지에 활용
// 현재는 페이지 정보를 background로 전달하는 역할만 수행

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GET_PAGE_INFO") {
    sendResponse({
      url: window.location.href,
      title: document.title,
    });
  }
});
