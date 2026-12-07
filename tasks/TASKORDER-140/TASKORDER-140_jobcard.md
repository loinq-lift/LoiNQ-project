# TASKORDER-140: Thêm chức năng hủy đơn hàng

| Mục                | Nội dung                             |
| ------------------ | ------------------------------------ |
| Người thực hiện    | LoiNQ-Liftsoft                       |
| Người giao / duyệt | TrungHT                              |
| Branch             | `feature/TASKORDER-140-huy-don-hang` |
| Trạng thái         | active                               |

## Mục tiêu

Thêm chức năng hủy đơn hàng trong module order.

## Tiêu chí hoàn thành

- [ ] Có chức năng hủy đơn hàng trong module order
- [ ] Có test cho chức năng hủy đơn hàng

## Phạm vi được sửa (khớp với `TASKORDER-140_scope.json`)

| Đường dẫn              | Lý do                          |
| ---------------------- | ------------------------------ |
| `src/modules/order/**` | Module chứa chức năng đơn hàng |
| `tests/order/**`       | Test cho chức năng hủy đơn     |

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
