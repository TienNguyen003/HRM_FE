# HRM FE → BE API Prompt

Tài liệu này tổng hợp các tính năng frontend (FE) **chưa được ghép API** và các tính năng **có thể bổ sung**, để Backend (BE) implement/hoàn thiện API tương ứng.

## 1. Tổng quan kiến trúc FE

FE có 2 nhóm tính năng:

1. **Nhóm đã ghép API (ingredient module)**
   - Ví dụ: roles, users, bank accounts, contracts, leave letters, checks, advances, salary, holidays, offices, structures, check-cv.
   - Đã gọi API thực tại `BASE_URL = http://localhost:2003/api/` (xem `src/config/config.js`).
   - Chuẩn response đang dùng: `{ code: 303, result: ..., page: { currentPage, totalItems, totalItemsPerPage } }`.

2. **Nhóm chưa ghép API (hrm module)**
   - Vị trí: `src/component/hrm/*` + `src/services/mockHrmService.js`.
   - Đang dùng mock in-memory (`mockHrmService`), **chưa gọi BE**.
   - Bao gồm: Dashboard, Employee directory/profile, Attendance, Leave management, Organization, Recruitment, Performance, Notifications.

> Mục tiêu: BE cung cấp API cho toàn bộ nhóm hrm để thay thế `mockHrmService`.

## 2. Quy ước API đề xuất

Để FE migrate nhanh nhất, BE nên:

- Base path đề xuất: `/hrm/*` (hoặc giữ resource hiện có nếu đã có).
- Auth: `Authorization: Bearer <token>` (giống ingredient).
- Response **khuyến nghị trả thẳng object như mock** (để FE dùng trực tiếp), hoặc nếu giữ chuẩn `{ code, result, page }` thì FE sẽ cần adapter.
  - Nếu giữ chuẩn cũ: FE mong đợi `data.result` và `data.page`.
- Phân trang: `{ items, page, pageSize, total, totalPages, from, to, allItems }` (mock đang trả).
- Lỗi: trả HTTP status + message; FE đang catch và show toast.

### Quyền (permissions) gợi ý

HRM module nên reuse cơ chế permission string như ingredient (`state.account.role.permissions`). Gợi ý permission:

- Employee: `EMP_VIEW`, `EMP_ADD`, `EMP_EDIT`, `EMP_DELETE`
- Attendance: `ATT_VIEW`, `ATT_CHECKIN`
- Leave: `LEAVE_VIEW`, `LEAVE_CREATE`, `LEAVE_APPROVE`
- Organization: `ORG_VIEW`
## 3. Danh sách API cần implement (mapping từ mockHrmService)

### 3.1 Metadata

| FE method | Method | Endpoint | Response |
|---|---|---|---|
| `getFilterOptions` | GET | `/hrm/filter-options` | `{ departments, locations, employmentTypes, employeeStatuses, attendanceStatuses, leaveTypes, leaveStatuses, recruitmentStages, goalPriorities }` |

### 3.2 Employee

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `getEmployeeDirectory` | GET | `/hrm/employees` | `search, department, status, position, employmentType, location, sort, sortDirection, page, pageSize` | `{ items, page, pageSize, total, totalPages, from, to, allItems, departments, positions, locations, employmentTypes }` |
| `getEmployeeSummary` | GET | `/hrm/employees/summary` | - | `{ total, active, onLeave, inactive, departments }` |
| `getEmployeeById` | GET | `/hrm/employees/:id` | - | employee + `{ attendance[], leave[], balance, documents[], activity[], directReports[] }` |
| `createEmployee` | POST | `/hrm/employees` | employee form payload | created employee |
| `updateEmployee` | PUT | `/hrm/employees/:id` | partial employee payload | updated employee |
| `deleteEmployee` | DELETE | `/hrm/employees/:id` | - | deleted employee |
| `isEmployeeIdAvailable` | GET | `/hrm/employees/check-id` | `id` | `boolean` |

**Employee form payload (FE gửi):**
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

### 3.3 Organization

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `getOrganizationOverview` | GET | `/hrm/organization/overview` | - | `{ departments: [{ name, manager, managerPosition, managerId, headcount, locations, members }], total, locations }` |
| `getDepartmentDetail` | GET | `/hrm/organization/departments/:name` | - | `{ name, manager, headcount, locations, positions, employmentTypes, statuses, averageTenureYears, attendanceToday, leavePending, leaveApprovedDays, members[] }` |
| `getOrganizationChart` | GET | `/hrm/organization/chart` | - | `{ root: { id, name, position, department, manager, initials, reports[] }, total }` |

- Recruitment: `REC_VIEW`, `REC_ADD`, `REC_EDIT`
- Performance: `PERF_VIEW`, `PERF_ADD`
- Notifications: `NOTI_VIEW`
### 3.4 Attendance

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `getAttendanceRecords` | GET | `/hrm/attendance` | `date, department, employeeId, status, sort, sortDirection, page, pageSize` | `{ items, page, pageSize, total, totalPages, from, to, allItems }` |
| `getAttendanceSummary` | GET | `/hrm/attendance/summary` | - | `{ date, present, late, absent, onLeave, remote, totalEmployees, statusBreakdown }` |
| `getAttendanceCalendar` | GET | `/hrm/attendance/calendar` | `month (YYYY-MM), department` | `{ weekdays[], cells: [{ date, day, present, late, absent, onLeave, remote }] }` |
| `checkIn` | POST | `/hrm/attendance/check-in` | `{ employeeId }` | updated record |
| `checkOut` | POST | `/hrm/attendance/check-out` | `{ employeeId }` | updated record |

### 3.5 Leave management

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `getLeaveRequests` | GET | `/hrm/leave/requests` | `search, status, type, page, pageSize` | paginated `{ items, ... }` |
| `getLeaveSummary` | GET | `/hrm/leave/summary` | - | `{ pending, approved, rejected, cancelled, onLeaveToday, byType[] }` |
| `getLeaveBalances` | GET | `/hrm/leave/balances` | `employeeId (optional)` | array balances |
| `getLeaveById` | GET | `/hrm/leave/requests/:id` | - | leave request + `timeline[]` |
| `createLeaveRequest` | POST | `/hrm/leave/requests` | `{ employeeId, type, start, end, days, reason }` | created leave request |
| `updateLeaveStatus` | PUT | `/hrm/leave/requests/:id/status` | `{ status, approver }` | updated leave request |

### 3.6 Recruitment

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `getRecruitmentOverview` | GET | `/hrm/recruitment/overview` | - | `{ candidates[], positions[] }` |
| `getCandidateById` | GET | `/hrm/recruitment/candidates/:id` | - | candidate + `interviews[]` |
| `updateCandidateStage` | PUT | `/hrm/recruitment/candidates/:id/stage` | `{ stage }` | updated candidate |
| `scheduleInterview` | POST | `/hrm/recruitment/interviews` | `{ candidateId, date, time, duration, mode, interviewer }` | created interview |
| `createPosition` | POST | `/hrm/recruitment/positions` | `{ title, department, location, type, openings, description }` | created position |
| `getRecruitmentSummary` | GET | `/hrm/recruitment/summary` | - | `{ openPositions, totalCandidates, interviewing, offers, hired, pipeline[], interviews[] }` |

### 3.7 Performance

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `getPerformanceOverview` | GET | `/hrm/performance/overview` | - | `{ goals[], reviews[], feedback[], kpis[], employees[] }` |
| `createGoal` | POST | `/hrm/performance/goals` | `{ title, owner, department, due, priority, metric, target }` | created goal |
| `updateGoalProgress` | PUT | `/hrm/performance/goals/:id/progress` | `{ progress }` | updated goal |
| `getReviewById` | GET | `/hrm/performance/reviews/:id` | - | review |

### 3.8 Documents

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `addEmployeeDocument` | POST | `/hrm/employees/:id/documents` | `{ name, type, size, expires }` | created document |
| `removeEmployeeDocument` | DELETE | `/hrm/employees/:employeeId/documents/:documentId` | - | deleted document |


### 3.11 Reports & analytics (mới)

| FE method | Method | Endpoint | Response |
|---|---|---|---|
| `getReportsOverview` | GET | `/hrm/reports/overview` | `{ metrics, growth[], departmentDistribution[], locationDistribution[], employmentTypeDistribution[], statusDistribution[], attendanceBreakdown[], leaveStats[], hiringPipeline[], goalStatusDistribution[], reviewStatusDistribution[], kpiStatusDistribution[], lateByDepartment[] }` |

## 7. Tính năng mới đã thêm ở FE (ra dáng HRM)

- **Trang Reports & analytics** (`/reports`, menu Overview): dashboard báo cáo tổng hợp headcount, vị trí, loại hợp đồng, attendance, leave, hiring pipeline, performance goals/reviews/KPI, late arrivals.  
- Dùng mock service `getReportsOverview`; BE cần implement endpoint tương ứng.  
- Route + navigation + breadcrumb đã đăng ký.

### 3.9 Notifications

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `getNotifications` | GET | `/hrm/notifications` | - | array notifications |
| `getUnreadNotificationCount` | GET | `/hrm/notifications/unread-count` | - | number |
| `markNotificationRead` | PUT | `/hrm/notifications/:id/read` | - | notification |
| `markAllNotificationsRead` | PUT | `/hrm/notifications/read-all` | - | array notifications |

### 3.10 Dashboard

| FE method | Method | Endpoint | Query/Body | Response |
|---|---|---|---|---|
| `getDashboardOverview` | GET | `/hrm/dashboard/overview` | - | `{ metrics, growth[], departmentDistribution[], attendanceBreakdown[], leaveStats[], hiringPipeline[], recentActivity[], upcomingLeave[] }` |

## 4. Chức năng có thể bổ sung (FE đã/sẽ làm + BE cần hỗ trợ)

### 4.1 Đã có thể làm ngay ở FE (không cần BE)

- **Export Excel** cho Employee directory (FE đã có util `src/component/layout/excel/excel.js`).
  → Có thể thêm button xuất danh sách nhân viên hiện tại ra file xlsx.
- **Refresh/Polling** unread notification count ở Shell.
- **Client-side filtering/sorting** đã có, BE chỉ cần trả dữ liệu.

### 4.2 Nên bổ sung ở BE (và FE sẽ dùng)

1. **Phân quyền theo permission** cho từng endpoint HRM (giống ingredient).
2. **Upload file thực** cho documents (hiện FE chỉ gửi metadata name/type/size; BE cần endpoint upload multipart và trả URL).
3. **Realtime notifications** qua WebSocket (BE push event; FE đã có `WebSocketService`).
4. **Audit log/Activity** persistence (FE đang mock activityLog).
5. **Export server-side** cho dữ liệu lớn (employee, attendance, leave) trả file.
6. **Soft delete / restore employee** (hiện delete là hard delete mock).
7. **Review completion flow** (BE cần API submit review score/strengths/improvements; FE hiện chỉ xem).
8. **KPI CRUD** (hiện chỉ read).
9. **Candidate CRUD** (hiện chỉ move stage + schedule interview + create position).
10. **Leave balance auto-calculation** theo policy (mock đang cộng pending/used đơn giản).

## 5. Migration plan gợi ý

1. BE implement các endpoint ở mục 3 theo shape mock.
2. FE thay import `mockHrmService` bằng `hrmApiService` gọi fetch (pattern ingredient).
3. Giữ mock service cho demo/tests (`mockHrmService.test.js`).
4. Bật feature flag/env để chuyển mock ↔ API.

## 6. Ghi chú

- FE hiện tại dùng mock delay để test loading state; BE không cần delay.
- Các giá trị date đang hardcode `2026-09-25` cho "today"; BE nên dùng server date.
- FE đang tự tính `timeline` cho leave; BE có thể trả sẵn.
- Nếu BE giữ chuẩn `{ code, result }`, FE sẽ cần adapter nhỏ trong service layer.
