# TASKVERIFY-120: Verify code trước khi commit

| Mục | Nội dung |
|---|---|
| Người thực hiện | LoiNQ (GitHub: LoiNQ-Liftsoft) |
| Người giao / duyệt | TrungHT |
| Branch | `feature/TASKVERIFY-120-verify-code` |
| Trạng thái | active |

## Mục tiêu
Verify code trước khi commit.

## Tiêu chí hoàn thành
- [ ] Code trong phạm vi được verify trước khi commit

## Phạm vi được sửa (khớp với `TASKVERIFY-120_scope.json`)
| Đường dẫn | Lý do |
|---|---|
| `src/modules/auth/**` | Module cần verify |
| `tests/verify/**` | Test cho phần verify |

## Vùng cấm
| Đường dẫn | Lý do |
|---|---|
| `src/modules/payment/**` | Module nhạy cảm, không liên quan task |

## File dùng chung (cần người duyệt mới được sửa)
- `src/utils/**`, `package.json`, `.github/**`

## Lịch sử thay đổi phạm vi
| Version | Ngày | Người yêu cầu | Người duyệt | Thay đổi | Lý do |
|---|---|---|---|---|---|
| 1 | 2026-12-02 | LoiNQ | TrungHT | khởi tạo | |
