const inputArea = document.getElementById('user-request');
const processBtn = document.getElementById('process-btn');
const resultsContainer = document.getElementById('results-container');
const extensionStatus = document.getElementById('extension-status');
const globalActions = document.getElementById('global-actions');

let currentQuery = null;

// 1. Check if extension bridge is active
window.addEventListener("load", () => {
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
    if (data.requestType === "PING") {
        extensionStatus.classList.add("online");
        extensionStatus.innerHTML = '<span class="dot"></span> الإضافة متصلة وجاهزة';
    }

    if (data.requestType === "PARSE_INTENT") {
        if (data.payload.error) {
            alert("خطأ في التحليل: " + data.payload.error);
            resetUI();
            return;
        }
        currentQuery = data.payload;
        processBtn.textContent = "جاري جلب الملفات...";
        // Trigger fetch
        window.postMessage({
            type: "FETCH_FILES",
            payload: currentQuery,
            source: "DZ_EXAMS_PAGE"
        }, "*");
    }

    if (data.requestType === "FETCH_FILES") {
        displayResults(data.payload);
        resetUI();
    }
}

function resetUI() {
    processBtn.disabled = false;
    processBtn.textContent = "تحليل الطلب";
}

function displayResults(files) {
    resultsContainer.innerHTML = "";
    if (files.length === 0) {
        resultsContainer.innerHTML = '<p class="error-msg">لم يتم العثور على ملفات. حاول تغيير الطلب.</p>';
        return;
    }

    files.forEach(file => {
        const card = document.createElement('div');
        card.className = "glass-card result-card";
        card.innerHTML = `
            <h3>${file.subject}</h3>
            <p>ملف: ${file.slug}</p>
            <div class="card-actions">
                <a href="https://www.dzexams.com/viewer/sujet/${file.slug}" target="_blank" class="secondary-btn">عرض</a>
            </div>
        `;
        resultsContainer.appendChild(card);
    });

    globalActions.classList.remove("hidden");
}

processBtn.addEventListener("click", () => {
    const text = inputArea.value.trim();
    if (!text) return;

    resultsContainer.innerHTML = "";
    globalActions.classList.add("hidden");

    window.postMessage({
        type: "PARSE_INTENT",
        payload: text,
        source: "DZ_EXAMS_PAGE"
    }, "*");

    processBtn.disabled = true;
    processBtn.textContent = "جاري التحليل...";
});
