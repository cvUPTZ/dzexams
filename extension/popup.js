const inputArea = document.getElementById('popup-input');
const processBtn = document.getElementById('popup-process');
const statusText = document.getElementById('popup-status');
const resultsList = document.getElementById('popup-results');

processBtn.addEventListener("click", async () => {
    const text = inputArea.value.trim();
    if (!text) return;

    processBtn.disabled = true;
    processBtn.textContent = "جاري التحليل...";
    statusText.textContent = "يتم الآن التواصل مع الذكاء الاصطناعي...";
    resultsList.innerHTML = "";

    try {
        // 1. Parse Intent
        const query = await chrome.runtime.sendMessage({ type: "PARSE_INTENT", payload: text });

        if (query.error) throw query.error;

        statusText.textContent = "تم التحليل، جاري جلب الملفات...";

        // 2. Fetch Files
        const files = await chrome.runtime.sendMessage({ type: "FETCH_FILES", payload: query });

        if (files.length === 0) {
            statusText.textContent = "لم يتم العثور على ملفات لهذا الطلب.";
        } else {
            statusText.textContent = `تم العثور على ${files.length} ملفات:`;
            displayResults(files);
        }
    } catch (err) {
        statusText.textContent = "خطأ: " + err;
        console.error(err);
    } finally {
        processBtn.disabled = false;
        processBtn.textContent = "تحليل الطلب";
    }
});

function displayResults(files) {
    resultsList.innerHTML = "";
    files.forEach(file => {
        const item = document.createElement('div');
        item.className = "result-item";
        item.innerHTML = `
            <h4>${file.subject}</h4>
            <a href="https://www.dzexams.com/viewer/sujet/${file.slug}" target="_blank" class="view-btn">عرض</a>
        `;
        resultsList.appendChild(item);
    });
}
