const puppeteer = require('puppeteer-core');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5055';

const PERMISSIONS = ['USER_ADD','USER_VIEW','BANK_VIEW','CONT_VIEW','REQ_VIEW','REQ_APPROVALS','HIST_VIEW','ATTD_ADD','ATTD_VIEW','HOLI_VIEW','LEAV_VIEW','SAFI_VIEW','SAUP_VIEW','SALA_VIEW','CATG_VIEW','CALC_VIEW','ADV_ADD','ADV_VIEW','ADV_APPROVALS','COMP_VIEW','OFF_VIEW','PERM_ADD','PERM_VIEW'].map((name) => ({ name }));
const CORS = { 'Access-Control-Allow-Origin': BASE, 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Access-Control-Allow-Credentials': 'true' };
const route = process.argv[2] || '/checks/create';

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
                : u.includes('/users/getall') ? { code: 303, result: [{ id: 1, employee: { id: 1, name: 'Nguyen Van An', vacationHours: 12 } }] }
                : { code: 303, result: [], page: { currentPage: 1, totalPages: 1, totalItems: 0, totalItemsPerPage: 30 } };
            return req.respond({ status: 200, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) });
        }
        req.continue();
    });
    await page.evaluateOnNewDocument(() => window.localStorage.setItem('authorizationData', 'mock'));
    await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 1500));
    const info = await page.evaluate(() => {
        const pick = (sel) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const cs = getComputedStyle(el);
            return { color: cs.color, opacity: cs.opacity, bg: cs.backgroundColor, cls: el.className };
        };
        // walk up from h1 to find any ancestor with opacity < 1
        const h1 = document.querySelector('h1');
        const chain = [];
        let node = h1;
        while (node && node !== document.body) {
            const cs = getComputedStyle(node);
            chain.push({ tag: node.tagName, cls: node.className, opacity: cs.opacity, filter: cs.filter, color: cs.color });
            node = node.parentElement;
        }
        return { chain, loadEl: document.querySelector('.load') !== null };
    });
    console.log(JSON.stringify(info, null, 2));
    await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
