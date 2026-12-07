---
name: demo-task-create
description: Tạo task mới cho dự án này (job card + file phạm vi {task_id}_scope.json + .active-task). Bắt buộc dùng skill này mỗi khi bắt đầu một task, thay cho việc gõ prompt tự do. Dùng khi người dùng nói "tạo task", "làm task mới", "bắt đầu task TASK-xxx".
---
# demo-task-create

Mục đích: mọi thay đổi code phải thuộc một task có phạm vi rõ ràng. Hook `scope-guard` sẽ từ chối sửa file nếu chưa có task hoặc file nằm ngoài `allow`.

## Đầu vào (hỏi lại nếu thiếu, không tự đoán)

1. `task_id` dạng `TASK-123`
2. Tiêu đề và mô tả ngắn
3. Người thực hiện (owner) và người duyệt (Leader)

## Các bước

1. Đọc cấu trúc repo (`src/`, `tests/`) và mô tả task, **đề xuất**:
   - `allow`: module chính + test liên quan, ở dạng glob (vd `src/modules/order/**`, `tests/order/**`)
   - `deny`: module nhạy cảm không liên quan (vd `src/modules/payment/**`)
   - `shared_requires_approval`: giữ mặc định `src/utils/**`, `package.json`, `.github/**`
2. **Hiển thị đề xuất và chờ người dùng xác nhận/chỉnh.** Không tự quyết phạm vi một mình. Phạm vi càng hẹp càng tốt.
3. Tạo thư mục `tasks/<task_id>/`, ghi `tasks/<task_id>/<task_id>_jobcard.md` theo `tasks/_template/jobcard.template.md`.
4. Ghi `tasks/<task_id>/<task_id>_scope.json` theo schema dưới. Hệ thống sẽ hỏi người dùng xác nhận khi ghi file này, đó là bước duyệt.
5. Ghi `.active-task` chứa đúng `<task_id>` (một dòng).
6. Gợi ý (không tự chạy nếu người dùng chưa đồng ý): `git switch -c feature/<task_id>-<slug>`. Task ID trên branch phải khớp `.active-task`.
7. Tóm tắt lại cho người dùng: phạm vi, vùng cấm, cách xin mở rộng (`demo-task-update`).

## Schema `scope.json`

```json
{
  "task_id": "TASK-123",
  "title": "Thêm nút Hủy đơn hàng",
  "owner": "an",
  "assignee": "<username GitHub của người làm>",
  "status": "active",
  "allow": ["src/modules/order/**", "tests/order/**"],
  "deny": ["src/modules/payment/**"],
  "shared_requires_approval": ["src/utils/**", "package.json", ".github/**"],
  "extra": [],
  "history": [
    { "version": 1, "at": "YYYY-MM-DD", "by": "<người yêu cầu>", "approved_by": "<leader>", "change": "khởi tạo", "reason": "" }
  ]
}
```

Quy tắc ưu tiên: `deny` > `allow`/`extra` > `shared_requires_approval` > ngoài phạm vi (từ chối).

## Branch

File phạm vi (`*_scope.json`) bị pre-commit và CI khóa với người thường. Việc tạo task chỉ commit được trên branch `scope-admin/<task_id>-<slug>`; branch này mở PR riêng để Leader duyệt và merge trước khi member bắt đầu làm.

## Không làm

- Không sửa file ngoài `tasks/<task_id>/` và `.active-task` trong skill này.
- Không đặt `allow` rộng như `src/**` hoặc `**`.
