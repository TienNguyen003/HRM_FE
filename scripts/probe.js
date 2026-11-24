const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5055';

const PERMISSIONS = ['USER_ADD','USER_VIEW','BANK_VIEW','CONT_VIEW','REQ_VIEW','REQ_APPROVALS','HIST_VIEW','ATTD_ADD','ATTD_VIEW','HOLI_VIEW','LEAV_VIEW','SAFI_VIEW','SAUP_VIEW','SALA_VIEW','CATG_VIEW','CALC_VIEW','ADV_ADD','ADV_VIEW','ADV_APPROVALS','COMP_VIEW','OFF_VIEW','PERM_ADD','PERM_VIEW'].map((name) => ({ name }));

const CORS = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:5055', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Allow-Credentials': 'true' };

(async () => {
    const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--no-sandbox'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.setRequestInterception(true);
    page.on('request', (req) => {
        const url = req.url();
        if (url.includes('/ws/')) return req.abort();
        if (url.includes('localhost:2003')) {
            if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: CORS });
            const u = url.toLowerCase();
            const body = u.includes('/users/myinfo')
                ? { code: 303, result: { id: 1, username: 'admin', employee: { id: 1, name: 'Admin' }, role: { name: 'Administrator', permissions: PERMISSIONS } } }
                : u.includes('/auth/introspect') ? { code: 303, result: { valid: true } }
                : { code: 303, result: [], page: { currentPage: 1, totalPages: 1, totalItems: 0, totalItemsPerPage: 30 } };
            return req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) });
        }
        req.continue();
    });
    await page.evaluateOnNewDocument(() => window.localStorage.setItem('authorizationData', 'mock'));
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1200));

    const info = await page.evaluate(() => {
        const out = [];
        document.querySelectorAll('#app-sidebar a, #app-sidebar button').forEach((el) => {
            const cs = getComputedStyle(el);
            out.push({ text: (el.textContent || '').trim().slice(0, 30), color: cs.color, opacity: cs.opacity, cls: el.className, visible: cs.visibility });
        });
        return out;
    });
    console.log(JSON.stringify(info, null, 1));
    await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
