# Sport E-commerce (Delta Sport)

Hệ thống thương mại điện tử bán đồ thể thao (Java 21 + Spring Boot 3.3.3 + PostgreSQL + Redis + React/Vite).

---

## 1. Tệp cấu hình môi trường (`.env`)

> **Link tải file `.env` (Backend & Frontend) trên Google Drive:** `https://drive.google.com/drive/folders/1iXTPa93_qW9YIPDRnA-k0Ds5gpxScgrt?usp=sharing`

Sau khi tải về, sửa tên và đặt đúng vị trí:
- Backend: `backend/.env` (tham khảo mẫu tại `backend/.env.example`)
- Frontend: `frontend/.env` (tham khảo mẫu tại `frontend/.env.example`)

---

## 2. Yêu cầu hệ thống

- **Java**: JDK 21+
- **Node.js**: 18+ (khuyến nghị 20 LTS)
- **PostgreSQL**: 13+ (hoặc dùng Neon PostgreSQL có sẵn trong `backend/.env`)
- **Redis**: 7+ (hoặc chạy qua Docker)
- **Docker & Docker Compose** *(tùy chọn, nếu chạy trọn bộ bằng container)*

---

## 3. Khởi tạo Cơ sở dữ liệu (PostgreSQL)

Nếu dùng PostgreSQL local mới hoàn toàn:
1. Tạo database tên `sport_ecommerce`.
2. Mở DBeaver hoặc `psql`, chạy script khởi tạo bảng tại:
   - `documents/database/create_db.sql`
   *(Lưu ý: Spring Boot cũng cấu hình `spring.jpa.hibernate.ddl-auto=update` nên có thể tự đồng bộ schema khi khởi động).*

---

## 4. Cách chạy dự án

### Cách A: Chạy thủ công

#### 4.1. Chạy Backend (Spring Boot)
```bash
cd backend
# Windows:
.\mvnw.cmd spring-boot:run
# macOS / Linux:
./mvnw spring-boot:run
```
- Backend chạy tại: `http://localhost:8080`
- **Swagger / OpenAPI UI**: `http://localhost:8080/swagger-ui/index.html`

#### 4.2. Chạy Frontend (React + Vite)
Mở terminal mới:
```bash
cd frontend
npm install
npm run dev
```
- Frontend chạy tại: `http://localhost:5173`

---

### Cách B: Chạy toàn bộ bằng Docker Compose

Yêu cầu đã có sẵn `backend/.env`:
```bash
docker compose up -d --build
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger-ui/index.html`

---

## 5. Tài liệu API & Kiểm thử

- **Swagger UI**: `http://localhost:8080/swagger-ui/index.html` (hỗ trợ nút **Authorize** để dán JWT Access Token).
- **Postman Collection**: Import file `documents/testing/Sport_Ecommerce.postman_collection.json` vào Postman (bao gồm cả các luồng thành công và các trường hợp lỗi `400`, `401`, `403`, `404`).
- **Chạy Unit/Integration Test Backend**:
  ```bash
  cd backend
  .\mvnw.cmd test
  ```

---

## 6. Cấu trúc thư mục chính

```text
Sport E-commerce/
├── backend/                  # Spring Boot 3.3.3 (Java 21) - REST API, Spring Security JWT, JPA
├── frontend/                 # React + Vite + Tailwind CSS
├── documents/
│   ├── database/             # create_db.sql & các file migration SQL
│   ├── testing/              # Postman collection & báo cáo kiểm thử
│   └── words/                # Tài liệu SRS, OOAD, Nhật ký sử dụng AI
├── docker-compose.yml        # Chạy Redis + Backend + Frontend
└── README.md
```
