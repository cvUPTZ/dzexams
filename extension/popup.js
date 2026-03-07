document.addEventListener('DOMContentLoaded', function () {
    const inputArea = document.getElementById('popup-input');
    const processBtn = document.getElementById('popup-process');
    const statusText = document.getElementById('popup-status');
    const resultsContainer = document.getElementById('popup-results');

    processBtn.addEventListener('click', () => {
        const text = inputArea.value.trim();
        if (!text) return;

        processBtn.disabled = true;
        statusText.textContent = "جاري التحليل واستخراج النوايا...";
        resultsContainer.innerHTML = "";

        // Send request to background script
        chrome.runtime.sendMessage({ type: "PARSE_INTENT", payload: text }, response => {
            if (chrome.runtime.lastError) {
                statusText.textContent = "خطأ في الاتصال بالخدمة.";
                processBtn.disabled = false;
                return;
            }
            if (response.error) {
                statusText.textContent = "خطأ: " + response.error;
                processBtn.disabled = false;
                return;
            }

            statusText.textContent = "جاري جلب الملفات...";

            // Now fetch the files using the parsed intent
            chrome.runtime.sendMessage({ type: "FETCH_FILES", payload: response }, fetchResponse => {
                processBtn.disabled = false;
                statusText.textContent = "";

                if (chrome.runtime.lastError || !fetchResponse) {
                    statusText.textContent = "حدث خطأ أثناء جلب الملفات.";
                    return;
                }

                if (fetchResponse.length === 0) {
                    statusText.textContent = "لم يتم العثور على ملفات.";
                    return;
                }

                displayResults(fetchResponse);
            });
        });
    });

    function displayResults(files) {
        resultsContainer.innerHTML = "";
        files.forEach(file => {
            const item = document.createElement('div');
            item.className = 'result-item';

            const title = document.createElement('h4');
            title.textContent = file.subject;

            const link = document.createElement('a');
            link.className = 'view-btn';
            link.href = `https://www.dzexams.com/viewer/sujet/${file.slug}`;
            link.target = '_blank';
            link.textContent = 'عرض';

            item.appendChild(title);
            item.appendChild(link);
            resultsContainer.appendChild(item);
        });
    }
});
