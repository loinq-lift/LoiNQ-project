# TASKLOGIN-130: Thêm nút login

| Mục                | Nội dung                                 |
| ------------------ | ---------------------------------------- |
| Người thực hiện    | LoiNQ-Liftsoft                           |
| Người giao / duyệt | TrungHT                                  |
| Branch             | `feature/TASKLOGIN-130-add-login-button` |
| Trạng thái         | active                                   |

## Mục tiêu

Thêm nút login.

## Tiêu chí hoàn thành

- [ ] Có nút login trong module auth

## Phạm vi được sửa (khớp với `TASKLOGIN-130_scope.json`)

| Đường dẫn             | Lý do                       |
| --------------------- | --------------------------- |
| `src/modules/auth/**` | Module chứa chức năng login |
| `tests/auth/**`       | Test cho nút login          |

## Vùng cấm

| Đường dẫn                | Lý do                                 |
| ------------------------ | ------------------------------------- |
| `src/modules/payment/**` | Module nhạy cảm, không liên quan task |

## File dùng chung (cần người duyệt mới được sửa)

- `src/utils/**`, `package.json`, `.github/**`

## Lịch sử thay đổi phạm vi

| Version | Ngày       | Người yêu cầu  | Người duyệt | Thay đổi                                           | Lý do                                                           |
| ------- | ---------- | -------------- | ----------- | -------------------------------------------------- | --------------------------------------------------------------- |
| 1       | 2026-12-07 | LoiNQ-Liftsoft | TrungHT     | khởi tạo                                           |                                                                 |
| 2       | 2026-12-07 | LoiNQ-Liftsoft | TrungHT     | thêm `src/modules/ruff-test/bad_code.py` vào extra | Sửa 3 lỗi ruff (S602, F841 x2) để check pre-commit trên CI pass |
