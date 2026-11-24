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
    page.on('console', (msg) => console.log(' console.' + msg.type(), msg.text().slice(0, 300)));
    page.on('pageerror', (err) => console.log(' PAGEERROR:', String(err).slice(0, 300)));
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
    await new Promise((r) => setTimeout(r, 2000));
    const html = await page.evaluate(() => {
        const main = document.querySelector('#main-content');
        return { html: main ? main.innerHTML.slice(0, 800) : 'NO MAIN', bodySnippet: document.body.innerText.slice(0, 500) };
    });
    console.log(JSON.stringify(html, null, 2));
    await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
