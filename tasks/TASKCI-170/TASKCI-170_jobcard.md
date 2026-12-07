# TASKCI-170: Sửa lỗi bảo mật workflow theo zizmor

| Mục                | Nội dung                                   |
| ------------------ | ------------------------------------------ |
| Người thực hiện    | LoiNQ-Liftsoft                             |
| Người giao / duyệt | TrungHT                                    |
| Branch             | `feature/TASKCI-170-fix-workflow-security` |
| Trạng thái         | active                                     |

## Mục tiêu

Hook `zizmor` trong `.pre-commit-config.yaml` báo 44 vấn đề ở các file workflow
GitHub Actions, làm check `pre-commit` đỏ với mọi PR. Sửa để hook pass:

- Ghim mọi action theo mã commit SHA đầy đủ (bỏ `@v4`, `@v5`, `@v7`)
- Ghim container image theo digest (`semgrep/semgrep`, `rhysd/actionlint:latest`)
- Thêm `persist-credentials: false` cho các bước `actions/checkout`
- `scope-check.yml` dùng `pull_request_target` có chủ ý: ghi chú lý do bỏ qua cảnh báo, không đổi trigger

## Tiêu chí hoàn thành

- [ ] `zizmor` không còn báo lỗi trên 5 file workflow
- [ ] Các workflow vẫn chạy đúng hành vi cũ (chỉ thay cách tham chiếu, không đổi logic)
- [ ] Check `pre-commit` trên CI xanh

## Phạm vi được sửa (khớp với `TASKCI-170_scope.json`)

| Đường dẫn                           | Lý do                                    |
| ----------------------------------- | ---------------------------------------- |
| `.github/workflows/ci.yml`          | Ghim action/image, persist-credentials   |
| `.github/workflows/codeql.yml`      | Ghim action, persist-credentials         |
| `.github/workflows/pre-commit.yml`  | Ghim action, persist-credentials         |
| `.github/workflows/scope-check.yml` | Ghim action, ghi chú pull_request_target |
| `.github/workflows/verify.yml`      | Ghim action, persist-credentials         |

## Vùng cấm

| Đường dẫn                | Lý do                                 |
| ------------------------ | ------------------------------------- |
| `src/modules/payment/**` | Module nhạy cảm, không liên quan task |

## File dùng chung (cần người duyệt mới được sửa)

- `src/utils/**`, `package.json`, `.github/**`
- Task này sửa `.github/workflows/*.yml` nên đã ghi từng file vào `extra` kèm người duyệt `TrungHT`

## Lịch sử thay đổi phạm vi

| Version | Ngày       | Người yêu cầu  | Người duyệt | Thay đổi | Lý do |
| ------- | ---------- | -------------- | ----------- | -------- | ----- |
| 1       | 2026-12-07 | LoiNQ-Liftsoft | TrungHT     | khởi tạo |       |
