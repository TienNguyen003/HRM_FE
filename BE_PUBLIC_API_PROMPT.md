# PROMPT CHO BACKEND — Public Website / Career Portal API

> Copy toàn bộ nội dung bên dưới (từ dòng `## ROLE` trở đi) và gửi cho backend engineer / LLM backend.

---

## ROLE

Bạn là backend engineer của dự án HRM hiện tại (FE React tại `http://localhost:3000`, API Spring/Node tại `http://localhost:2003/api/`). Nhiệm vụ: **triển khai 7 endpoint public cho Career Portal** để Public Website (trang chủ, danh sách việc làm, chi tiết công việc, ứng tuyển) hoạt động với **dữ liệu thật từ database hiện tại**.

## CONTEXT BẮT BUỘC

- **Không tạo database mới, không tạo bảng mới, không tạo model trùng lặp.** Dùng lại entity/table đang có: Job/JobPosting, Candidate, Application, Employee, Feedback (nếu có).
- **Không yêu cầu JWT** trên các endpoint này. Đây là public surface, visitor/ứng viên truy cập ẩn danh. FE không gửi `Authorization` header khi gọi `/api/public/*`.
- **Chỉ trả dữ liệu đã được Recruiter công khai**: `published = true`, `status = Open`, chưa quá hạn (`deadline >= today`).
- Mọi ghi phải validate server-side.
- Response envelope: `{ "code": 303, "result": ... }` (FE cũng chấp nhận trả thẳng object/array). Lỗi: HTTP status + `{ "message": "..." }`.
- FE đã implement xong gọi API trong `src/services/publicApiService.js`. Bạn **không cần sửa FE**. Khi endpoint của bạn trả dữ liệu thành công, FE tự động dùng dữ liệu thật (hiện tại đang dùng dữ liệu demo fallback vì chưa có endpoint).

## BASE URL

`http://localhost:2003/api/public`

---

## DANH SÁCH ENDPOINT CẦN IMPLEMENT

### 1. `GET /api/public/jobs`

Danh sách công việc đang mở. Query params (optional):

| Param | Ý nghĩa |
|---|---|
| `search` | Từ khóa trong `title` / `description` |
| `department` | Phòng ban |
| `location` | Địa điểm |
| `type` | Hình thức: Full-time / Part-time / Contract / Internship |
| `experience` | Kinh nghiệm |
| `sort` | `newest` \| `deadline` \| `title` |
| `page` | Trang, 1-based, mặc định 1 |
| `pageSize` | Số bản ghi/trang, mặc định 6 |

Response:
```json
{
  "code": 303,
  "result": {
    "items": [
      {
        "id": "POS-1001",
        "slug": "senior-frontend-engineer",
        "title": "Senior Frontend Engineer",
        "department": "Engineering",
        "location": "Ho Chi Minh City",
        "type": "Full-time",
        "experience": "3-5 years",
        "salary": "25,000,000 - 35,000,000 VND",
        "deadline": "2026-12-31",
        "postedAt": "2026-11-10",
        "openings": 2,
        "status": "Open",
        "published": true,
        "featured": true,
        "description": "...",
        "responsibilities": ["..."],
        "requirements": ["..."],
        "benefits": ["..."]
      }
    ],
    "total": 12,
    "departments": ["Engineering", "Product & Design"],
    "locations": ["Ho Chi Minh City", "Remote"],
    "employmentTypes": ["Full-time", "Contract"],
    "experienceLevels": ["3-5 years", "Internship"]
  }
}
```

Ghi chú:
- `departments`, `locations`, `employmentTypes`, `experienceLevels` nên lấy **distinct từ các job đang mở** để FE render filter dropdown.
- FE có normalize: nếu field tên khác (`name`, `jobTitle`, `workplace`, `salaryRange`, `duties`, `perks`…) FE vẫn đọc được, nhưng trả đúng tên ở trên là tốt nhất.

### 2. `GET /api/public/jobs/featured?limit=6`

Trả mảng job `featured = true` AND đang mở, sort `postedAt` giảm dần. Shape item như trên.

Nếu DB chưa có cột `featured`: coi các job có `status = Open` và `postedAt` gần nhất là featured, hoặc thêm cột `featured` vào bảng Job hiện có (không tạo bảng mới).

### 3. `GET /api/public/jobs/{slug}`

Trả 1 job đang mở theo slug. **404** nếu: không tồn tại / chưa publish / đã đóng / hết hạn.

Slug là cột SEO lưu trên bảng Job. Nếu chưa có, sinh từ `title` (lowercase, thay ký tự không phải a-z0-9 bằng `-`, trim dấu `-`) và lưu lại khi Recruiter đăng tuyển. FE dùng slug trong URL `/careers/:slug` và `/apply/:slug`.

### 4. `GET /api/public/stats`

```json
{
  "code": 303,
  "result": {
    "openJobs": 12,
    "totalCandidates": 1284,
    "departments": 6,
    "locations": 4,
    "hiredThisYear": 96
  }
}
```
Tính từ bảng Job / Candidate / Application hiện tại. Không hardcode.

### 5. `GET /api/public/testimonials`

Trả mảng `{ "id": 1, "name": "...", "role": "...", "quote": "...", "initials": "..." }`.
Lấy từ bảng Feedback/Employee review hiện có nếu có; nếu không có trả `[]` (FE có nội dung mặc định).

### 6. `GET /api/public/applications`

Dùng để FE kiểm tra trùng hồ sơ trước khi submit. **Chỉ trả tối thiểu**:
```json
[{ "email": "a@example.com", "jobSlug": "senior-frontend-engineer", "jobId": "POS-1001" }]
```
**TUYỆT ĐỐI không trả** CV, số điện thoại, cover letter hay dữ liệu nhạy cảm khác qua endpoint public này.

### 7. `POST /api/public/applications` (multipart/form-data)

Form fields:

| Field | Bắt buộc | Kiểu |
|---|---|---|
| `jobSlug` | ✅ | string |
| `jobId` | ✅ | string |
| `fullName` | ✅ | string |
| `email` | ✅ | email hợp lệ |
| `phone` | ✅ | string |
| `currentPosition` | ✅ | string |
| `experienceYears` | ✅ | number |
| `coverLetter` | ❌ | string |
| `portfolioUrl` | ❌ | URL |
| `cv` | ✅ | PDF / DOC / DOCX, tối đa 10MB |

Behavior bắt buộc:

1. Re-validate job còn mở (dùng cùng logic với `GET /jobs/{slug}`). Nếu đóng → **404/400** với message rõ ràng.
2. **Chống trùng**: nếu đã tồn tại `email + jobId` → **409**:
```json
{ "code": "DUPLICATE_APPLICATION", "message": "Bạn đã ứng tuyển vào vị trí này. Vui lòng không gửi lại hồ sơ trùng." }
```
3. **Lưu CV bằng cơ chế lưu trữ hiện có của dự án** (`/api/files/upload` hoặc service lưu file đang dùng). Không lưu file vào thư mục mới, không tạo storage riêng.
4. **Tạo Candidate trong DB hiện tại**, liên kết với Job, `stage = "Applied"` (hoặc giá trị tương đương trong pipeline hiện tại). Hồ sơ phải hiện ngay trong Dashboard:
   - `/recruitment` (pipeline)
   - `/list-cv` (danh sách CV)
   - Recruiter tiếp tục đổi stage, chấm điểm, lên lịch phỏng vấn như quy trình cũ.
5. Trả:
```json
{ "code": 303, "result": { "id": "APP-...", "status": "Applied" } }
```

---

## VALIDATION & BẢO MẬT

- Validate server-side mọi field, không tin FE.
- Giới hạn kích thước upload 10MB, whitelist extension + MIME.
- Sanitize filename, không lưu path tuyệt đối.
- Rate-limit `POST /applications` theo IP/email (đơn giản cũng được) để tránh spam.
- Không trả thông tin cá nhân của ứng viên khác qua API public.
- CORS: cho phép origin FE (`http://localhost:3000` và production domain). Public endpoint không cần/gửi Authorization.

## TÍCH HỢP VỚI DASHBOARD (quan trọng nhất)

- Khi Recruiter đổi trạng thái Job sang **published/Open** trên Dashboard → job xuất hiện ngay trên Public Website (không cần sync thủ công, không cần job CRUD riêng).
- Khi Recruiter **đóng/ẩn** job hoặc hết hạn → FE không hiển thị và chặn ứng tuyển (BE cũng phải từ chối POST).
- Hồ sơ gửi từ Public phải là **cùng loại record** với hồ sơ Recruiter tạo/quản lý trong Dashboard. Không tạo bảng `public_applications` riêng.

## OUTPUT YÊU CẦU

1. Danh sách endpoint đã implement kèm sample request/response thật.
2. Mô tả entity/table nào được dùng lại (và cột nào cần thêm, nếu có — ví dụ `published`, `featured`, `slug`).
3. Xác nhận: hồ sơ ứng tuyển từ public hiển thị trong `/recruitment` và `/list-cv` trên Dashboard (kèm ảnh chụp/kết quả query).
4. Xác nhận: CV được lưu qua cơ chế lưu file hiện tại và Recruiter mở được file đó.
5. Chạy thử luồng: đăng job → publish → thấy trên FE public → ứng tuyển → thấy hồ sơ trong Dashboard → đổi stage thành công.

## GHI CHÚ CHO FE (không cần làm)

FE đã xong: `src/services/publicApiService.js`, routing, UI, validate form, fallback demo. Khi BE trả endpoint thành công, FE tự động dùng dữ liệu thật — **không sửa code FE**. Nếu BE trả 404/401/403 (chưa deploy), FE vẫn dùng demo để test UI.
