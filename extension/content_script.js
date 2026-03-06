// Bridge script to pass messages between landing page and background script
window.addEventListener("message", (event) => {
    // We only accept messages from ourselves
    if (event.source !== window) return;

    if (event.data.type && (event.data.source === "DZ_EXAMS_PAGE")) {
        console.log("Content script received message:", event.data);
        chrome.runtime.sendMessage(event.data, (response) => {
            window.postMessage({
                type: "DZ_EXAMS_RESPONSE",
                requestType: event.data.type,
                payload: response,
                source: "DZ_EXAMS_EXTENSION"
            }, "*");
        });
    }
});

console.log("DzExams Extension Bridge Active");
