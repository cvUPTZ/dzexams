const inputArea = document.getElementById('user-request');
const processBtn = document.getElementById('process-btn');
const resultsContainer = document.getElementById('results-container');
const extensionStatus = document.getElementById('extension-status');
const globalActions = document.getElementById('global-actions');

// 1. Check if extension bridge is active
window.addEventListener("load", () => {
    // Ping extension to check status
    pingExtension();
});

function pingExtension() {
    window.postMessage({ type: "PING", source: "DZ_EXAMS_PAGE" }, "*");
}

// 2. Listen for messages from extension bridge
window.addEventListener("message", (event) => {
    if (event.source !== window || event.data.source !== "DZ_EXAMS_EXTENSION") return;

    if (event.data.type === "DZ_EXAMS_RESPONSE") {
        handleExtensionResponse(event.data);
    }
});

function handleExtensionResponse(data) {
    if (data.action === "PONG") {
        extensionStatus.classList.add("online");
        extensionStatus.innerHTML = '<span class="dot"></span> الإضافة متصلة وجاهزة';
    }
    // ... handle other responses (PARSE_INTENT, FETCH_FILES, etc.)
}

processBtn.addEventListener("click", () => {
    const text = inputArea.value.trim();
    if (!text) return;

    // Send to extension for parsing
    window.postMessage({
        type: "PARSE_INTENT",
        payload: text,
        source: "DZ_EXAMS_PAGE"
    }, "*");

    // UI Feedback
    processBtn.disabled = true;
    processBtn.textContent = "جاري التحليل...";
});

// Simple placeholder for now - real functionality requires the background.js logic
console.log("Landing page script initialized");
