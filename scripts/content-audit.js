/**
 * Content-area redesign audit — captures the pages that define the visual
 * language of the application so old/new states can be compared side by side.
 *
 * Usage: node scripts/content-audit.js [outDir] [width] [height]
 */
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5055';
const PERMISSIONS = [
    'USER_ADD', 'USER_VIEW', 'USER_EDIT', 'USER_DEL', 'BANK_VIEW', 'BANK_ADD', 'BANK_EDIT', 'BANK_DELETE',
    'CONT_VIEW', 'CONT_ADD', 'CONT_EDIT', 'CONT_DEL', 'CONT_DELETE', 'REQ_VIEW', 'REQ_ADD', 'REQ_EDIT',
    'REQ_APPROVALS', 'HIST_VIEW', 'ATTD_ADD', 'ATTD_VIEW', 'ATTD_EDIT', 'ATTD_DELETE', 'ATT_VIEW',
    'HOLI_VIEW', 'HOLI_ADD', 'LEAV_VIEW', 'LEAV_ADD', 'SAFI_VIEW', 'SAFI_ADD', 'SAUP_VIEW', 'SAUP_ADD',
    'SALA_VIEW', 'SALA_ADD', 'CATG_VIEW', 'CATG_ADD', 'CALC_VIEW', 'CALC_ADD', 'ADV_ADD', 'ADV_VIEW',
    'ADV_EDIT', 'ADV_APPROVALS', 'ADV_DEL', 'COMP_VIEW', 'COMP_ADD', 'OFF_VIEW', 'OFF_ADD', 'PERM_ADD',
    'PERM_VIEW', 'ORG_VIEW', 'PERF_VIEW', 'REC_VIEW',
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
    ['/dashboard', 'dashboard'],
    ['/people/directory', 'directory'],
    ['/attendance', 'attendance'],
    ['/leave-management', 'leave'],
    ['/recruitment', 'recruitment'],
    ['/performance', 'performance'],
    ['/reports', 'reports'],
    ['/organization', 'organization'],
    ['/notifications', 'notifications'],
    ['/salary', 'salary'],
    ['/day_off_letters', 'leave-requests'],
    ['/checks', 'checks'],
    ['/users/create', 'form-user'],
    ['/roles', 'roles'],
    ['/advances', 'advances'],
    ['/holidays', 'holidays'],
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const [outDir = 'screenshots/content', widthArg = '1440', heightArg = '900'] = process.argv.slice(2);
    const width = Number(widthArg);
    const height = Number(heightArg);
    fs.mkdirSync(outDir, { recursive: true });

    const browser = await puppeteer.launch({
        executablePath: CHROME,
        headless: 'new',
        protocolTimeout: 120000,
        args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
    });
    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1 });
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

    for (const [route, name] of ROUTES) {
        pageErrors.length = 0;
        await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2', timeout: 60000 });
        await sleep(1100);
        await page.screenshot({ path: path.join(outDir, `${name}.png`) });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        console.log(`SHOT ${name} overflow=${overflow} errors=${pageErrors.length}`);
    }
    await browser.close();
})();
