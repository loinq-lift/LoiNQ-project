---
name: demo-task-update
description: Mở rộng hoặc thu hẹp phạm vi sửa code của một task đang làm, hoặc đổi người được giao (cập nhật {task_id}_scope.json). Dùng khi hook scope-guard từ chối sửa file mà việc sửa là cần thiết, hoặc khi người dùng nói "thêm quyền sửa", "mở rộng phạm vi", "cập nhật scope", "đổi người làm task".
---
# demo-task-update

Chỉ dùng khi **người dùng** yêu cầu hoặc đồng ý. AI không được tự gọi skill này để vượt rào sau khi bị từ chối.

Skill này sửa `*_scope.json`, là file LOCKED. CI chỉ cho **admin** (tài khoản nằm trong `adminUsers` của `scope.config.json`) đổi file này. Nếu người dùng không phải admin, hãy soạn sẵn nội dung thay đổi và đề nghị họ gửi cho Leader chạy skill, không tự commit.

## Đầu vào bắt buộc

1. `task_id` (mặc định lấy từ `.active-task`)
2. Loại thay đổi: thêm/bỏ đường dẫn (glob), hoặc đổi người được giao
3. Đường dẫn/glob cần thêm hoặc bỏ (nếu là thay đổi phạm vi)
4. **Lý do** (bắt buộc, ghi vào lịch sử và PR)
5. Nếu đường dẫn thuộc `shared_requires_approval` (vd `src/utils/date.ts`): **tên người duyệt** (Leader/chủ module) và xác nhận người đó đã đồng ý
6. Nếu đổi người được giao: **username GitHub** của người mới (đúng với tài khoản tạo PR, không phải tên hay email)

Ở các trường `by` và `approved_by`, dùng username GitHub để truy vết khớp với tài khoản thật.

## Các bước

1. Đọc `tasks/<task_id>/<task_id>_scope.json` hiện tại.
2. Đề xuất thay đổi tối thiểu (đúng file cần, không dùng glob rộng). Nếu thay đổi lớn hoặc không liên quan task, đề nghị tách PR riêng và dừng.
3. Áp dụng thay đổi:
   - **Mở rộng phạm vi:** thêm vào mảng `extra`:

     ```json
     { "path": "src/utils/date.ts", "reason": "...", "approved_by": "leader-github-username", "at": "YYYY-MM-DD" }
     ```

     `approved_by` bắt buộc với file dùng chung; thiếu thì check sẽ bỏ qua mục đó.
   - **Đổi người làm:** sửa trường `assignee` (một username, hoặc mảng username nếu nhiều người cùng làm). Giữ nguyên `owner` (tên hiển thị).
4. Thêm một dòng vào `history` (`version` tăng thêm 1 so với dòng trước, kèm `by`, `approved_by`, `change`, `reason`), cập nhật bảng trong `*_jobcard.md`.
5. Ghi file (hệ thống sẽ hỏi người dùng xác nhận). Nhắc người dùng: thay đổi `*_scope.json` nằm trong PR và CODEOWNERS yêu cầu Leader duyệt.
6. Chỉ sau khi file được ghi **và PR đã merge vào nhánh đích**, mới tiếp tục sửa file vừa được cấp quyền. CI đọc scope từ nhánh đích, nên scope mới chưa merge thì PR code của member vẫn bị chặn.

## Branch và quyền

- Đặt tên branch `scope-admin/<task_id>-<slug>` cho thay đổi này. Tên branch chỉ là quy ước để hook và pre-commit ở máy local chọn đúng chế độ.
- Quyền thật nằm ở CI: PR phải do tài khoản admin tạo (nằm trong `adminUsers`) và có Leader duyệt. Tự đặt tên branch `scope-admin/...` không cấp thêm quyền cho member.
- Member không tự commit được file này, nên cần nhờ Leader chạy skill.

## Thu hẹp phạm vi / đóng task

Xóa mục khỏi `allow`/`extra`, hoặc đặt `"status": "done"` khi task hoàn tất. Task không `active` thì mọi thay đổi code bị từ chối.
