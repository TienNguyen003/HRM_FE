/**
 * Shell regression sweep — renders a sample of routes at three widths and
 * reports page errors plus horizontal overflow (the sidebar must never push
 * the content out of the viewport).
 *
 * Usage: node scripts/shell-sweep.js [outDir]
 */
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5055';
const PERMISSIONS = [
    'USER_ADD', 'USER_VIEW', 'USER_EDIT', 'BANK_VIEW', 'CONT_VIEW', 'REQ_VIEW', 'REQ_APPROVALS', 'HIST_VIEW',
    'ATTD_ADD', 'ATTD_VIEW', 'HOLI_VIEW', 'LEAV_VIEW', 'SAFI_VIEW', 'SAUP_VIEW', 'SALA_VIEW', 'CATG_VIEW',
    'CALC_VIEW', 'ADV_ADD', 'ADV_VIEW', 'ADV_APPROVALS', 'COMP_VIEW', 'OFF_VIEW', 'PERM_ADD', 'PERM_VIEW',
].map((name) => ({ name }));
const MY_INFO = {
    id: 1,
    username: 'admin',
    employee: { id: 1, name: 'Nguyen Van An', email: 'admin@hrm.local' },
    role: { id: 1, name: 'Administrator', permissions: PERMISSIONS },
};
const CORS = (origin) => ({
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type,Accept,Origin',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
});
const json = (obj, origin) => ({ status: 200, contentType: 'application/json; charset=utf-8', headers: CORS(origin), body: JSON.stringify(obj) });
const mockResponseFor = (url, method, origin) => {
    const u = url.toLowerCase();
    if (u.includes('/auth/introspect')) return json({ code: 303, result: { valid: true } }, origin);
    if (u.includes('/auth/refresh')) return json({ code: 303, result: { token: 'mock-refresh' } }, origin);
    if (u.includes('/users/myinfo')) return json({ code: 303, result: MY_INFO }, origin);
    if (method === 'GET') return json({ code: 303, result: [], page: { currentPage: 1, totalPages: 1, totalItems: 0, totalItemsPerPage: 30 } }, origin);
    return json({ code: 303, result: {} }, origin);
};

const ROUTES = [
    '/dashboard', '/reports', '/people/directory', '/organization', '/attendance', '/leave-management',
    '/recruitment', '/performance', '/notifications', '/users', '/roles', '/day_off_letters', '/checks',
    '/advances', '/salary', '/salary/table', '/holidays', '/offices', '/check-cv', '/list-cv',
];
const WIDTHS = [1440, 1024, 390];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const [outDir = 'screenshots/shellsweep'] = process.argv.slice(2);
    fs.mkdirSync(outDir, { recursive: true });

    const browser = await puppeteer.launch({
        executablePath: CHROME,
        headless: 'new',
        protocolTimeout: 120000,
        args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on('request', (req) => {
        const url = req.url();
        if (url.includes('/ws/')) return req.abort();
        if (url.includes('localhost:2003')) {
            const origin = req.headers().origin;
            if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: CORS(origin), body: '' });
            return req.respond(mockResponseFor(url, req.method(), origin));
        }
        req.continue();
    });
    await page.evaluateOnNewDocument(() => window.localStorage.setItem('authorizationData', 'mock-token'));

    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    let problems = 0;
    for (const width of WIDTHS) {
        await page.setViewport({ width, height: width === 390 ? 844 : 900, deviceScaleFactor: 1 });
        for (const route of ROUTES) {
            pageErrors.length = 0;
            await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2', timeout: 60000 });
            await sleep(900);
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            const sidebar = await page.evaluate(() => {
                const el = document.getElementById('app-sidebar');
                if (!el) return null;
                const box = el.getBoundingClientRect();
                return { width: Math.round(box.width), left: Math.round(box.left), items: el.querySelectorAll('[data-nav-item]').length };
            });
            const bad = pageErrors.length > 0 || overflow > 0 || !sidebar || sidebar.items === 0;
            if (bad) {
                problems += 1;
                console.log(`FAIL ${width}px ${route} :: overflow=${overflow} errors=${pageErrors.join(' | ')} sidebar=${JSON.stringify(sidebar)}`);
            }
        }
        console.log(`--- ${width}px done ---`);
    }

    console.log(problems === 0 ? '\nSWEEP OK — no page errors, no horizontal overflow, sidebar rendered everywhere.' : `\nSWEEP FAILURES: ${problems}`);
    await browser.close();
})();
