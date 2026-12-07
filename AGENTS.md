# Quy tắc làm việc theo task

> Codex đọc file này (AGENTS.md) nhưng đây chỉ là chỉ dẫn mềm. Chốt chặn thật là pre-commit + CI.

- Mọi thay đổi code phải thuộc một task. Bắt đầu task bằng skill `demo-task-create`, không gõ prompt tự do.
- Chỉ sửa file trong `allow` của `tasks/<task_id>/<task_id>_scope.json`. Hook `scope-guard` sẽ chặn phần còn lại.
- Bị chặn thì DỪNG, báo người dùng và đề nghị `demo-task-update`. Không lách bằng terminal, script hay công cụ khác.
- Trước khi báo hoàn thành hay commit, chạy `npm run verify` và sửa mọi lỗi nó báo. Không dùng `// verify-ignore` để qua mặt trừ khi người dùng đồng ý và có lý do.
- Không tự "đồng bộ" hay refactor file ngoài yêu cầu, kể cả khi thấy code chưa đẹp.
- Không sửa `.claude/**`, `scripts/scope/**`, `scripts/verify/**`, `.githooks/**`, `scope.config.json`.
- Khi người dùng đặt câu hỏi (không phải giao việc), dùng skill `demo-answer-focus`: trả lời đúng điều được hỏi, không lạc đề, không đổi câu hỏi, không tự sửa file.
