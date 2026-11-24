# PROMPT CHO BACKEND: Gen toàn bộ API HRM để thay thế mock FE

> Copy toàn bộ nội dung file này làm prompt cho BE/LLM để generate code backend.

---

## ROLE

Bạn là backend engineer. Nhiệm vụ: implement REST API cho module HRM của frontend (React) tại base URL `http://localhost:2003/api/`, thay thế hoàn toàn mock service `mockHrmService` của FE. FE đã xóa mock và đang gọi các endpoint bên dưới qua `hrmApiService.js`. Bạn phải gen code backend (controller/service/repository/model) để các endpoint hoạt động, trả dữ liệu đúng shape để FE render không lỗi.

## CONTEXT KIẾN TRÚC

- FE base URL: `http://localhost:2003/api/` (xem `src/config/config.js`).
- HRM base path: `/hrm/*` (hoặc resource hiện có nếu đã có).
- Auth: `Authorization: Bearer <token>`. FE lấy token từ `localStorage.authorizationData`, gửi mọi request.
- Ingredient module (roles, users, bank, contracts, leave letters, checks, advances, salary, holidays, offices, structures, check-cv) ĐÃ ghép API tại base `/api/` với chuẩn response `{ code: 303, result: ..., page: { currentPage, totalItems, totalItemsPerPage } }`.
- HRM module (dashboard, employee, attendance, leave, organization, recruitment, performance, notifications, reports, benefits, leave-policies, shifts, onboarding, overtime, hr-requests, payroll-runs, salary) ĐANG dùng mock. Cần BE gen API thay thế.
- FE service: `src/services/hrmApiService.js` gọi `fetch(`${BASE}${path}`)` với `BASE = http://localhost:2003/api/hrm`. Trả `(data.result ?? data)`. Lỗi throw nếu `!res.ok`.

## YÊU CẦU CHUNG

1. Mọi endpoint HRM trả JSON. Khuyến nghị trả **thẳng object như mock** (FE dùng trực tiếp) HOẶC chuẩn `{ code: 303, result, page }`. Nếu dùng chuẩn cũ, FE cần adapter; để migrate nhanh nhất nên trả thẳng object mock shape.
2. Phân trang: `{ items, page, pageSize, total, totalPages, from, to, allItems }`.
3. Lỗi: HTTP status + message JSON `{ message }` (FE catch và show toast).
4. Auth middleware: validate Bearer token; nếu invalid trả 401.
5. Permissions: reuse cơ chế permission string như ingredient (`state.account.role.permissions`). Gợi ý permission:
   - Employee: `EMP_VIEW`, `EMP_ADD`, `EMP_EDIT`, `EMP_DELETE`
   - Attendance: `ATT_VIEW`, `ATT_CHECKIN`
   - Leave: `LEAVE_VIEW`, `LEAVE_CREATE`, `LEAVE_APPROVE`
   - Organization: `ORG_VIEW`
   - Recruitment: `REC_VIEW`, `REC_ADD`, `REC_EDIT`
   - Performance: `PERF_VIEW`, `PERF_ADD`
   - Notifications: `NOTI_VIEW`
6. "Today" nên dùng server date (FE đang hardcode `2026-09-25`).
7. Date format: FE dùng ISO `YYYY-MM-DD` và display `DD MMM YYYY`.

## DANH SÁCH ENDPOINT CẦN IMPLEMENT

Base: `http://localhost:2003/api/hrm`

### Metadata
- `GET /filter-options`
  - Response: `{ departments, locations, employmentTypes, employeeStatuses, positions, attendanceStatuses, leaveTypes, leaveStatuses, recruitmentStages, goalPriorities }`

### Employee
- `GET /employees?search&department&status&position&employmentType&location&sort&sortDirection&page&pageSize`
  - Response: `{ items, page, pageSize, total, totalPages, from, to, allItems, departments, positions, locations, employmentTypes }`
- `GET /employees/summary` → `{ total, active, onLeave, inactive, departments }`
- `GET /employees/:id` → employee + `{ attendance[], leave[], balance, documents[], activity[], directReports[] }`
- `POST /employees` body employee form payload → created employee
- `PUT /employees/:id` body partial → updated employee
- `DELETE /employees/:id` → deleted employee
- `GET /employees/check-id?id=` → boolean

Employee form payload:
```json
{
  "employeeId": "EMP-00124 (optional)",
  "firstName": "Nguyen",
  "lastName": "Van An",
  "email": "an.nguyen@northstar.io",
  "phone": "+84 090 123 4567",
  "dateOfBirth": "1994-06-12",
  "department": "Engineering",
  "position": "Senior Software Engineer",
  "manager": "Tran Thi Mai",
  "employmentType": "Full-time",
  "location": "Ho Chi Minh City",
  "joiningDate": "2022-03-14",
  "address": "45 Nguyen Hue, District 1, Ho Chi Minh City",
  "emergencyName": "Pham Thi Lan",
  "emergencyRelation": "Spouse",
  "emergencyPhone": "+84 090 888 7766"
}
```

### Organization
- `GET /organization/overview` → `{ departments: [{ name, manager, managerPosition, managerId, headcount, locations, members }], total, locations }`
- `GET /organization/departments/:name` → `{ name, manager, headcount, locations, positions, employmentTypes, statuses, averageTenureYears, attendanceToday, leavePending, leaveApprovedDays, members[] }`
- `GET /organization/chart` → `{ root: { id, name, position, department, manager, initials, reports[] }, total }`

### Attendance
- `GET /attendance?date&department&employeeId&status&sort&sortDirection&page&pageSize` → `{ items, page, pageSize, total, totalPages, from, to, allItems }`
- `GET /attendance/summary` → `{ date, present, late, absent, onLeave, remote, totalEmployees, statusBreakdown, lateEmployees[], departmentBreakdown[] }`
- `GET /attendance/calendar?month=YYYY-MM&department=` → `{ month, weekdays[], cells: [{ date, day, present, late, absent, onLeave, remote }] }`
- `POST /attendance/check-in` body `{ employeeId }` → updated record
- `POST /attendance/check-out` body `{ employeeId }` → updated record

### Leave
- `GET /leave/requests?search&status&type&page&pageSize` → paginated `{ items, page, pageSize, total, totalPages, from, to, allItems }`
- `GET /leave/summary` → `{ pending, approved, rejected, cancelled, onLeaveToday, byType[] }`
- `GET /leave/balances?employeeId=` → array balances
- `GET /leave/requests/:id` → leave request + `{ timeline[] }`
- `POST /leave/requests` body `{ employeeId, type, start, end, days, reason }` → created
- `PUT /leave/requests/:id/status` body `{ status, approver }` → updated

### Recruitment
- `GET /recruitment/overview` → `{ candidates[], positions[] }`
- `GET /recruitment/candidates/:id` → candidate + `{ interviews[] }`
- `PUT /recruitment/candidates/:id/stage` body `{ stage }` → updated candidate
- `POST /recruitment/interviews` body `{ candidateId, date, time, duration, mode, interviewer }` → created interview
- `POST /recruitment/positions` body `{ title, department, location, type, openings, description }` → created position
- `GET /recruitment/summary` → `{ openPositions, totalCandidates, interviewing, offers, hired, pipeline[], interviews[] }`

### Performance
- `GET /performance/overview` → `{ goals[], reviews[], feedback[], kpis[], employees[] }`
- `POST /performance/goals` body `{ title, owner, department, due, priority, metric, target }` → created goal
- `PUT /performance/goals/:id/progress` body `{ progress }` → updated goal
- `GET /performance/reviews/:id` → review

### Documents
- `POST /employees/:id/documents` body `{ name, type, size, expires }` → created document
- `DELETE /employees/:employeeId/documents/:documentId` → deleted document

### Notifications
- `GET /notifications` → array notifications
- `GET /notifications/unread-count` → number
- `PUT /notifications/:id/read` → notification
- `PUT /notifications/read-all` → array notifications

### Dashboard / Reports
- `GET /dashboard/overview` → `{ metrics, growth[], departmentDistribution[], attendanceBreakdown[], leaveStats[], hiringPipeline[], recentActivity[], upcomingLeave[] }`
- `GET /reports/overview` → `{ metrics, growth[], departmentDistribution[], locationDistribution[], employmentTypeDistribution[], statusDistribution[], attendanceBreakdown[], leaveStats[], hiringPipeline[], goalStatusDistribution[], reviewStatusDistribution[], kpiStatusDistribution[], lateByDepartment[] }`

### Benefits (chưa có)
- `GET /benefits` → array `{ id, name, type, provider, coverage, status }`
- `POST /benefits` body `{ name, type, provider, coverage, status }` → created

### Leave policies (chưa có)
- `GET /leave-policies` → array `{ id, leaveType, daysPerYear, carryOver, accrual, status }`
- `POST /leave-policies` body `{ leaveType, daysPerYear, carryOver, accrual, status }` → created

### Shifts (chưa có)
- `GET /shifts` → array `{ id, name, startTime, endTime, days, department, status }`
- `POST /shifts` body `{ name, startTime, endTime, days, department, status }` → created

### Onboarding (chưa có)
- `GET /onboarding?page&pageSize` → paginated `{ items, page, pageSize, total, totalPages, from, to }` (item: `{ id, employeeId, employeeName, task, owner, dueDate, status }`)
- `POST /onboarding` body `{ employeeId, task, owner, status, dueDate }` → created
- `PUT /onboarding/:id/status` body `{ status }` → updated

### Overtime (chưa có)
- `GET /overtime?search&status&employeeId&page&pageSize` → paginated (item: `{ id, employeeId, employeeName, department, date, startTime, endTime, hours, reason, status }`)
- `GET /overtime/summary` → `{ pending, approved, rejected, totalHours }`
- `POST /overtime` body `{ employeeId, date, startTime, endTime, hours, reason }` → created
- `PUT /overtime/:id/status` body `{ status, approver }` → updated

### HR Requests (chưa có)
- `GET /hr-requests?search&status&category&employeeId&page&pageSize` → paginated (item: `{ id, employeeId, employeeName, category, title, priority, status, submitted }`)
- `POST /hr-requests` body `{ employeeId, category, title, priority }` → created
- `PUT /hr-requests/:id/status` body `{ status }` → updated

### Payroll Runs (chưa có)
- `GET /payroll-runs?search&status&page&pageSize` → paginated (item: `{ id, month, department, totalAmount, status, createdAt }`)
- `POST /payroll-runs` body `{ month, department, totalAmount, status }` → created

### Salary (chưa có)

Categories:
- `GET /salary-categories?search&type&page&pageSize` → paginated (item: `{ id, name, symbol, salaryType }`)
- `POST /salary-categories` body `{ name, symbol, type }` → created
- `PUT /salary-categories/:id` body partial → updated
- `DELETE /salary-categories/:id` → deleted

Fixed salaries:
- `GET /fixed-salaries?search&employeeId&categoryId&page&pageSize` → paginated (item: `{ id, employeeId, employeeName, categoryId, categoryName, amount }`)
- `POST /fixed-salaries` body `{ employeeId, categoryId, amount }` → created
- `PUT /fixed-salaries/:id` body partial → updated
- `DELETE /fixed-salaries/:id` → deleted

Monthly salaries:
- `GET /monthly-salaries?search&employeeId&categoryId&month&page&pageSize` → paginated (item: `{ id, employeeId, employeeName, categoryId, categoryName, month, amount }`)
- `POST /monthly-salaries` body `{ employeeId, categoryId, month, amount }` → created
- `PUT /monthly-salaries/:id` body partial → updated
- `DELETE /monthly-salaries/:id` → deleted

Salary tables:
- `GET /salary-tables?page&pageSize` → paginated (item: `{ id, name, description, components[] }`)
- `GET /salary-tables/:id` → table + components
- `POST /salary-tables` body `{ name, description }` → created
- `PUT /salary-tables/:id` body partial → updated
- `DELETE /salary-tables/:id` → deleted

Salary formulas:
- `GET /salary-formulas?page&pageSize` → paginated (item: `{ id, name, expression, description }`)
- `POST /salary-formulas` body `{ name, expression, description }` → created
- `PUT /salary-formulas/:id` body partial → updated
- `DELETE /salary-formulas/:id` → deleted

## MIGRATION NOTES

1. BE implement các endpoint ở trên theo shape mock.
2. FE đã xóa mock và gọi các endpoint qua `hrmApiService.js` (79 method). Nếu BE trả đúng shape, UI hoạt động.
3. FE đang tự tính `timeline` cho leave; BE có thể trả sẵn.
4. Các giá trị date đang hardcode `2026-09-25` cho "today"; BE nên dùng server date.
5. Upload file thực cho documents: FE hiện gửi metadata; BE cần endpoint upload multipart và trả URL (có thể bổ sung sau).
6. Nếu BE giữ chuẩn `{ code, result }`, FE cần adapter nhỏ trong service layer.

## OUTPUT YÊU CẦU

Generate code backend (controller + service + repository + model/entity + DTO) cho tất cả endpoint trên, dùng stack backend hiện có (Spring Boot / Node / ...) tương thích với ingredient module. Bao gồm:
- Entity/model + repository cho Employee, Attendance, Leave, Organization, Recruitment, Performance, Notification, Benefit, LeavePolicy, Shift, Onboarding, Overtime, HrRequest, PayrollRun, SalaryCategory, FixedSalary, MonthlySalary, SalaryTable, SalaryFormula.
- Controller REST với path `/api/hrm/*`.
- Auth middleware validate Bearer token.
- Permission check theo permission string.
- Seed data demo (tương tự mock) để FE render được ngay.
- Error handling trả HTTP status + `{ message }`.

Kết thúc: cung cấp danh sách endpoint đã implement + sample request/response.