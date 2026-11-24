const fs = require('fs');
function load(ns, lang) { return JSON.parse(fs.readFileSync(`src/locales/${lang}/${ns}.json`, 'utf8')); }
function get(o, k) { return k.split('.').reduce((a, p) => (a && typeof a === 'object') ? a[p] : undefined, o); }
let ok = true;
function check(ns, key, lang) {
  const v = get(load(ns, lang), key);
  if (v === undefined) { console.log(`MISSING ${lang}/${ns}: ${key}`); ok = false; }
}
// attendance statusOptions
['present','late','absent','onLeave','workingFromHome'].forEach(k => { check('attendance', `statusOptions.${k}`, 'en'); check('attendance', `statusOptions.${k}`, 'vi'); });
// employeeDirectory columns
['employee','position','department','contact','status','joined'].forEach(k => { check('employeeDirectory', `columns.${k}`, 'en'); check('employeeDirectory', `columns.${k}`, 'vi'); });
// payrollRuns statuses
['draft','completed'].forEach(k => { check('payrollRuns', `statuses.${k}`, 'en'); check('payrollRuns', `statuses.${k}`, 'vi'); });
// login demo accounts
['Administrator','Employee'].forEach(k => { check('translation', `login.${k}`, 'en'); check('translation', `login.${k}`, 'vi'); });
// shell nav labels (all labels used in navigation.js)
const navLabels = ['Overview','Dashboard','Reports & analytics','People','Employee directory','Organization','Employees','All employees','Add employee','Bank accounts','Contracts','Time','Attendance','Leave management','Leave requests','All requests','Approvals','History','Check in','All records','Record check-in','Edit check-in','Time table','Holidays','Holiday calendar','Leave categories','Recruitment','Performance','CV screening','Candidate list','Filter CV','Payroll','Fixed salary','Monthly salary','Salary tables','Categories','Formulas','Salary advances','Create request','Edit request','Advance approvals','Approve request','System','Company','Office information','Company structure','Company setup','Access roles','Role list','Add role','Edit role','Profile','Edit employee','Reset password','Add bank account','Edit bank account','Add contract','Edit contract','Change password','Add fixed salary','Edit fixed salary','Add monthly salary','Edit monthly salary','Add salary table','Salary table detail','Salary categories','Add category','Edit category','Salary formulas','Add formula','Edit formula','Detail'];
navLabels.forEach(k => { check('translation', `nav.${k}`, 'en'); check('translation', `nav.${k}`, 'vi'); });
// employeeDashboard dynamic greeting
['morning','afternoon','evening'].forEach(k => { check('employeeDashboard', `greeting.${k}`, 'en'); check('employeeDashboard', `greeting.${k}`, 'vi'); });
console.log(ok ? 'ALL DYNAMIC KEYS RESOLVE' : 'SOME DYNAMIC KEYS MISSING');
