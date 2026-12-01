# Public Website API — đặc tả cho Backend

Public Website (trang chủ, tuyển dụng, ứng tuyển) dùng chung **database** và **business logic** với Dashboard.
Các endpoint bên dưới phải **không yêu cầu JWT** và chỉ trả dữ liệu đã được Recruiter công khai.

Base URL: `http://localhost:2003/api/public`

Quy ước chung:
- Response thành công: `{ "code": 303, "result": ... }` hoặc trả thẳng object/array. FE hỗ trợ cả hai.
- Lỗi: HTTP status + `{ "message": "..." }`.
- Chỉ trả job có `published = true`, `status = Open` và `deadline >= hôm nay`.
- Mọi thao tác ghi phải validate server-side (email, file CV, trùng hồ sơ).

---

## 1. `GET /api/public/jobs`
Trả danh sách công việc đang mở. Query params (đều optional):

| Param | Ý nghĩa |
|---|---|
| `search` | Từ khóa trong tên vị trí / mô tả |
| `department` | Phòng ban |
| `location` | Địa điểm |
| `type` | Hình thức (Full-time, Part-time, Contract, Internship) |
| `experience` | Kinh nghiệm |
| `sort` | `newest` \| `deadline` \| `title` |
| `page`, `pageSize` | Phân trang (1-based) |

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

## 2. `GET /api/public/jobs/featured?limit=6`
Trả mảng job có `featured = true` (đang mở), sắp theo `postedAt` giảm dần. Shape như item ở trên.

## 3. `GET /api/public/jobs/{slug}`
Trả 1 job. **404** nếu job không tồn tại, chưa công khai, đã đóng hoặc hết hạn.
Slug là cột SEO riêng trên bảng Job; nếu chưa có cột, sinh slug từ `title` và lưu lại khi đăng tuyển.

## 4. `GET /api/public/stats`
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
Tất cả số liệu được tính từ bảng Job / Candidate / Application hiện có. Không tạo bảng mới.

## 5. `GET /api/public/testimonials`
Trả mảng `{ id, name, role, quote, initials }`. Có thể lấy từ bảng Employee/Feedback hiện có; nếu chưa có thì trả `[]` (FE sẽ dùng nội dung mặc định).

## 6. `GET /api/public/applications`
Dùng cho kiểm tra trùng hồ sơ. Nên trả tối thiểu `[{ email, jobSlug, jobId }]`.
**Không được trả CV, số điện thoại hay dữ liệu nhạy cảm khác** ở endpoint public.

## 7. `POST /api/public/applications` (multipart/form-data)
Form fields:

| Field | Bắt buộc | Kiểu |
|---|---|---|
| `jobSlug` | ✅ | string |
| `jobId` | ✅ | string |
| `fullName` | ✅ | string |
| `email` | ✅ | email |
| `phone` | ✅ | string |
| `currentPosition` | ✅ | string |
| `experienceYears` | ✅ | number |
| `coverLetter` | ❌ | string |
| `portfolioUrl` | ❌ | URL |
| `cv` | ✅ | file PDF/DOC/DOCX, tối đa 10MB |

Behavior bắt buộc:
1. Kiểm tra job còn mở (chính là kiểm tra tại `GET /jobs/{slug}`).
2. Kiểm tra trùng: `email + jobId` đã tồn tại → **409** `{ "code": "DUPLICATE_APPLICATION", "message": "Bạn đã ứng tuyển vào vị trí này..." }`.
3. Lưu file CV bằng **cơ chế lưu trữ hiện có** (`/api/files/upload` / service lưu file của dự án), lưu đường dẫn vào bảng Candidate/Application.
4. Tạo **Candidate** trong DB hiện tại với `stage = "Applied"` và liên kết tới Job. Recruiter thấy ngay trong `/recruitment` và `/list-cv`.
5. Trả `{ "code": 303, "result": { "id": "APP-...", "status": "Applied" } }`.

---

## Ghi chú tích hợp

- FE gọi qua `src/services/publicApiService.js`. Khi endpoint trả 404/401/403 (BE chưa triển khai), FE tự dùng dữ liệu demo và lưu application vào `localStorage` để luồng ứng tuyển vẫn test được. Khi BE triển khai xong, FE tự động dùng dữ liệu thật **không cần sửa code FE**.
- Không được tạo database mới, model trùng lặp hay API riêng cho Public Website. Chỉ mở thêm lớp controller public read/write trên entity hiện có.
- CORS: cho phép origin của FE; các endpoint public không gửi/không yêu cầu Authorization header.
