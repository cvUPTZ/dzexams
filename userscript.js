// ==UserScript==
// @name         DzExams Ultra v5.11
// @namespace    http://tampermonkey.net/
// @version      5.11
// @description  Split → Parse → Fetch → Resolve viewer → ZIP + Merged PDF | rename: subject_term_level_Np
// @author       Enhanced
// @match        https://www.dzexams.com/*
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @grant        GM_setClipboard
// @grant        GM_download
// @require      https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js
// @require      https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js
// @connect      generativelanguage.googleapis.com
// @connect      www.dzexams.com
// ==/UserScript==

(function () {
    'use strict';

    // ─────────────────────────────────────────────
    // CONFIG
    // ─────────────────────────────────────────────
    const GEMINI_API_KEY = "AIzaSyBKw4rohBXI4d76-nhWLsxTWXIAdn7aQQ0";
    const GEMINI_MODELS = [
        "gemini-3.1-flash-lite-preview",
        "gemini-2.0-flash",
        "gemini-2.0-flash-lite",
        "gemini-2.0-flash-exp",
        "gemini-2.0-flash-thinking-exp",
        "gemini-1.5-flash",
        "gemini-1.5-flash-latest",
        "gemini-1.5-flash-8b",
        "gemini-1.5-flash-8b-latest",
        "gemini-1.5-pro",
        "gemini-1.5-pro-latest",
        "gemini-1.0-pro",
        "gemini-1.0-pro-latest"
    ];

    const LEVEL_SUBJECTS = {
        "1ap": ["activites", "anglais", "arabe", "dessin", "ecriture", "francais", "mathematiques", "musique", "tamazight", "tarbia-islamia", "tarbia-madania", "technologie"],
        "2ap": ["activites", "anglais", "arabe", "dessin", "francais", "mathematiques", "musique", "tamazight", "tarbia-islamia", "tarbia-madania", "technologie"],
        "3ap": ["activites", "anglais", "arabe", "dessin", "francais", "histoire-geographie", "mathematiques", "musique", "tamazight", "tarbia-islamia", "tarbia-madania", "technologie"],
        "4ap": ["activites", "anglais", "arabe", "dessin", "francais", "histoire-geographie", "mathematiques", "musique", "tamazight", "tarbia-islamia", "tarbia-madania", "technologie"],
        "5ap": ["activites", "anglais", "arabe", "dessin", "francais", "histoire-geographie", "mathematiques", "musique", "tamazight", "tarbia-islamia", "tarbia-madania", "technologie"],
        "1am": ["anglais", "arabe", "dessin", "francais", "histoire-geographie", "informatique", "mathematiques", "musique", "physique", "sciences-naturelles", "tamazight", "tarbia-islamia", "tarbia-madania"],
        "2am": ["anglais", "arabe", "dessin", "francais", "histoire-geographie", "informatique", "mathematiques", "musique", "physique", "sciences-naturelles", "tamazight", "tarbia-islamia", "tarbia-madania"],
        "3am": ["anglais", "arabe", "dessin", "francais", "histoire-geographie", "informatique", "mathematiques", "musique", "physique", "sciences-naturelles", "tamazight", "tarbia-islamia", "tarbia-madania"],
        "4am": ["anglais", "arabe", "dessin", "francais", "histoire-geographie", "informatique", "mathematiques", "musique", "physique", "sciences-naturelles", "tamazight", "tarbia-islamia", "tarbia-madania"],
        "1as": ["anglais", "arabe", "dessin", "francais", "histoire-geographie", "informatique", "mathematiques", "physique", "sciences-naturelles", "tamazight", "tarbia-islamia", "technologie-st"],
        "2as": ["allemand", "anglais", "arabe", "comptabilite", "dessin", "droit", "economie-management", "espagnol", "francais", "genie-civil", "genie-electrique", "genie-mecanique", "genie-procedes", "histoire-geographie", "italien", "mathematiques", "philosophie", "physique", "sciences-naturelles", "tamazight", "tarbia-islamia"],
        "3as": ["allemand", "anglais", "arabe", "comptabilite", "droit", "economie-management", "espagnol", "francais", "genie-civil", "genie-electrique", "genie-mecanique", "genie-procedes", "histoire-geographie", "italien", "mathematiques", "philosophie", "physique", "sciences-naturelles", "tamazight", "tarbia-islamia"],
    };
    const FALLBACK_SUBJECTS = {
        ap: LEVEL_SUBJECTS["5ap"],
        am: LEVEL_SUBJECTS["4am"],
        as: LEVEL_SUBJECTS["3as"],
    };

    const SLUG_LABEL = {
        "mathematiques": "رياضيات", "arabe": "عربية", "francais": "فرنسية", "anglais": "انجليزية",
        "physique": "فيزياء", "sciences-naturelles": "علوم طبيعية", "histoire-geographie": "تاريخ وجغرافيا",
        "education-islamique": "إسلامية", "education-civique": "مدنية",
        "tarbia-islamia": "إسلامية", "tarbia-madania": "مدنية",
        "technologie": "تكنولوجيا", "technologie-st": "تكنولوجيا علمية", "activites": "أنشطة",
        "informatique": "إعلام آلي", "philosophie": "فلسفة", "tamazight": "تيفيناغ",
        "allemand": "ألمانية", "espagnol": "إسبانية", "italien": "إيطالية", "dessin": "رسم",
        "musique": "موسيقى", "comptabilite": "محاسبة", "droit": "قانون",
        "economie-management": "اقتصاد وتسيير", "genie-civil": "هندسة مدنية",
        "genie-electrique": "هندسة كهربائية", "genie-mecanique": "هندسة ميكانيكية",
        "genie-procedes": "هندسة العمليات", "ecriture": "خط",
    };
    const getSlugLabel = s => SLUG_LABEL[s] || s.replace(/-/g, ' ');

    const AI_TO_SITE_SLUG = {
        "education-islamique": "tarbia-islamia",
        "education-civique": "tarbia-madania",
    };
    const STAGE_LABEL = { ap: "ابتدائي", am: "متوسط", as: "ثانوي" };
    const LEVEL_LABEL = l => l.replace(/([1-5])(ap|am|as)/, (_, d, s) => `${d} ${STAGE_LABEL[s] || s}`);
    const TERM_LABEL = t => ({ t1: "ف١", t2: "ف٢", t3: "ف٣" }[t] || t);
    const termToSlug = (term, docType, level) => {
        const num = (term || 't2').replace('t', '');
        const stage = (level || '').replace(/\d/, '');
        return stage === 'ap' ? 't' + num : (docType || 'e') + num;
    };

    // ─────────────────────────────────────────────
    // DOWNLOAD HELPER
    // GM_download with blob: URLs is unreliable across browsers/TM versions.
    // Use an anchor-click trigger instead — works everywhere.
    // ─────────────────────────────────────────────
    function triggerDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 10000);
    }

    // ─────────────────────────────────────────────
    // FILENAME BUILDER
    // Pattern: {subject}_{term}_{level}_{N}p[_{index}].ext
    // e.g.  رياضيات_ف٢_4 متوسط_6p.pdf
    // ─────────────────────────────────────────────
    const FileNamer = {
        _safe: str => str.replace(/[\\\/:*?"<>|]/g, '-').trim().slice(0, 60),

        countPages: async function (buf) {
            try {
                const { PDFDocument } = PDFLib;
                const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
                return pdf.getPageCount();
            } catch { return 0; }
        },

        build: function (subject, term, level, pages, index, ext) {
            const subLabel = FileNamer._safe(getSlugLabel(subject));
            const termLabel = FileNamer._safe(TERM_LABEL(term));
            const levelLabel = FileNamer._safe(LEVEL_LABEL(level));
            const pagesPart = pages > 0 ? `_${pages}p` : '';
            const indexPart = index > 1 ? `_${index}` : '';
            return `${subLabel}_${termLabel}_${levelLabel}${pagesPart}${indexPart}.${ext}`;
        }
    };

    // ─────────────────────────────────────────────
    // STAGE 1 — CHUNK SPLITTER
    // ─────────────────────────────────────────────
    const LEVEL_RE = /ابتدائ|متوسط|متوط|ثانوي|ibtidai|moyen|lycee|bac|\b[1-5]\s*(ap|am|as)\b/i;

    function splitChunks(raw) {
        const lines = raw.split('\n').map(l => l.trim()).filter(Boolean);
        const chunks = [];
        let current = [];
        for (const line of lines) {
            if (LEVEL_RE.test(line)) {
                if (current.length) chunks.push(current.join('\n'));
                current = [line];
            } else { current.push(line); }
        }
        if (current.length) chunks.push(current.join('\n'));
        return chunks.filter(c => c.trim().length > 0);
    }

    // ─────────────────────────────────────────────
    // STAGE 2 — AI PARSER
    // ─────────────────────────────────────────────
    const AIParser = {
        SYSTEM_PROMPT: `
You are an intent parser for dzexams.com, an Algerian school exam website.
Return EXACTLY ONE JSON object — not an array, not multiple objects.
OUTPUT: {"level":"4am","subjects":["physique","mathematiques"],"term":"t2","count":3,"noSolution":false}

━━━ LEVEL ━━━
ابتدائي/ابتدائ → ap | متوسط/متوط → am | ثانوي/lycee/bac → as
أولى/1→1 | ثاني/2→2 | ثالث/3→3 | رابع/4→4 | خامس/5→5

━━━ SUBJECTS ━━━
رياضيات → mathematiques | عربية → arabe | فرنسية → francais
انجليزية → anglais | فيزياء → physique | علوم طبيعية/علمية → sciences-naturelles
اسلامية/إسلامية → education-islamique | مدنية → education-civique
تاريخ وجغرافيا → histoire-geographie | جميع المواد/كل المواد → ["ALL"]

━━━ TERM ━━━ فصل اول→t1 | فصل ثاني→t2 | فصل ثالث→t3 | default:t2
━━━ COUNT ━━━ number if mentioned | default:3
━━━ noSolution ━━━ بدون حل→true | default:false
RULES: ONLY the JSON object. No arrays. No markdown. No trailing commas.
`,

        parseChunk: async function (chunkText) {
            let raw = await AIParser._callWithRetry(chunkText, null);
            let obj;
            try { obj = AIParser._parseOne(raw); }
            catch {
                let r2 = await AIParser._callWithRetry(chunkText, raw);
                obj = AIParser._parseOne(r2);
            }
            if (obj.subjects?.includes("ALL")) {
                obj.subjects = await Fetcher.fetchSlugs(obj.level);
            } else {
                obj.subjects = obj.subjects.map(s => AI_TO_SITE_SLUG[s] || s);
            }
            return obj;
        },

        _callWithRetry: async function (text, prev, modelIdx = 0, attempt = 1) {
            const BACKOFF = [8000, 16000, 32000, 60000];
            if (modelIdx >= GEMINI_MODELS.length) throw "⚠ جميع نماذج Gemini استنفدت حصتها.";
            const model = GEMINI_MODELS[modelIdx];
            document.querySelectorAll('.dz-card[data-state="parsing"] .dz-spinner-row span:last-child')
                .forEach(el => { el.textContent = `${model}…`; });
            try { return await AIParser._callAPI(text, prev, model); }
            catch (err) {
                const s = String(err);
                const isQuota = s.includes("RESOURCE_EXHAUSTED") || s.includes("429") || s.includes("Quota exceeded");
                if (!isQuota) throw err;
                const isZero = s.includes("quota_limit_value") || s.includes('"0"');
                if (isZero || attempt > BACKOFF.length) {
                    const errEl = document.querySelector('.dz-card[data-state="parsing"] .dz-spinner-row span:last-child');
                    if (errEl) errEl.textContent = `quota on ${model} → trying ${GEMINI_MODELS[modelIdx + 1] || 'none'}…`;
                    await new Promise(r => setTimeout(r, 3000));
                    return AIParser._callWithRetry(text, prev, modelIdx + 1, 1);
                }
                await new Promise(r => setTimeout(r, BACKOFF[attempt - 1]));
                return AIParser._callWithRetry(text, prev, modelIdx, attempt + 1);
            }
        },

        _callAPI: function (text, prev, model) {
            const contents = [{ role: "user", parts: [{ text }] }];
            if (prev) {
                contents.push({ role: "model", parts: [{ text: prev }] });
                contents.push({ role: "user", parts: [{ text: "Invalid. Return ONLY a single JSON object." }] });
            }
            const payload = {
                system_instruction: { parts: [{ text: AIParser.SYSTEM_PROMPT }] },
                contents,
                generationConfig: { temperature: 0.05, maxOutputTokens: 400 }
            };
            const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
            return new Promise((resolve, reject) => {
                GM_xmlhttpRequest({
                    method: "POST", url,
                    headers: { "Content-Type": "application/json" },
                    data: JSON.stringify(payload),
                    onload: res => {
                        try {
                            const body = JSON.parse(res.responseText);
                            if (body.error) { reject(`Gemini: ${body.error.message || ""}`); return; }
                            const c = body.candidates?.[0];
                            if (!c) { reject("No candidates"); return; }
                            if (c.finishReason === "SAFETY") { reject("SAFETY block"); return; }
                            const t = c.content?.parts?.[0]?.text;
                            if (!t) { reject("Empty text"); return; }
                            resolve(t.trim());
                        } catch (e) { reject("Parse failed: " + e.message); }
                    },
                    onerror: err => reject("Network error: " + (err.status || "?"))
                });
            });
        },

        _repair: str => str
            .replace(/,(\s*[\]}])/g, '$1')
            .replace(/[\u200B-\u200D\uFEFF\u00AD]/g, '')
            .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
            .replace(/[\u2018\u2019\u201A\u201B]/g, "'"),

        _parseOne: function (raw) {
            let clean = raw.replace(/```json|```/gi, '').trim();
            if (clean.startsWith('[')) {
                const s = clean.indexOf('{'), e = clean.lastIndexOf('}');
                if (s === -1 || e === -1) throw new Error("No object in array");
                clean = clean.slice(s, e + 1);
            }
            const os = clean.indexOf('{'), oe = clean.lastIndexOf('}');
            if (os === -1 || oe === -1) throw new Error("No JSON object found");
            const objStr = clean.slice(os, oe + 1);
            let obj;
            try { obj = JSON.parse(objStr); }
            catch { obj = JSON.parse(AIParser._repair(objStr)); }
            if (!obj?.level) throw new Error("Missing level");
            obj.term = obj.term || 't2';
            obj.count = Number(obj.count) || 3;
            obj.noSolution = Boolean(obj.noSolution);
            if (!obj.subjects?.length) throw new Error("Empty subjects");
            return obj;
        }
    };

    // ─────────────────────────────────────────────
    // STAGE 3 — FETCH ENGINE
    // ─────────────────────────────────────────────
    const Fetcher = {
        _slugCache: {},
        _NON_SUBJECT: new Set(['t1', 't2', 't3', 'ar', 'fr', 'sujets', 'documents',
            'annales', 'advices', 'chaines', 'search', 'news', 'contact', 'about',
            'privacy', 'terms', 'login', 'register', 'profile', 'settings']),

        fetchSlugs: function (level) {
            if (Fetcher._slugCache[level]) return Promise.resolve(Fetcher._slugCache[level]);
            if (LEVEL_SUBJECTS[level]) return Promise.resolve(LEVEL_SUBJECTS[level]);
            const url = `https://www.dzexams.com/ar/${level}/`;
            return new Promise(resolve => {
                GM_xmlhttpRequest({
                    method: "GET", url,
                    onload: res => {
                        try {
                            const doc = new DOMParser().parseFromString(res.responseText, "text/html");
                            const slugs = [], seen = new Set();
                            const re = new RegExp(`/ar/${level}/([a-z][a-z0-9-]+)`, 'g');
                            doc.querySelectorAll('a[href]').forEach(a => {
                                const href = a.getAttribute('href') || '';
                                let m; re.lastIndex = 0;
                                while ((m = re.exec(href)) !== null) {
                                    const s = m[1];
                                    if (!seen.has(s) && !Fetcher._NON_SUBJECT.has(s)) { seen.add(s); slugs.push(s); }
                                }
                            });
                            if (slugs.length) { Fetcher._slugCache[level] = slugs; resolve(slugs); }
                            else { const st = level.replace(/\d/, ''); resolve(FALLBACK_SUBJECTS[st] || FALLBACK_SUBJECTS.am); }
                        } catch { const st = level.replace(/\d/, ''); resolve(FALLBACK_SUBJECTS[st] || FALLBACK_SUBJECTS.am); }
                    },
                    onerror: () => { const st = level.replace(/\d/, ''); resolve(FALLBACK_SUBJECTS[st] || FALLBACK_SUBJECTS.am); }
                });
            });
        },

        decode: id => {
            try {
                const raw = atob(id); let p = '';
                for (let i = 0; i < raw.length; i++) p += String.fromCharCode(raw.charCodeAt(i) - 8);
                return p;
            } catch { return null; }
        },

        // ── Viewer resolver ───────────────────────────────────────────────
        _viewerCache: {},

        resolveFileUrl: function (slug) {
            if (Fetcher._viewerCache[slug]) return Promise.resolve(Fetcher._viewerCache[slug]);
            const viewerUrl = `https://www.dzexams.com/viewer/sujet/${slug}`;
            return new Promise(resolve => {
                GM_xmlhttpRequest({
                    method: "GET", url: viewerUrl,
                    onload: res => {
                        const result = Fetcher._extractFileUrl(res.responseText, viewerUrl);
                        console.log(`[DzExams] viewer resolve: ${slug} → ${result}`);
                        // Only cache if we got a real file URL, not the viewer fallback
                        if (result && result !== viewerUrl) {
                            Fetcher._viewerCache[slug] = result;
                        }
                        resolve(result);
                    },
                    onerror: () => resolve(null)
                });
            });
        },

        _extractFileUrl: function (html, viewerUrl) {
            const doc = new DOMParser().parseFromString(html, "text/html");
            const fixUrl = u => {
                if (!u) return null;
                u = u.trim();
                if (u.startsWith('//')) return 'https:' + u;
                if (u.startsWith('/')) return 'https://www.dzexams.com' + u;
                return u;
            };

            // 1. <iframe src>  (most common — direct PDF or Google Docs embed)
            const iframe = doc.querySelector('iframe[src]');
            if (iframe) {
                const src = iframe.getAttribute('src') || '';
                // Unwrap Google Docs viewer: ?url=<encoded>
                const gdMatch = src.match(/[?&]url=([^&]+)/i);
                if (gdMatch) return decodeURIComponent(gdMatch[1]);
                if (src && !src.startsWith('about:')) return fixUrl(src);
            }

            // 2. <embed src>
            const embed = doc.querySelector('embed[src]');
            if (embed) return fixUrl(embed.getAttribute('src'));

            // 3. <object data>
            const obj = doc.querySelector('object[data]');
            if (obj) return fixUrl(obj.getAttribute('data'));

            // 4. Any <a href> pointing to a recognisable document
            const docExts = /\.(pdf|doc|docx|ppt|pptx|zip)(\?|$)/i;
            for (const a of doc.querySelectorAll('a[href]')) {
                const href = a.getAttribute('href') || '';
                if (docExts.test(href)) return fixUrl(href);
            }

            // 5. Raw HTML scan — look for file URL in any attribute/script
            const urlMatch = html.match(/["'`](https?:\/\/[^"'`\s]+\.(pdf|doc|docx|ppt|pptx))["'`]/i);
            if (urlMatch) return urlMatch[1];

            // 6. Nothing found — return null so the caller can skip this file
            console.warn('[DzExams] _extractFileUrl: no file URL found in viewer', viewerUrl);
            return null;
        },

        // ── Subject listing page fetch ────────────────────────────────────
        fetchSubject: function (level, subject, term, docType, count, solutionFilter) {
            const termSlug = termToSlug(term, docType, level);
            const url = `https://www.dzexams.com/ar/${level}/${subject}/${termSlug}`;
            console.log(`[DzExams] FETCH → ${url}`);
            return new Promise(resolve => {
                GM_xmlhttpRequest({
                    method: "GET", url,
                    onload: res => {
                        const doc = new DOMParser().parseFromString(res.responseText, "text/html");
                        const items = doc.querySelectorAll('a[data-id]');
                        console.log(`[DzExams] ${subject}: ${items.length} items`);
                        const results = [];
                        items.forEach(item => {
                            if (results.length >= count) return;
                            const wrap = item.closest('.item');
                            const hasSol = wrap?.dataset?.solution === "1";
                            if (solutionFilter === 'with' && !hasSol) return;
                            if (solutionFilter === 'without' && hasSol) return;
                            const slug = Fetcher.decode(item.getAttribute('data-id'));
                            if (!slug) return;
                            results.push({
                                title: item.textContent?.trim() || "موضوع",
                                url: `https://www.dzexams.com/viewer/sujet/${slug}`,
                                slug,
                                hasSolution: hasSol
                            });
                        });
                        resolve({ subject, results, error: false });
                    },
                    onerror: () => resolve({ subject, results: [], error: true })
                });
            });
        },

        CHUNK_SIZE: 4, CHUNK_DELAY: 600,
        _sleep: ms => new Promise(r => setTimeout(r, ms)),

        fetchQuery: async function (query, onProgress) {
            const subs = [...query.subjects], chunks = [];
            for (let i = 0; i < subs.length; i += Fetcher.CHUNK_SIZE) chunks.push(subs.slice(i, i + Fetcher.CHUNK_SIZE));
            const results = [];
            for (let ci = 0; ci < chunks.length; ci++) {
                const batch = await Promise.all(chunks[ci].map(sub =>
                    Fetcher.fetchSubject(query.level, sub, query.term, query.docType, query.count, query.solutionFilter || 'all')
                ));
                results.push(...batch);
                if (onProgress) onProgress(results.length, subs.length, results);
                if (ci < chunks.length - 1) await Fetcher._sleep(Fetcher.CHUNK_DELAY);
            }
            return results;
        }
    };

    // ─────────────────────────────────────────────
    // BINARY FETCH  (shared by Downloader + Merger)
    // Returns { buf: ArrayBuffer|null, isHtml: bool }
    // Detects HTML responses (viewer fallback) and rejects them.
    // ─────────────────────────────────────────────
    function fetchBinary(url) {
        return new Promise(resolve => {
            GM_xmlhttpRequest({
                method: "GET", url,
                responseType: "arraybuffer",
                onload: res => {
                    const buf = res.response || null;
                    if (!buf) { resolve({ buf: null, isHtml: false }); return; }

                    // Peek at first 5 bytes to detect HTML / text responses
                    // (happens when viewer URL is used as fallback instead of real file)
                    const peek = new Uint8Array(buf.slice(0, 5));
                    const sig = String.fromCharCode(...peek).toLowerCase();
                    const isHtml = sig.startsWith('<!doc') || sig.startsWith('<html') || sig.startsWith('<?xml');

                    if (isHtml) {
                        console.warn('[DzExams] fetchBinary: got HTML instead of file for', url);
                        resolve({ buf: null, isHtml: true });
                    } else {
                        resolve({ buf, isHtml: false });
                    }
                },
                onerror: () => resolve({ buf: null, isHtml: false })
            });
        });
    }

    // ─────────────────────────────────────────────
    // STAGE 4 — BULK DOWNLOADER (ZIP)
    // ─────────────────────────────────────────────
    const Downloader = {

        _flattenResults: function (query, subjectResults) {
            const items = [];
            const folder = FileNamer._safe(LEVEL_LABEL(query.level));
            subjectResults.forEach(({ subject, results }) => {
                (results || []).forEach(({ slug }) => {
                    if (slug) items.push({ slug, subject, term: query.term, level: query.level, folder });
                });
            });
            return items;
        },

        _buildZip: async function (items, zipName, onProgress) {
            const zip = new JSZip();
            let done = 0;
            let addedCount = 0;
            const subjectCounter = {};   // key: "folder|subject" → count

            for (const { slug, subject, term, level, folder } of items) {
                // ── Step 1: resolve real file URL ──
                onProgress(done, items.length, `🔍 ${getSlugLabel(subject)}…`);
                const fileUrl = await Fetcher.resolveFileUrl(slug);

                if (!fileUrl) {
                    console.warn('[DzExams] ZIP: no URL for slug', slug);
                    done++; onProgress(done, items.length, `✗ (no URL) ${getSlugLabel(subject)}`);
                    continue;
                }

                // ── Step 2: fetch binary ──
                onProgress(done, items.length, `⬇ ${fileUrl.split('/').pop()}`);
                const ext = (fileUrl.match(/\.([a-z0-9]{2,5})(?:\?|$)/i) || [])[1] || 'pdf';
                const { buf, isHtml } = await fetchBinary(fileUrl);

                if (!buf) {
                    const reason = isHtml ? 'HTML response' : 'fetch failed';
                    console.warn(`[DzExams] ZIP skip (${reason}):`, fileUrl);
                    done++; onProgress(done, items.length, `✗ (${reason}) ${getSlugLabel(subject)}`);
                    continue;
                }

                // ── Step 3: count pages for PDFs ──
                let pages = 0;
                if (ext.toLowerCase() === 'pdf') pages = await FileNamer.countPages(buf);

                // ── Step 4: build filename ──
                const key = `${folder}|${subject}`;
                subjectCounter[key] = (subjectCounter[key] || 0) + 1;
                const filename = FileNamer.build(subject, term, level, pages, subjectCounter[key], ext);

                zip.folder(folder).file(filename, buf);
                addedCount++;

                done++; onProgress(done, items.length, `✓ ${filename}`);
            }

            // ── Guard: abort if nothing was collected ──
            if (addedCount === 0) {
                throw new Error('لم يتم جلب أي ملف — تحقق من الاتصال أو الروابط في الكونسول');
            }

            onProgress(items.length, items.length, `⟳ ضغط ${addedCount} ملف…`);

            const blob = await zip.generateAsync({
                type: 'blob',
                compression: 'DEFLATE',
                compressionOptions: { level: 6 }
            });

            onProgress(items.length, items.length, `⬇ فتح حوار التحميل…`);
            triggerDownload(blob, zipName);
        },

        downloadCard: async function (query, subjectResults, onProgress) {
            const items = Downloader._flattenResults(query, subjectResults);
            if (!items.length) throw new Error('لا توجد ملفات للتحميل');
            const zipName = FileNamer._safe(LEVEL_LABEL(query.level))
                + '_' + FileNamer._safe(TERM_LABEL(query.term))
                + '_' + (query.docType || 'e') + '.zip';
            await Downloader._buildZip(items, zipName, onProgress);
        },

        downloadAll: async function (onProgress) {
            const allItems = [];
            document.querySelectorAll('.dz-card[data-state="done"]').forEach(card => {
                const s = card._dzResults;
                if (s) allItems.push(...Downloader._flattenResults(s.query, s.subjectResults));
            });
            if (!allItems.length) throw new Error('لا توجد بطاقات مكتملة');
            await Downloader._buildZip(allItems, 'DzExams_All.zip', onProgress);
        }
    };

    // ─────────────────────────────────────────────
    // STAGE 5 — PDF MERGER (pdf-lib)
    // ─────────────────────────────────────────────
    const Merger = {

        mergeFromResults: async function (query, subjectResults, filename, onProgress) {
            const { PDFDocument } = PDFLib;
            const merged = await PDFDocument.create();
            let done = 0;
            let addedPages = 0;
            const subjectCounter = {};

            // Build flat list, resolving file URLs
            const items = [];
            for (const { subject, results } of subjectResults) {
                for (const { slug } of (results || [])) {
                    if (!slug) continue;
                    const fileUrl = await Fetcher.resolveFileUrl(slug);
                    if (!fileUrl) continue;
                    // Skip non-PDF files
                    const ext = (fileUrl.match(/\.([a-z0-9]{2,5})(?:\?|$)/i) || [])[1] || '';
                    if (ext && ext.toLowerCase() !== 'pdf') {
                        console.log('[DzExams] Merger skip non-PDF:', fileUrl); continue;
                    }
                    subjectCounter[subject] = (subjectCounter[subject] || 0) + 1;
                    items.push({
                        fileUrl, subject,
                        term: query.term || 't2',
                        level: query.level || '',
                        idx: subjectCounter[subject]
                    });
                }
            }

            if (!items.length) throw new Error('لا توجد ملفات PDF للدمج');

            for (const { fileUrl, subject, term, level, idx } of items) {
                const preliminary = FileNamer.build(subject, term, level, 0, idx, 'pdf');
                if (onProgress) onProgress(done, items.length, `⬇ ${preliminary}`);

                const { buf, isHtml } = await fetchBinary(fileUrl);

                if (!buf || isHtml) {
                    console.warn('[DzExams] Merger skip:', fileUrl);
                    done++; if (onProgress) onProgress(done, items.length, `✗ ${preliminary}`);
                    continue;
                }

                try {
                    const pdf = await PDFDocument.load(buf, { ignoreEncryption: true });
                    const pages = pdf.getPageCount();
                    const copied = await merged.copyPages(pdf, pdf.getPageIndices());
                    copied.forEach(p => merged.addPage(p));
                    addedPages += pages;
                    done++;
                    if (onProgress) onProgress(done, items.length,
                        `✓ ${FileNamer.build(subject, term, level, pages, idx, 'pdf')} (${pages}p)`);
                } catch (e) {
                    console.warn('[DzExams] PDF load error:', fileUrl, e);
                    done++; if (onProgress) onProgress(done, items.length, `✗ ${preliminary}`);
                }
            }

            if (addedPages === 0) throw new Error('لم يتم دمج أي صفحة PDF');

            if (onProgress) onProgress(items.length, items.length, `⟳ حفظ ${addedPages} صفحة…`);
            const pdfBytes = await merged.save();
            const blob = new Blob([pdfBytes], { type: 'application/pdf' });
            triggerDownload(blob, filename);
        },

        mergeAll: async function (onProgress) {
            const allSubjects = [];
            document.querySelectorAll('.dz-card[data-state="done"]').forEach(card => {
                const s = card._dzResults;
                if (s) allSubjects.push(...(s.subjectResults || []));
            });
            if (!allSubjects.length) throw new Error('لا توجد بطاقات مكتملة');
            await Merger.mergeFromResults({}, allSubjects, 'DzExams_Merged.pdf', onProgress);
        }
    };

    // ─────────────────────────────────────────────
    // UI STYLES
    // ─────────────────────────────────────────────
    GM_addStyle(`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Cairo:wght@400;700&display=swap');
        * { box-sizing:border-box; }

        #dz-panel {
            position:fixed; top:16px; left:16px;
            width:390px; max-height:92vh;
            background:#0d0d0d; color:#e0e0e0;
            border:1px solid #2a2a2a; border-radius:12px;
            overflow:hidden; z-index:2147483647;
            box-shadow:0 24px 64px rgba(0,0,0,.9);
            font-family:'Cairo',sans-serif;
            display:flex; flex-direction:column;
        }
        #dz-header {
            background:#0f0f0f; padding:10px 14px;
            border-bottom:1px solid #1a1a1a;
            display:flex; align-items:center; justify-content:space-between;
            cursor:move; user-select:none; flex-shrink:0;
        }
        #dz-header .title {
            font-family:'IBM Plex Mono',monospace; font-size:10px;
            font-weight:600; color:#e94560; letter-spacing:2.5px; text-transform:uppercase;
        }
        #dz-header .ver { font-size:9px; color:#2a2a2a; font-family:monospace; }

        #dz-top { padding:12px 12px 0; flex-shrink:0; }
        #dz-input {
            width:100%; padding:9px 11px;
            background:#0f0f0f; border:1px solid #222; border-radius:8px;
            color:#ccc; font-family:'Cairo',sans-serif;
            font-size:12px; direction:rtl; resize:vertical;
            min-height:78px; line-height:1.75; transition:border-color .2s;
        }
        #dz-input:focus { outline:none; border-color:#e94560; }
        #dz-input::placeholder { color:#282828; }

        #dz-split {
            width:100%; margin-top:8px; padding:9px;
            background:#e94560; color:#fff; border:none;
            border-radius:8px; font-family:'Cairo',sans-serif;
            font-size:13px; font-weight:700; cursor:pointer;
            transition:background .2s,transform .1s;
        }
        #dz-split:hover  { background:#c73350; }
        #dz-split:active { transform:scale(.98); }
        #dz-split:disabled { background:#161616; color:#333; cursor:not-allowed; }

        .dz-global-row { display:flex; gap:5px; margin-top:5px; }
        #dz-dl-all, #dz-merge-all {
            flex:1; padding:8px; border-radius:8px;
            font-family:'Cairo',sans-serif; font-size:11px; font-weight:700;
            cursor:pointer; transition:background .2s, color .2s;
        }
        #dz-dl-all    { background:#0a1a0a; color:#20a070; border:1px solid #20a07066; }
        #dz-dl-all:hover:not(:disabled) { background:#20a070; color:#fff; }
        #dz-dl-all:disabled { background:#0a0a0a; color:#1e1e1e; border-color:#141414; cursor:not-allowed; }
        #dz-merge-all { background:#0a0f1a; color:#6090e0; border:1px solid #6090e066; }
        #dz-merge-all:hover:not(:disabled) { background:#6090e0; color:#fff; }
        #dz-merge-all:disabled { background:#0a0a0a; color:#1e1e1e; border-color:#141414; cursor:not-allowed; }

        #dz-status {
            margin-top:6px; margin-bottom:4px;
            font-size:9px; min-height:12px; color:#2e2e2e;
            font-family:'IBM Plex Mono',monospace; padding:0 1px;
        }
        #dz-status.loading { color:#e9a020; }
        #dz-status.done    { color:#20e996; }
        #dz-status.error   { color:#e94560; }

        #dz-scroll { padding:0 12px 12px; overflow-y:auto; flex:1; }

        .dz-card {
            background:#0f0f0f; border:1px solid #1e1e1e;
            border-radius:10px; margin-top:10px; overflow:hidden;
            transition:border-color .25s, box-shadow .25s;
        }
        .dz-card[data-state="raw"]      { border-color:#1e1e1e; }
        .dz-card[data-state="parsing"]  { border-color:#333; box-shadow:0 0 10px rgba(233,160,32,.1); }
        .dz-card[data-state="ready"]    { border-color:#2a2a2a; }
        .dz-card[data-state="fetching"] { border-color:#e9a020; box-shadow:0 0 14px rgba(233,160,32,.15); }
        .dz-card[data-state="done"]     { border-color:#20e996; box-shadow:0 0 12px rgba(32,233,150,.08); }
        .dz-card[data-state="error"]    { border-color:#e94560; }

        .dz-card-head {
            display:flex; align-items:center; gap:7px;
            padding:8px 11px; direction:rtl; flex-wrap:wrap;
            background:#111; border-bottom:1px solid #181818;
        }
        .dz-card-num {
            font-family:'IBM Plex Mono',monospace; font-size:8px;
            background:#e94560; color:#fff; padding:2px 6px;
            border-radius:3px; white-space:nowrap; flex-shrink:0;
        }
        .dz-raw-text {
            font-size:10px; color:#383838; direction:rtl;
            font-family:'IBM Plex Mono',monospace;
            flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap;
        }
        .dz-card-meta  { font-size:11px; color:#666; direction:rtl; flex:1; display:none; }
        .dz-card-nosol {
            font-size:8px; color:#e96060; background:#1e0e0e;
            padding:2px 5px; border-radius:3px; white-space:nowrap; display:none;
        }

        .dz-raw-body { padding:8px 11px 10px; }
        .dz-chunk-edit {
            width:100%; padding:7px 9px;
            background:#0a0a0a; border:1px solid #1e1e1e; border-radius:6px;
            color:#888; font-family:'IBM Plex Mono',monospace;
            font-size:10px; direction:rtl; resize:vertical;
            min-height:42px; line-height:1.6; transition:border-color .2s;
        }
        .dz-chunk-edit:focus { outline:none; border-color:#e94560; color:#bbb; }
        .dz-parse-btn {
            width:100%; margin-top:7px; padding:7px;
            background:#111; color:#e94560; border:1px solid #e94560; border-radius:7px;
            font-family:'Cairo',sans-serif; font-size:12px; font-weight:700;
            cursor:pointer; transition:background .15s,color .15s;
        }
        .dz-parse-btn:hover    { background:#e94560; color:#fff; }
        .dz-parse-btn:disabled { background:#0f0f0f; border-color:#1e1e1e; color:#2e2e2e; cursor:not-allowed; }

        .dz-spinner-row {
            padding:9px 11px; display:none;
            font-size:9px; color:#444; font-family:'IBM Plex Mono',monospace;
            direction:ltr; align-items:center; gap:6px;
        }
        @keyframes dz-spin { to{transform:rotate(360deg);} }
        .dz-spinner-dot {
            width:6px; height:6px; border-radius:50%;
            border:1px solid #e94560; border-top-color:transparent;
            animation:dz-spin .8s linear infinite; flex-shrink:0;
        }

        .dz-card-subjects {
            padding:6px 11px 4px; direction:rtl; display:none; flex-wrap:wrap; gap:4px;
        }
        .dz-subpill {
            font-size:8px; padding:2px 7px; border-radius:20px;
            background:#131313; border:1px solid #222; color:#444;
            font-family:'IBM Plex Mono',monospace; white-space:nowrap;
            transition:border-color .15s,color .15s;
        }
        .dz-subpill.loaded { border-color:#20e99644; color:#20e996; }

        .dz-type-toggle, .dz-sol-toggle { display:flex; gap:3px; flex-shrink:0; }
        .dz-type-btn, .dz-sol-btn {
            padding:5px 10px; font-size:10px; font-weight:700;
            font-family:'Cairo',sans-serif; cursor:pointer;
            border-radius:6px; border:1px solid #2a2a2a;
            background:#111; color:#444; transition:all .15s;
        }
        .dz-type-btn.active { background:#e94560; color:#fff; border-color:#e94560; }
        .dz-type-btn:hover:not(.active) { border-color:#e94560; color:#e94560; }
        .dz-sol-btn.active  { background:#20a070; color:#fff; border-color:#20a070; }
        .dz-sol-btn:hover:not(.active) { border-color:#20a070; color:#20a070; }

        .dz-card-actions {
            padding:6px 11px 8px; display:none; flex-wrap:wrap; gap:5px; align-items:center;
        }
        .dz-fetch-btn {
            flex:1; padding:7px 0; background:#111; color:#e94560;
            border:1px solid #e94560; border-radius:7px;
            font-family:'Cairo',sans-serif; font-size:12px; font-weight:700;
            cursor:pointer; transition:background .15s,color .15s;
        }
        .dz-fetch-btn:hover    { background:#e94560; color:#fff; }
        .dz-fetch-btn:disabled { background:#0f0f0f; border-color:#1e1e1e; color:#2e2e2e; cursor:not-allowed; }

        .dz-reparse-link {
            font-size:8px; color:#2a2a2a; cursor:pointer;
            font-family:'IBM Plex Mono',monospace; text-decoration:underline;
            white-space:nowrap; display:none; flex-shrink:0;
        }
        .dz-reparse-link:hover { color:#e94560; }

        .dz-card-prog-wrap { height:2px; background:#141414; margin:0; overflow:hidden; display:none; }
        .dz-card-prog {
            height:100%; background:linear-gradient(90deg,#e94560,#ff8060);
            width:0%; transition:width .3s ease;
        }

        .dz-card-results { padding:0 11px 8px; }
        .dz-subject-block { margin-top:8px; }
        .dz-subject-label {
            font-size:8px; font-weight:700; letter-spacing:1px; text-transform:uppercase;
            color:#e94560; font-family:'IBM Plex Mono',monospace; margin-bottom:3px;
            display:flex; align-items:center; gap:5px;
        }
        .dz-subject-label::after { content:''; flex:1; height:1px; background:#181818; }
        .dz-doc-link {
            display:flex; padding:6px 9px;
            background:#0a0a0a; border:1px solid #181818; border-radius:6px; margin-bottom:3px;
            font-size:11px; color:#666; text-decoration:none;
            direction:rtl; align-items:center; gap:6px;
            transition:border-color .15s,color .15s;
        }
        .dz-doc-link:hover { border-color:#e94560; color:#ddd; }
        .dz-doc-link .t { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .dz-badge { font-size:7px; padding:2px 5px; border-radius:3px; white-space:nowrap; }
        .dz-badge.sol    { background:#0b1f0b; color:#20c996; }
        .dz-badge.no-sol { background:#1f0b0b; color:#e06060; }
        .dz-empty { font-size:10px; color:#2a2a2a; padding:4px 8px; background:#0a0a0a; border-radius:5px; direction:rtl; }

        .dz-card-error {
            padding:7px 11px; font-size:9px; color:#e94560;
            font-family:'IBM Plex Mono',monospace; direction:ltr; display:none;
        }

        .dz-copy-card {
            margin:2px 11px 9px; padding:5px; background:transparent; color:#2e2e2e;
            border:1px solid #181818; border-radius:6px; font-family:'Cairo',sans-serif;
            font-size:9px; cursor:pointer; transition:all .2s; display:none;
            width:calc(100% - 22px); text-align:center;
        }
        .dz-copy-card:hover { border-color:#e94560; color:#e94560; }

        .dz-dl-row { display:none; gap:5px; margin:0 11px 6px; }
        .dz-dl-card, .dz-merge-card {
            flex:1; padding:6px; border-radius:6px;
            font-family:'Cairo',sans-serif; font-size:10px; font-weight:700;
            cursor:pointer; transition:all .2s; text-align:center;
        }
        .dz-dl-card    { background:#0a1a0a; color:#20a070; border:1px solid #20a07055; }
        .dz-dl-card:hover    { background:#20a070; color:#fff; border-color:#20a070; }
        .dz-dl-card:disabled { background:#0a0a0a; color:#2a2a2a; border-color:#1a1a1a; cursor:not-allowed; }
        .dz-merge-card { background:#0a0f1a; color:#6090e0; border:1px solid #6090e055; }
        .dz-merge-card:hover    { background:#6090e0; color:#fff; border-color:#6090e0; }
        .dz-merge-card:disabled { background:#0a0a0a; color:#2a2a2a; border-color:#1a1a1a; cursor:not-allowed; }

        .dz-dl-status {
            margin:0 11px 8px; padding:5px 8px;
            font-size:9px; font-family:'IBM Plex Mono',monospace;
            color:#555; background:#0a0a0a; border-radius:5px;
            direction:ltr; display:none; word-break:break-all;
        }
    `);

    // ─────────────────────────────────────────────
    // Panel DOM
    // ─────────────────────────────────────────────
    const panel = document.createElement('div');
    panel.id = 'dz-panel';
    panel.innerHTML = `
        <div id="dz-header">
            <span class="title">DzExams Ultra</span>
            <span class="ver">v5.11 · anchor-click DL · HTML guard</span>
        </div>
        <div id="dz-top">
            <textarea id="dz-input"
                placeholder="أدخل طلبات متعددة&#10;مثال:&#10;رابعة ابتدائي 3 مواضيع من كل مادة&#10;3 متوسط فصل 2 جميع المواد&#10;5 ابتدائي عربية، رياضيات بدون حل"></textarea>
            <button id="dz-split">✂ تقسيم الطلبات</button>
            <div class="dz-global-row">
                <button id="dz-dl-all"    disabled>⬇ تحميل الكل ZIP</button>
                <button id="dz-merge-all" disabled>📄 دمج الكل PDF</button>
            </div>
            <div id="dz-status">جاهز</div>
        </div>
        <div id="dz-scroll"><div id="dz-cards"></div></div>
    `;
    document.body.appendChild(panel);

    // Drag
    const hdr = panel.querySelector('#dz-header');
    let drag = false, ox = 0, oy = 0;
    hdr.addEventListener('mousedown', e => { drag = true; ox = e.clientX - panel.offsetLeft; oy = e.clientY - panel.offsetTop; });
    document.addEventListener('mousemove', e => { if (drag) { panel.style.left = (e.clientX - ox) + 'px'; panel.style.top = (e.clientY - oy) + 'px'; } });
    document.addEventListener('mouseup', () => drag = false);

    const $ = id => document.getElementById(id);
    const setStatus = (msg, cls = '') => { $('dz-status').textContent = msg; $('dz-status').className = cls; };

    // ─────────────────────────────────────────────
    // Build card in RAW state
    // ─────────────────────────────────────────────
    function buildRawCard(chunkText, index) {
        const card = document.createElement('div');
        card.className = 'dz-card';
        card.dataset.state = 'raw';
        const preview = chunkText.replace(/\n/g, ' ').slice(0, 50);
        card.innerHTML = `
            <div class="dz-card-head">
                <span class="dz-card-num">#${index + 1}</span>
                <span class="dz-raw-text" title="${chunkText.replace(/"/g, '&quot;')}">${preview}</span>
                <span class="dz-card-meta"></span>
                <span class="dz-card-nosol">بدون حل</span>
                <span class="dz-reparse-link">↺ إعادة</span>
            </div>
            <div class="dz-raw-body">
                <textarea class="dz-chunk-edit" dir="rtl" spellcheck="false">${chunkText}</textarea>
                <button class="dz-parse-btn">🤖 تحليل هذا الطلب</button>
            </div>
            <div class="dz-spinner-row">
                <span class="dz-spinner-dot"></span>
                <span>parsing with Gemini…</span>
            </div>
            <div class="dz-card-subjects"></div>
            <div class="dz-card-actions">
                <div class="dz-type-toggle">
                    <button class="dz-type-btn active" data-type="e">امتحان</button>
                    <button class="dz-type-btn" data-type="d">فرض</button>
                </div>
                <div class="dz-sol-toggle">
                    <button class="dz-sol-btn active" data-sol="all">الكل</button>
                    <button class="dz-sol-btn" data-sol="with">بالحل</button>
                    <button class="dz-sol-btn" data-sol="without">بدون حل</button>
                </div>
                <button class="dz-fetch-btn">⬇ جلب</button>
            </div>
            <div class="dz-card-prog-wrap"><div class="dz-card-prog"></div></div>
            <div class="dz-card-results"></div>
            <div class="dz-card-error"></div>
            <button class="dz-copy-card">📋 نسخ روابط هذا الطلب</button>
            <div class="dz-dl-row">
                <button class="dz-dl-card">⬇ ZIP</button>
                <button class="dz-merge-card">📄 PDF مدمج</button>
            </div>
            <div class="dz-dl-status"></div>
        `;

        const parseBtn = card.querySelector('.dz-parse-btn');
        const reparseLink = card.querySelector('.dz-reparse-link');

        async function runParse() {
            const text = card.querySelector('.dz-chunk-edit').value.trim();
            if (!text) return;
            card.dataset.state = 'parsing';
            parseBtn.disabled = true;
            parseBtn.textContent = '⟳ جاري التحليل...';
            card.querySelector('.dz-raw-body').style.display = 'none';
            card.querySelector('.dz-spinner-row').style.display = 'flex';
            card.querySelector('.dz-card-error').style.display = 'none';
            reparseLink.style.display = 'none';
            try {
                const query = await AIParser.parseChunk(text);
                activateCard(card, query);
            } catch (err) {
                card.dataset.state = 'error';
                card.querySelector('.dz-spinner-row').style.display = 'none';
                card.querySelector('.dz-raw-body').style.display = 'block';
                parseBtn.disabled = false;
                parseBtn.textContent = '🤖 تحليل هذا الطلب';
                const errEl = card.querySelector('.dz-card-error');
                errEl.textContent = '⚠ ' + String(err).slice(0, 120);
                errEl.style.display = 'block';
            }
        }

        parseBtn.addEventListener('click', runParse);
        reparseLink.addEventListener('click', () => {
            card.dataset.state = 'raw';
            card.querySelector('.dz-raw-text').style.display = 'inline';
            card.querySelector('.dz-card-meta').style.display = 'none';
            card.querySelector('.dz-card-nosol').style.display = 'none';
            reparseLink.style.display = 'none';
            card.querySelector('.dz-raw-body').style.display = 'block';
            card.querySelector('.dz-card-subjects').style.display = 'none';
            card.querySelector('.dz-card-actions').style.display = 'none';
            card.querySelector('.dz-card-prog-wrap').style.display = 'none';
            card.querySelector('.dz-card-results').innerHTML = '';
            card.querySelector('.dz-copy-card').style.display = 'none';
            card.querySelector('.dz-dl-row').style.display = 'none';
            card.querySelector('.dz-dl-status').style.display = 'none';
            card.querySelector('.dz-card-error').style.display = 'none';
            parseBtn.disabled = false;
            parseBtn.textContent = '🤖 تحليل هذا الطلب';
        });
        return card;
    }

    // ─────────────────────────────────────────────
    // Activate card → READY
    // ─────────────────────────────────────────────
    function activateCard(card, query) {
        card.dataset.state = 'ready';
        card.querySelector('.dz-raw-text').style.display = 'none';
        card.querySelector('.dz-spinner-row').style.display = 'none';
        const meta = card.querySelector('.dz-card-meta');
        meta.textContent = `${LEVEL_LABEL(query.level)} · ${TERM_LABEL(query.term)} · ${query.count} مواضيع/مادة`;
        meta.style.display = 'block';
        if (query.noSolution) card.querySelector('.dz-card-nosol').style.display = 'inline';
        card.querySelector('.dz-reparse-link').style.display = 'inline';
        card.querySelector('.dz-raw-body').style.display = 'none';

        const pillsEl = card.querySelector('.dz-card-subjects');
        pillsEl.innerHTML = query.subjects
            .map(s => `<span class="dz-subpill" data-sub="${s}">${getSlugLabel(s)}</span>`).join('');
        pillsEl.style.display = 'flex';

        const stage = query.level.replace(/\d/, '');
        if (stage === 'ap') { const t = card.querySelector('.dz-type-toggle'); if (t) t.style.display = 'none'; }

        if (query.noSolution) {
            card.querySelectorAll('.dz-sol-btn').forEach(b => b.classList.remove('active'));
            card.querySelector('.dz-sol-btn[data-sol="without"]')?.classList.add('active');
        }
        card.querySelector('.dz-card-actions').style.display = 'flex';
        attachFetch(card, query);
    }

    // ─────────────────────────────────────────────
    // Render results
    // ─────────────────────────────────────────────
    function renderResults(card, query, subjectResults) {
        const container = card.querySelector('.dz-card-results');
        container.innerHTML = '';
        const links = [];

        subjectResults.forEach(({ subject, results }) => {
            if (results.length) {
                const pill = card.querySelector(`.dz-subpill[data-sub="${subject}"]`);
                if (pill) pill.classList.add('loaded');
            }
        });

        subjectResults.forEach(({ subject, results, error }) => {
            const block = document.createElement('div');
            block.className = 'dz-subject-block';
            const lbl = document.createElement('div');
            lbl.className = 'dz-subject-label';
            lbl.textContent = getSlugLabel(subject);
            block.appendChild(lbl);

            if (error || !results.length) {
                const em = document.createElement('div');
                em.className = 'dz-empty';
                em.textContent = error ? '⚠ تعذّر الجلب' : 'لا توجد نتائج';
                block.appendChild(em);
            } else {
                results.forEach(({ title, url, hasSolution }) => {
                    const a = document.createElement('a');
                    a.className = 'dz-doc-link';
                    a.href = url; a.target = '_blank';
                    a.innerHTML = `<span class="t">${title}</span>
                        <span class="dz-badge ${hasSolution ? 'sol' : 'no-sol'}">${hasSolution ? '✓' : '✗'} حل</span>`;
                    block.appendChild(a);
                    links.push(`[${LEVEL_LABEL(query.level)} · ${getSlugLabel(subject)}]\n${title}\n${url}`);
                });
            }
            container.appendChild(block);
        });

        const copyBtn = card.querySelector('.dz-copy-card');
        const dlRow = card.querySelector('.dz-dl-row');
        const dlBtn = card.querySelector('.dz-dl-card');
        const mergeBtn = card.querySelector('.dz-merge-card');
        const dlStat = card.querySelector('.dz-dl-status');

        if (links.length) {
            copyBtn.style.display = 'block';
            copyBtn.onclick = () => {
                GM_setClipboard(links.join('\n\n'));
                copyBtn.textContent = '✅ تم النسخ!';
                setTimeout(() => copyBtn.textContent = '📋 نسخ روابط هذا الطلب', 2000);
            };

            const totalDocs = subjectResults.reduce((a, r) => a + (r.results || []).length, 0);
            dlRow.style.display = 'flex';

            // ZIP
            dlBtn.textContent = `⬇ ZIP (${totalDocs})`;
            dlBtn.onclick = async () => {
                dlBtn.disabled = true;
                dlStat.style.display = 'block';
                dlStat.textContent = '⟳ جاري التحضير...';
                try {
                    await Downloader.downloadCard(query, subjectResults, (done, total, msg) => {
                        const pct = total ? Math.round((done / total) * 100) : 0;
                        dlBtn.textContent = `⟳ ${pct}%`;
                        dlStat.textContent = msg;
                    });
                    dlBtn.textContent = '✅ ZIP';
                    dlStat.textContent = 'تم التحميل ✓';
                } catch (e) {
                    dlBtn.textContent = '⚠ فشل';
                    dlStat.textContent = String(e);
                    console.error('[DzExams] ZIP error:', e);
                } finally { dlBtn.disabled = false; }
            };

            // PDF merge
            const levelLabel = FileNamer._safe(LEVEL_LABEL(query.level));
            const mergeFile = `${levelLabel}_${FileNamer._safe(TERM_LABEL(query.term))}_merged.pdf`;
            mergeBtn.textContent = `📄 PDF (${totalDocs})`;
            mergeBtn.onclick = async () => {
                mergeBtn.disabled = true;
                dlStat.style.display = 'block';
                dlStat.textContent = '⟳ جاري دمج PDF...';
                try {
                    await Merger.mergeFromResults(query, subjectResults, mergeFile,
                        (done, total, msg) => {
                            const pct = total ? Math.round((done / total) * 100) : 0;
                            mergeBtn.textContent = `⟳ ${pct}%`;
                            dlStat.textContent = msg;
                        }
                    );
                    mergeBtn.textContent = '✅ PDF';
                    dlStat.textContent = mergeFile;
                } catch (e) {
                    mergeBtn.textContent = '⚠ فشل';
                    dlStat.textContent = String(e);
                    console.error('[DzExams] Merge error:', e);
                } finally { mergeBtn.disabled = false; }
            };
        }
    }

    // ─────────────────────────────────────────────
    // Wire fetch
    // ─────────────────────────────────────────────
    function attachFetch(card, query) {
        const btn = card.querySelector('.dz-fetch-btn');
        const progWrap = card.querySelector('.dz-card-prog-wrap');
        const prog = card.querySelector('.dz-card-prog');

        card.querySelectorAll('.dz-type-btn').forEach(tb => {
            tb.addEventListener('click', () => {
                card.querySelectorAll('.dz-type-btn').forEach(b => b.classList.remove('active'));
                tb.classList.add('active');
            });
        });
        card.querySelectorAll('.dz-sol-btn').forEach(tb => {
            tb.addEventListener('click', () => {
                card.querySelectorAll('.dz-sol-btn').forEach(b => b.classList.remove('active'));
                tb.classList.add('active');
            });
        });

        const newBtn = btn.cloneNode(true);
        btn.replaceWith(newBtn);

        newBtn.addEventListener('click', async () => {
            const activeType = card.querySelector('.dz-type-btn.active');
            const activeSol = card.querySelector('.dz-sol-btn.active');
            const docType = activeType ? activeType.dataset.type : 'e';
            const solutionFilter = activeSol ? activeSol.dataset.sol : 'all';
            const fetchQuery = { ...query, docType, solutionFilter };

            newBtn.disabled = true;
            newBtn.textContent = '⟳ جاري الجلب...';
            card.dataset.state = 'fetching';
            progWrap.style.display = 'block';
            prog.style.width = '5%';
            card.querySelector('.dz-card-results').innerHTML = '';
            card.querySelector('.dz-copy-card').style.display = 'none';
            card.querySelector('.dz-dl-row').style.display = 'none';
            card.querySelector('.dz-dl-status').style.display = 'none';

            try {
                const results = await Fetcher.fetchQuery(fetchQuery, (done, total, partial) => {
                    prog.style.width = Math.round((done / total) * 100) + '%';
                    renderResults(card, fetchQuery, partial);
                });
                prog.style.width = '100%';
                card.dataset.state = 'done';
                card._dzResults = { query: fetchQuery, subjectResults: results };
                renderResults(card, fetchQuery, results);
                const total = results.reduce((a, r) => a + r.results.length, 0);
                newBtn.textContent = `✓ ${total} وثيقة — إعادة الجلب`;
                newBtn.disabled = false;
            } catch (e) {
                card.dataset.state = 'error';
                newBtn.textContent = '⚠ خطأ — أعد المحاولة';
                newBtn.disabled = false;
                prog.style.width = '0%';
            }
        });
    }

    // ─────────────────────────────────────────────
    // Split button
    // ─────────────────────────────────────────────
    $('dz-split').addEventListener('click', () => {
        const input = $('dz-input').value.trim();
        if (!input) return;
        $('dz-cards').innerHTML = '';
        $('dz-dl-all').disabled = true;
        $('dz-merge-all').disabled = true;
        const chunks = splitChunks(input);
        if (!chunks.length) { setStatus('⚠ لم يُعثر على أي طلب في النص', 'error'); return; }
        chunks.forEach((chunk, i) => $('dz-cards').appendChild(buildRawCard(chunk, i)));
        setStatus(`✂ ${chunks.length} وحد${chunks.length === 1 ? 'ة' : 'ات'} — اضغط 🤖 لتحليل كل بطاقة`, 'done');
    });

    // ─────────────────────────────────────────────
    // Refresh global buttons
    // ─────────────────────────────────────────────
    function refreshGlobalBtns() {
        const n = document.querySelectorAll('.dz-card[data-state="done"]').length;
        const dlBtn = $('dz-dl-all'), mBtn = $('dz-merge-all');
        dlBtn.disabled = n === 0;
        dlBtn.textContent = n ? `⬇ تحميل الكل ZIP (${n})` : '⬇ تحميل الكل ZIP';
        mBtn.disabled = n === 0;
        mBtn.textContent = n ? `📄 دمج الكل PDF (${n})` : '📄 دمج الكل PDF';
    }

    const _origSetAttr = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (name, value) {
        _origSetAttr.call(this, name, value);
        if (name === 'data-state' && this.classList?.contains('dz-card')) refreshGlobalBtns();
    };

    // Global ZIP
    $('dz-dl-all').addEventListener('click', async () => {
        const btn = $('dz-dl-all');
        btn.disabled = true;
        setStatus('⟳ جاري تحميل الكل...', 'loading');
        try {
            await Downloader.downloadAll((done, total, msg) => {
                const pct = total ? Math.round((done / total) * 100) : 0;
                btn.textContent = `⟳ ${pct}% (${done}/${total})`;
                setStatus(msg, 'loading');
            });
            setStatus('✅ تم تحميل الكل', 'done');
        } catch (e) { setStatus('⚠ ' + e, 'error'); console.error('[DzExams] global ZIP error:', e); }
        finally { refreshGlobalBtns(); }
    });

    // Global PDF merge
    $('dz-merge-all').addEventListener('click', async () => {
        const btn = $('dz-merge-all');
        btn.disabled = true;
        setStatus('⟳ جاري دمج الكل PDF...', 'loading');
        try {
            await Merger.mergeAll((done, total, msg) => {
                const pct = total ? Math.round((done / total) * 100) : 0;
                btn.textContent = `⟳ ${pct}% (${done}/${total})`;
                setStatus(msg, 'loading');
            });
            setStatus('✅ تم دمج الكل في PDF واحد', 'done');
        } catch (e) { setStatus('⚠ ' + e, 'error'); console.error('[DzExams] global merge error:', e); }
        finally { refreshGlobalBtns(); }
    });

})();