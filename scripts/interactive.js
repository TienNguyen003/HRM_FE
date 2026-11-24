/**
 * Interactive verification suite — exercises real user flows in the built app:
 * tabs, modals, drawers, toggles, quick search, sidebar collapse.
 * Each scenario saves a full-page (or clipped) screenshot.
 *
 * Usage: node scripts/interactive.js <outDir>
 */
const path = require('path');
const fs = require('fs');
const puppeteer = require('puppeteer-core');

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const BASE = 'http://127.0.0.1:5055';
const PERMISSIONS = ['USER_ADD', 'USER_VIEW', 'USER_EDIT', 'USER_DEL', 'USER_RSPASS', 'BANK_VIEW', 'BANK_ADD', 'BANK_EDIT', 'BANK_DEL', 'BANK_DELETE', 'CONT_VIEW', 'CONT_ADD', 'CONT_EDIT', 'CONT_DEL', 'CONT_DELETE', 'REQ_VIEW', 'REQ_ADD', 'REQ_EDIT', 'REQ_APPROVALS', 'HIST_VIEW', 'ATTD_ADD', 'ATTD_VIEW', 'ATTD_EDIT', 'ATTD_DELETE', 'ATT_VIEW', 'HOLI_VIEW', 'HOLI_ADD', 'LEAV_VIEW', 'LEAV_ADD', 'SAFI_VIEW', 'SAFI_ADD', 'SAUP_VIEW', 'SAUP_ADD', 'SALA_VIEW', 'SALA_ADD', 'CATG_VIEW', 'CATG_ADD', 'CALC_VIEW', 'CALC_ADD', 'ADV_ADD', 'ADV_VIEW', 'ADV_EDIT', 'ADV_APPROVALS', 'ADV_DEL', 'COMP_VIEW', 'COMP_ADD', 'OFF_VIEW', 'OFF_ADD', 'PERM_ADD', 'PERM_VIEW', 'ORG_VIEW', 'PERF_VIEW', 'REC_VIEW'].map((name) => ({ name }));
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
    const [outDir = 'screenshots/interactive'] = process.argv.slice(2);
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
    const consoleErrors = [];
    let currentRoute = '(init)';
    page.on('console', (msg) => { if (msg.type() === 'error' && !msg.text().includes('ERR_FAILED')) { consoleErrors.push(`${currentRoute} :: ${msg.text()}`); } });

    const shot = async (name, options = {}) => {
        await sleep(650);
        await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: Boolean(options.fullPage) });
        console.log(`SHOT ${name}${pageErrors.length ? '  [PAGEERROR: ' + pageErrors.pop().slice(0, 140) + ']' : ''}`);
    };
    const goto = async (route) => {
        pageErrors.length = 0;
        currentRoute = route;
        await page.goto(`${BASE}${route}`, { waitUntil: 'networkidle2', timeout: 60000 });
        await sleep(1200);
    };
    const clickByText = async (selector, text, { exact = false } = {}) => {
        const handle = await page.evaluateHandle((sel, t, useExact) => {
            const needle = t.toLowerCase();
            const els = [...document.querySelectorAll(sel)];
            const hit = useExact
                ? els.find((el) => (el.textContent || '').trim().toLowerCase() === needle)
                : els.find((el) => (el.textContent || '').trim().toLowerCase().includes(needle));
            return hit || null;
        }, selector, text, exact);
        const el = handle.asElement();
        if (!el) return false;
        await el.click();
        return true;
    };
    const clickTab = (name) => clickByText('[role="tab"]', name, { exact: true });

    /* ------------------------------------------------ Employee directory */
    await goto('/people/directory');
    await shot('directory-default', { fullPage: true });
    await clickByText('button', 'More filters');
    await shot('directory-advanced-filters');
    await clickByText('button', 'More filters'); // close again
    await clickByText('button', 'Columns');
    await shot('directory-columns-menu');
    await page.keyboard.press('Escape');
    await clickByText('button', 'Active', { exact: true });
    await shot('directory-status-filter');
    // row action: view profile
    const profileLink = await page.$('a[aria-label*="profile" i], a[title*="profile" i], a[href^="/people/directory/EMP"]');
    if (profileLink) { await profileLink.click(); await sleep(1200); await shot('profile-from-directory', { fullPage: true }); await page.goBack({ waitUntil: 'networkidle2' }); await sleep(800); }

    /* ------------------------------------------------ Employee profile */
    await goto('/people/directory/EMP-00124');
    await shot('profile-overview', { fullPage: true });
    for (const tab of ['Attendance', 'Leave', 'Documents', 'Activity']) {
        await clickTab(tab);
        await shot(`profile-tab-${tab.toLowerCase()}`);
    }
    await clickByText('button', 'Edit profile');
    await shot('profile-edit-modal');
    await page.keyboard.press('Escape');
    await clickTab('Documents');
    await shot('profile-tab-documents-active');
    await clickByText('button', 'Upload document');
    await shot('profile-upload-modal');
    await page.keyboard.press('Escape');
    // remove document flow — the delete buttons carry an explicit aria-label
    const removeBtn = await page.evaluateHandle(() => {
        const els = [...document.querySelectorAll('button')];
        return els.find((el) => /remove/i.test(el.getAttribute('aria-label') || '')) || null;
    });
    if (removeBtn.asElement()) { await removeBtn.asElement().click(); await shot('profile-remove-confirm'); await page.keyboard.press('Escape'); }

    /* ------------------------------------------------ Dashboard quick search */
    await goto('/dashboard');
    await page.keyboard.down('Control');
    await page.keyboard.press('KeyK');
    await page.keyboard.up('Control');
    await shot('dashboard-quick-search');
    await page.keyboard.type('payroll');
    await shot('dashboard-quick-search-filtered');
    await page.keyboard.press('Enter');
    await sleep(1200);
    await shot('dashboard-quick-search-navigated');

    /* ------------------------------------------------ Payroll workspace tabs */
    await goto('/salary');
    for (const tab of ['Monthly salary', 'Fixed salary', 'Categories', 'Salary tables', 'Formulas']) {
        await clickTab(tab);
        await shot(`payroll-tab-${tab.split(' ')[0].toLowerCase()}`);
    }

    /* ------------------------------------------------ Attendance tabs */
    await goto('/attendance');
    await clickByText('button', 'Calendar');
    await shot('attendance-calendar-view', { fullPage: true });
    await clickByText('button', 'Table');

    /* ------------------------------------------------ Leave workspace tabs */
    await goto('/leave-management');
    for (const tab of ['Approvals', 'History', 'Balances', 'Requests']) {
        await clickTab(tab);
        await shot(`leave-tab-${tab.toLowerCase()}`);
    }

    /* ------------------------------------------------ Notifications */
    await goto('/notifications');
    await clickByText('button', 'Unread', { exact: true });
    await shot('notifications-unread');
    await clickByText('button', 'All', { exact: true });
    await clickByText('button', 'Mark all as read');
    await sleep(600);
    await shot('notifications-after-mark-all');

    /* ------------------------------------------------ Organization */
    await goto('/organization');
    await shot('organization-full', { fullPage: true });
    await clickByText('button', 'Org chart', { exact: true });
    await shot('organization-org-chart', { fullPage: true });
    await clickByText('button', 'Departments', { exact: true });
    const orgSearch = await page.$('input[placeholder="Search departments..."]');
    if (orgSearch) { await orgSearch.click({ clickCount: 3 }); await page.keyboard.type('Eng', { delay: 60 }); }
    await shot('organization-search');

    /* ------------------------------------------------ Recruitment */
    await goto('/recruitment');
    await shot('recruitment-full', { fullPage: true });
    const candSearch = await page.$('input[placeholder="Search candidates..."]');
    if (candSearch) { await candSearch.click({ clickCount: 3 }); await page.keyboard.type('Nguyen', { delay: 60 }); }
    await shot('recruitment-search');

    /* ------------------------------------------------ Performance tabs */
    await goto('/performance');
    for (const tab of ['KPIs', 'Reviews', 'Feedback', 'Goals']) {
        await clickTab(tab);
        await shot(`performance-tab-${tab.toLowerCase()}`);
    }

    /* ------------------------------------------------ Shell: collapse + mobile drawer */
    await goto('/dashboard');
    await page.click('button[aria-label="Toggle sidebar"]');
    await shot('shell-sidebar-collapsed');
    await page.click('button[aria-label="Toggle sidebar"]');
    await page.setViewport({ width: 768, height: 1024 });
    await goto('/dashboard');
    await shot('shell-mobile-drawer-closed');
    await page.click('button[aria-label="Open navigation"]');
    await shot('shell-mobile-drawer-open');
    await page.keyboard.press('Escape');
    await page.setViewport({ width: 1440, height: 900 });

    /* ------------------------------------------------ Legacy: roles + list-cv interaction */
    await goto('/roles');
    await shot('roles-default');
    await goto('/day_off_letters');
    await shot('leave-requests-default');
    await goto('/checks');
    await shot('checks-default');

    console.log('\nAUTOMATION COMPLETE. Page errors encountered:', pageErrors.length);
    if (consoleErrors.length) { console.log('Console errors (excluding blocked WS):'); consoleErrors.slice(0, 8).forEach((c) => console.log(' -', c.slice(0, 160))); }
    await browser.close();
})().catch((error) => { console.error('FATAL', error); process.exit(1); });
