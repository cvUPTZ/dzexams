// Bridge script to pass messages between landing page and background script
window.addEventListener("message", (event) => {
    // We only accept messages from ourselves
    if (event.source !== window) return;

    if (event.data.type && (event.data.source === "DZ_EXAMS_PAGE")) {
        console.log("Content script received message:", event.data);

        if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
            chrome.runtime.sendMessage(event.data, (response) => {
                window.postMessage({
                    type: "DZ_EXAMS_RESPONSE",
                    requestType: event.data.type,
                    payload: response,
                    source: "DZ_EXAMS_EXTENSION"
                }, "*");
            });
        } else {
            console.error("DzExams Extension: chrome.runtime is undefined. Extension might be broken or not loaded.");
            window.postMessage({
                type: "DZ_EXAMS_RESPONSE",
                requestType: event.data.type,
                payload: { error: "الإضافة غير متصلة أو بها عطل. يرجى إعادة تحميل الإضافة.", status: "offline" },
                source: "DZ_EXAMS_EXTENSION"
            }, "*");
        }
    }
});

console.log("DzExams Extension Bridge Active");
