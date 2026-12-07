# TASKLOGINFORM-150: Tạo form login

| Mục                | Nội dung                               |
| ------------------ | -------------------------------------- |
| Người thực hiện    | LoiNQ-Liftsoft                         |
| Người giao / duyệt | TrungHT                                |
| Branch             | `feature/TASKLOGINFORM-150-login-form` |
| Trạng thái         | active                                 |

## Mục tiêu

Tạo form login trong module auth.

## Tiêu chí hoàn thành

- [ ] Có form login trong module auth
- [ ] Có test cho form login

## Phạm vi được sửa (khớp với `TASKLOGINFORM-150_scope.json`)

| Đường dẫn             | Lý do                       |
| --------------------- | --------------------------- |
| `src/modules/auth/**` | Module chứa chức năng login |
| `tests/auth/**`       | Test cho form login         |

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
