# scope-demo

Dự án mẫu để giới hạn mỗi task chỉ được sửa một số file nhất định, áp dụng cho cả người lẫn AI (Claude, Codex).

## Cách hoạt động

Mỗi task có một file phạm vi ghi rõ được sửa gì, cấm sửa gì. Hook của Claude, pre-commit và CI đều đọc file này qua cùng một đoạn code (`scripts/scope/lib.js`), nên kết quả luôn giống nhau.

```
tasks/TASK-123/TASK-123_scope.json     máy đọc
tasks/TASK-123/TASK-123_jobcard.md     người đọc

Claude sửa file   -> hook chặn ngay (Task 2)
git commit        -> pre-commit chặn commit (Task 3)
mở PR             -> CI fail, không merge được (Task 3)
```

Task lấy từ tên branch, ví dụ `feature/TASK-123-huy-don-hang` ra `TASK-123`. Không xác định được task thì mọi thay đổi bị từ chối.

### File phạm vi

```json
{
  "task_id": "TASK-123",
  "status": "active",
  "allow": ["src/modules/order/**", "tests/order/**"],
  "deny": ["src/modules/payment/**"],
  "shared_requires_approval": ["src/utils/**", "package.json"],
  "extra": []
}
```

Một file được xét theo thứ tự: `deny` (cấm) rồi đến `allow` và `extra` (cho phép), rồi đến `shared_requires_approval` (cần người duyệt). File không khớp luật nào thì bị từ chối.

### Ba chỗ kiểm tra

- **Hook của Claude** (`.claude/hooks/scope-guard.js`): chạy trước khi Claude sửa file hoặc chạy lệnh terminal, và chạy lại khi Claude kết thúc lượt để đối chiếu `git status`. Vi phạm thì Claude nhận lý do và được bảo dừng lại.
- **pre-commit** (`.githooks/pre-commit`): chặn commit nếu trong các file đã stage có file sửa, thêm hoặc xóa ngoài phạm vi, hoặc có file khóa (xem bên dưới). Chỉ `git commit --no-verify` mới bỏ qua được, và CI vẫn kiểm tra lại.
- **CI** (`.github/workflows/scope-check.yml`): kiểm tra toàn bộ thay đổi của PR. Vi phạm thì fail, và nếu đặt làm required check thì PR không merge được.

Mức xử lý phụ thuộc nhánh, cấu hình trong `scope.config.json`: `main` và `staging` là strict, `develop`, `feature/*` và `scope-admin/*` là enforce, nhánh khác chỉ cảnh báo. Với CI, mode lấy theo nhánh đích của PR.

### File khóa

Một số file dùng để lách luật nếu sửa được: hook, script kiểm tra, config, workflow, CODEOWNERS, `CLAUDE.md`, `AGENTS.md` (khai báo trong `protected`) và mọi `*_scope.json` (khai báo trong `adminOnly`). Người thường không được sửa, thêm hay xóa các file này, và bị chặn ở **mọi mode**, kể cả nhánh chỉ cảnh báo. Chỉ branch admin (`scope-admin/*`) mới được đổi, và PR vẫn cần Leader duyệt qua CODEOWNERS. Trên branch admin, file thường vẫn phải đúng phạm vi của task.

## Dùng thế nào

Tạo task: Leader tạo branch `scope-admin/TASK-124-ten-task`, gọi skill `demo-task-create` trên đó. Skill đề xuất phạm vi, Leader xác nhận, rồi nó ghi job card, file phạm vi và `.active-task`. Commit và mở PR riêng, Leader merge xong thì member mới lấy về làm. Không dùng Claude thì copy một thư mục task cũ và sửa tay.

Cần sửa thêm file ngoài phạm vi: member nhờ Leader, Leader dùng `demo-task-update` trên branch `scope-admin/...`, nêu lý do. File dùng chung (như `src/utils/date.ts`) cần ghi thêm người duyệt, nếu không sẽ bị bỏ qua. Member không tự commit được file phạm vi vì pre-commit chặn.

Hỏi đáp: skill `demo-answer-focus` yêu cầu Claude trả lời đúng điều được hỏi, câu đầu là câu trả lời, không lạc đề, không tự sửa file khi chỉ được hỏi. Đây là chỉ dẫn mềm, không có hook ép buộc.

Thử trên máy:

```bash
git config core.hooksPath .githooks
npm run test:scope
npm run test:verify
node scripts/scope/check-scope.js --base main --target-branch develop
```

Pre-commit chỉ xét file đã `git add`. Không có file nào stage thì không có gì để kiểm tra.

## Verify trước khi commit

Ngoài kiểm tra phạm vi, mỗi commit và PR còn được verify về **coding convention, security, performance** bằng `scripts/verify/verify.js`. Script dùng chung lõi với scope-check (`scripts/scope/lib.js`): Task ID và mode theo branch đều đọc từ `scope.config.json`.

```
git commit (pre-commit)   -> verify file đã stage
git commit (commit-msg)   -> verify commit message
mở PR                     -> CI (verify.yml) verify toàn bộ diff, chạy script từ nhánh đích
```

Chỉ quét **dòng thêm mới** trong diff, nên code cũ không làm fail commit của người khác.

| Nhóm | Ví dụ rule |
|---|---|
| Convention | tên branch `<prefix>/<TASK-ID>-<slug>`, commit `<type>(<scope>): <TASK-ID> <mô tả>`, không chữ ký AI, không `#số`, ESLint/Prettier/tsc (nếu dự án có cài), `console.log`, `debugger`, `.only`, TODO không có Task ID, `any`, file > 500 dòng |
| Security | secret hard-code, token/JWT/private key, file `.env`/`.pem`, `eval`, SQL/command injection, log mật khẩu/token, XSS, tắt TLS, md5/sha1, `npm audit` khi đổi dependency |
| Performance | `await` trong vòng lặp, `forEach(async)`, I/O đồng bộ, `SELECT *`, deep clone bằng JSON, import cả lodash/moment, regex ReDoS, file > 1MB, ảnh > 500KB |

Mức xử lý theo mode của branch đích (cùng mode với scope-check): `strict` thì lỗi và cảnh báo đều chặn, không cho `verify-ignore`, chạy thêm tsc; `enforce` thì lỗi chặn, cảnh báo chỉ hiện; `warn` thì chỉ báo cáo. Riêng rule `security.*` ở mức lỗi **luôn chặn ở mọi mode** và không bỏ qua được bằng `verify-ignore`. Ở mode `enforce`, cảnh báo cố ý giữ lại thì ghi `// verify-ignore <rule-id>` cuối dòng. Chỉnh ngưỡng và mức độ từng rule trong `scripts/verify/verify.config.json` (`severity`, `limits`).

```bash
npm run verify          # verify file đã stage
npm run test:verify     # test của chính bộ verify
```

`scripts/verify/**` nằm trong `protected` nên cũng là file khóa: chỉ branch admin mới đổi được.

## Chưa làm được

- Hook không biết người dùng là ai. `owner` và `approved_by` chỉ là chữ ghi trong file. Muốn xác minh người thật phải dựa vào tài khoản và review trên GitHub.
- Hook không chặn triệt để lệnh terminal. Nó đoán các lệnh ghi file thông dụng, phần còn lại dựa vào bước đối chiếu cuối lượt và CI.
- Pre-commit chạy trên máy member nên `git commit --no-verify`, xóa file hook trên máy hoặc đổi `core.hooksPath` đều bỏ qua được. CI là chốt cuối.
- CI đang chạy script và đọc config ngay trong PR. Muốn chống người sửa chính các file đó thì CI phải lấy chúng từ nhánh đích, và phải bật Require review from Code Owners.
- Branch admin chỉ là quy ước tên. Ai đặt tên branch `scope-admin/...` cũng qua được bước kiểm tra này, nên phải dựa vào CODEOWNERS để Leader duyệt.
- Chưa kiểm tra hook có áp dụng cho subagent và tool MCP không, và chưa xác minh Codex có hook tương tự. Với Codex đang dựa vào `AGENTS.md`, pre-commit và CI.
- Verify dựa trên regex theo từng dòng, không phân tích cú pháp (AST), nên có thể bỏ sót hoặc báo nhầm; các rule `await trong vòng lặp`, `regex ReDoS` chỉ là đoán. ESLint/Prettier/tsc chỉ chạy khi dự án đã cài; thiếu thì báo "bỏ qua" và CI cũng không chạy hộ (workflow chưa `npm ci`).
- Chưa có cách đóng task. Task để `done` hiện bị coi là lỗi, nên PR đóng task sẽ fail.

## Cần đổi khi dùng thật

- Thay `@leader` và `@payment-owners` trong `.github/CODEOWNERS` bằng team thật.
- Đổi tên skill `demo-task-*` theo tên dự án.
- Bật "Require review from Code Owners" và đặt job `scope` và job `verify` làm required check.
