const fs = require('fs');
const path = require('path');

const base = 'src/locales';
const languages = ['en', 'vi'];
const namespaces = ['common', 'adminDashboard', 'managerDashboard', 'dashboard', 'employeeDashboard', 'people', 'employeeDirectory', 'employeeFilters', 'employeeProfile', 'employeeForm', 'employeeTable', 'attendance', 'leaveManagement', 'leavePolicies', 'shifts', 'overtime', 'onboarding', 'payroll', 'payrollRuns', 'recruitment', 'reports', 'benefits', 'hrRequests', 'notifications', 'organization', 'performance', 'ui'];

languages.forEach(l => {
    console.log('=== Language: ' + l + ' ===');
    namespaces.forEach(ns => {
        const enPath = path.join(base, l, ns + '.json');
        const viPath = path.join(base, l, ns + '.json');
        let enNs, viNs;
        try { enNs = JSON.parse(fs.readFileSync(enPath)); } catch(e) { enNs = null; }
        try { viNs = JSON.parse(fs.readFileSync(viPath)); } catch(e) { viNs = null; }
        
        if (!enNs) { console.log(ns + ' en: MISSING'); return; }
        if (!viNs) { console.log(ns + ' vi: MISSING'); return; }
        
        const enKeys = Object.keys(enNs).sort().join(',');
        const viKeys = Object.keys(viNs).sort().join(',');
        const match = enKeys === viKeys ? 'PARITY' : 'MISMATCH';
        const previewEn = enKeys.substring(0,60) + (enKeys.length > 60 ? '...' : '');
        const previewVi = viKeys.substring(0,60) + (viKeys.length > 60 ? '...' : '');
        
        console.log(ns + ' en:' + previewEn);
        console.log(ns + ' vi:'+ previewVi);
        console.log(ns + ' : ' + match);
    });
    console.log('');
});