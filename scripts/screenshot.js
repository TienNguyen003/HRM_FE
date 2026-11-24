/**
 * Route screenshot harness.
 *
 * Drives the INSTALLED Chrome via puppeteer-core. The backend at
 * http://localhost:2003 is partially reachable, but we cannot log in without
 * credentials, so every /api/** request is intercepted and answered with a
 * canned admin-shaped response. All HRM module data comes from the built-in
 * mock store, so pages render their real design with realistic data.
 *
 * Usage: node scripts/screenshot.js <outDir> [width] [height] [route...]
 */
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:5055';

const PERMISSIONS = [
    'USER_ADD', 'USER_VIEW', 'USER_EDIT', 'USER_DEL', 'USER_RSPASS',
    'BANK_VIEW', 'BANK_ADD', 'BANK_EDIT', 'BANK_DEL', 'BANK_DELETE',
    'CONT_VIEW', 'CONT_ADD', 'CONT_EDIT', 'CONT_DEL', 'CONT_DELETE',
    'REQ_VIEW', 'REQ_ADD', 'REQ_EDIT', 'REQ_APPROVALS', 'HIST_VIEW',
    'ATTD_ADD', 'ATTD_VIEW', 'ATTD_EDIT', 'ATTD_DELETE', 'ATT_VIEW',
    'HOLI_VIEW', 'HOLI_ADD', 'LEAV_VIEW', 'LEAV_ADD',
    'SAFI_VIEW', 'SAFI_ADD', 'SAUP_VIEW', 'SAUP_ADD', 'SALA_VIEW', 'SALA_ADD', 'CATG_VIEW', 'CATG_ADD', 'CALC_VIEW', 'CALC_ADD',
    'ADV_ADD', 'ADV_VIEW', 'ADV_EDIT', 'ADV_APPROVALS', 'ADV_DEL',
    'COMP_VIEW', 'COMP_ADD', 'OFF_VIEW', 'OFF_ADD', 'PERM_ADD', 'PERM_VIEW',
    'ORG_VIEW', 'PERF_VIEW', 'REC_VIEW',
].map((name) => ({ name }));

const MY_INFO = {
    id: 1,
    username: 'admin',
    employee: { id: 1, name: 'Nguyen Van An', email: 'admin@hrm.local' },
    role: { id: 1, name: 'Administrator', permissions: PERMISSIONS },
};

const corsHeaders = (origin) => ({
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization,Content-Type,Accept,Origin',
    'Access-Control-Allow-Credentials': 'true',
});

const json = (obj, headers) => ({
    status: 200,
    contentType: 'application/json; charset=utf-8',
    headers,
    body: JSON.stringify(obj),
});

function mockResponseFor(url, method, origin) {
    const u = url.toLowerCase();
    const headers = corsHeaders(origin);
    if (u.includes('/auth/introspect')) return json({ code: 303, result: { valid: true } }, headers);
    if (u.includes('/auth/refresh')) return json({ code: 303, result: { token: 'mock-token-refresh' } }, headers);
    if (u.includes('/auth/login')) return json({ code: 303, result: { token: 'mock-token' } }, headers);
    if (u.includes('/users/myinfo')) return json({ code: 303, result: MY_INFO }, headers);
    if (method === 'GET') return json({ code: 303, result: [], page: { currentPage: 1, totalPages: 1, totalItems: 0, totalItemsPerPage: 30 } }, headers);
    return json({ code: 303, result: {} }, headers);
}

const ROUTES = [
    '/login',
    '/dashboard',
    '/reports',
    '/people/directory',
    '/people/directory/1',
    '/organization',
    '/attendance',
    '/leave-management',
    '/recruitment',
    '/performance',
    '/notifications',
    '/users',
    '/users/create',
    '/users/edit/1',
    '/users/reset-password/1',
    '/users/change-pass',
    '/users/bank_account',
    '/users/bank_account/create',
    '/users/contracts',
    '/users/contracts/create',
    '/roles',
    '/roles/create',
    '/roles/edit/admin',
    '/day_off_letters',
    '/day_off_letters/create',
    '/day_off_letters/approvals',
    '/day_off_letters/sabbatical_leave_logs',
    '/checks',
    '/checks/create',
    '/checks/calendar',
    '/advances',
    '/advances/create',
    '/advances/approvals',
    '/salary',
    '/salary/dynamic_values',
    '/salary/table',
    '/salary/categories',
    '/salary/formulas',
    '/salary/categories',
    '/salary/categories/create',
    '/salary/categories/edit/chap',
    '/salary/formulas/create',
    '/salary/formulas/edit/chap',
    '/salary/table/create',
    '/salary/table/view/B01.2027',
    '/salary/dynamic_values/create',
    '/salary/dynamic_values/edit/chap',
    '/salary/create',
    '/salary/edit/chap',
    '/holidays',
    '/holidays/create',
    '/holidays/edit/chap',
    '/holidays/day_off',
    '/holidays/day_off/create',
    '/holidays/day_off/edit/chap',
    '/offices',
    '/offices/create',
    '/offices/edit/chap',
    '/offices/structures',
    '/offices/structures/create',
    '/offices/structures/edit/chap',
    '/offices/setup',
    '/check-cv',
    '/list-cv',
    '/day_off_letters/create',
    '/day_off_letters/edit/chap',
    '/day_off_letters/approval/chap',
    '/advances/create',
    '/advances/edit/chap',
    '/advances/approvals/edit/chap',
    '/users/bank_account/edit/chap',
    '/users/contracts/edit/chap',
    '/users/contracts/create',
    '/checks/edit/chap',
    '/people/directory/EMP-00124',
    '/',
    '/404',
];

(async () => {
    const [outDir = 'screenshots', widthArg = '1440', heightArg = '900', ...filter] = process.argv.slice(2);
    const width = Number(widthArg);
    const height = Number(heightArg);
    const routes = filter.length ? filter : ROUTES;
    fs.mkdirSync(outDir, { recursive: true });

    const browser = await puppeteer.launch({
        executablePath: CHROME,
        headless: 'new',
        protocolTimeout: 120000,
        args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', '--force-color-profile=srgb'],
    });

    const page = await browser.newPage();
    await page.setViewport({ width, height, deviceScaleFactor: 1 });

    await page.setRequestInterception(true);
    page.on('request', (req) => {
        const url = req.url();
        if (url.includes('/ws/')) {
            // SockJS spams reconnects; aborting keeps network idle reachable.
            req.abort();
            return;
        }
        if (url.includes('localhost:2003') || url.includes('/api/')) {
            const origin = req.headers().origin || '*';
            if (req.method() === 'OPTIONS') {
                req.respond({ status: 204, headers: corsHeaders(origin), body: '' });
                return;
            }
            try {
                req.respond(mockResponseFor(url, req.method(), origin));
            } catch (error) {
                console.log('   mock-respond-failed', error.message);
                req.continue();
            }
        } else {
            req.continue();
        }
    });
    page.on('console', (msg) => { if (msg.type() === 'error') console.log(`   console.error ${msg.text().slice(0, 160)}`); });

    await page.evaluateOnNewDocument(() => {
        try { window.localStorage.setItem('authorizationData', 'mock-token'); } catch (e) { /* noop */ }
    });

    const errors = [];
    page.on('pageerror', (err) => errors.push(String(err)));

    for (const route of routes) {
        errors.length = 0;
        try {
            await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2', timeout: 45000 });
        } catch (error) {
            console.log(`NAV-FAIL ${route} :: ${error.message}`);
            continue;
        }
        // give React a beat to settle animations
        await new Promise((r) => setTimeout(r, 1500));
        const safe = route.replace(/[^a-z0-9]+/gi, '_') || 'home';
        const file = path.join(outDir, `${safe}.png`);
        const metrics = await page.evaluate(() => ({ url: window.location.href, w: document.documentElement.scrollWidth, sw: window.innerWidth }));
        console.log(`   metrics ${JSON.stringify(metrics)}`);
        await page.screenshot({ path: file, fullPage: true });
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
        console.log(`OK ${route} -> ${file}${overflow ? '  [HORIZONTAL-OVERFLOW]' : ''}${errors.length ? '  [PAGEERROR: ' + errors[0].slice(0, 120) + ']' : ''}`);
    }

    await browser.close();
})().catch((error) => {
    console.error('FATAL', error);
    process.exit(1);
});
