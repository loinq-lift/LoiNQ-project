# TASKLINT-160: Sửa cú pháp ruff.toml để ruff chạy lại

| Mục                | Nội dung                             |
| ------------------ | ------------------------------------ |
| Người thực hiện    | LoiNQ-Liftsoft                       |
| Người giao / duyệt | TrungHT                              |
| Branch             | `feature/TASKLINT-160-fix-ruff-toml` |
| Trạng thái         | active                               |

## Mục tiêu

Sửa `ruff.toml` để ruff đọc được cấu hình: đổi `[tool.ruff.lint]` thành `[lint]`
và bỏ phần thừa. Lỗi hiện tại làm hook ruff và check pre-commit trên CI đỏ với mọi PR.

## Tiêu chí hoàn thành

- [ ] `ruff check .` và `ruff format --check .` chạy được, không báo `unknown field tool`
- [ ] Check `pre-commit` trên CI xanh

## Phạm vi được sửa (khớp với `TASKLINT-160_scope.json`)

| Đường dẫn   | Lý do                             |
| ----------- | --------------------------------- |
| `ruff.toml` | File cấu hình ruff bị sai cú pháp |

## Vùng cấm

| Đường dẫn                | Lý do                                 |
| ------------------------ | ------------------------------------- |
| `src/modules/payment/**` | Module nhạy cảm, không liên quan task |

## File dùng chung (cần người duyệt mới được sửa)

- `src/utils/**`, `package.json`, `.github/**`

## Lịch sử thay đổi phạm vi

| Version | Ngày       | Người yêu cầu  | Người duyệt | Thay đổi | Lý do |
| ------- | ---------- | -------------- | ----------- | -------- | ----- |
| 1       | 2026-12-07 | LoiNQ-Liftsoft | TrungHT     | khởi tạo |       |
