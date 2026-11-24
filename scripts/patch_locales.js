const fs = require('fs');

function load(p){ return JSON.parse(fs.readFileSync(p,'utf8')); }
function save(p,o){ fs.writeFileSync(p, JSON.stringify(o,null,4)+'\n','utf8'); }

// translation.json
for (const lang of ['en','vi']) {
  const p = `src/locales/${lang}/translation.json`;
  const o = load(p);
  const add = lang === 'en'
    ? { 'No data':'No data available', 'Personal information':'Personal information', 'Employment':'Employment', 'Access & permissions':'Access & permissions' }
    : { 'No data':'Không có dữ liệu', 'Personal information':'Thông tin cá nhân', 'Employment':'Công việc', 'Access & permissions':'Quyền truy cập' };
  Object.assign(o.common, add);
  // fix New/Add New parity
  if (lang === 'vi') {
    if (o.common['Add New']) { o.common['New'] = o.common['Add New']; delete o.common['Add New']; }
  } else {
    if (!o.common['New']) o.common['New'] = 'new';
  }
  save(p,o);
}

// employeeForm desc keys to en
const enForm = load('src/locales/en/employeeForm.json');
const viForm = load('src/locales/vi/employeeForm.json');
if (!enForm.sectionPersonalInformationDesc) enForm.sectionPersonalInformationDesc = viForm.sectionPersonalInformationDesc;
// but translate to English
enForm.sectionPersonalInformationDesc = 'Legal identity and primary contact.';
enForm.sectionEmploymentInformationDesc = 'Where the employee works and who they report to.';
enForm.sectionContactEmergencyDesc = 'Where the employee lives and who to contact in an emergency.';
save('src/locales/en/employeeForm.json', enForm);
console.log('done');
