/**
 * Sidebar design verification — captures the redesigned navigation rail in
 * every relevant state (expanded, collapsed + tooltip, submenu open, account
 * menu, mobile drawer) at desktop / tablet / phone widths.
 *
 * Usage: node scripts/sidebar-check.js [outDir]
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
    const [outDir = 'screenshots/sidebar'] = process.argv.slice(2);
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

    const shot = async (name) => {
        await sleep(700);
        await page.screenshot({ path: path.join(outDir, `${name}.png`) });
        console.log(`SHOT ${name}`);
    };
    const goto = async (route) => {
        await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2', timeout: 60000 });
        await sleep(1200);
    };

    /* ---------------------------------------------- desktop, expanded ---- */
    await goto('/dashboard');
    await shot('01-desktop-expanded');

    /* submenu open (Payroll) */
    const payroll = await page.$('button[aria-controls="nav-panel--salary"]');
    if (payroll) await payroll.click();
    await shot('02-desktop-submenu-open');

    /* account menu in the sidebar footer */
    const userTrigger = await page.$('#app-sidebar button[aria-haspopup="menu"]');
    if (userTrigger) await userTrigger.click();
    await shot('03-desktop-account-menu');
    await page.keyboard.press('Escape');

    /* ---------------------------------------------- desktop, collapsed --- */
    await page.click('button[aria-label="Toggle sidebar"]');
    await sleep(500);
    await shot('04-desktop-collapsed');

    /* tooltip on a collapsed rail item */
    const railItem = await page.$('#app-sidebar a[href="/attendance"]');
    if (railItem) await railItem.hover();
    await sleep(700);
    await shot('05-desktop-collapsed-tooltip');

    /* account menu inside the collapsed rail */
    const railUser = await page.$('#app-sidebar button[aria-haspopup="menu"]');
    if (railUser) await railUser.click();
    await shot('05b-desktop-collapsed-account');
    await page.keyboard.press('Escape');
    await page.click('button[aria-label="Toggle sidebar"]');
    await sleep(400);

    /* hover state on a regular row */
    const hoverRow = await page.$('#app-sidebar a[href="/attendance"]');
    if (hoverRow) await hoverRow.hover();
    await sleep(500);
    await shot('05c-desktop-hover');

    /* ---------------------------------------------- mobile drawer -------- */
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
    await goto('/dashboard');
    await shot('06-mobile-closed');
    const openBtn = await page.$('button[aria-label="Open navigation"]');
    if (openBtn) await openBtn.click();
    await shot('07-mobile-drawer');

    /* ---------------------------------------------- tablet drawer -------- */
    await page.setViewport({ width: 820, height: 1180, deviceScaleFactor: 1 });
    await goto('/salary');
    const openBtn2 = await page.$('button[aria-label="Open navigation"]');
    if (openBtn2) await openBtn2.click();
    await shot('08-tablet-drawer');

    console.log('\nPAGE ERRORS:', pageErrors.length ? pageErrors : 'none');
    await browser.close();
})();
