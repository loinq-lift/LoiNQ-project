#!/usr/bin/env node
'use strict';
/**
 * Dùng cho pre-commit (chặn commit) và CI (chặn merge).
 *   --staged                 kiểm tra file đã stage
 *   --base <ref>             kiểm tra diff <ref>...HEAD (CI; workflow truyền SHA merge-base)
 *   --files a b c            kiểm tra danh sách file chỉ định
 *   --branch <name>          branch làm việc (mặc định: branch hiện tại), dùng để suy ra task
 *   --target-branch <name>   branch đích; mode (warn/enforce/strict) lấy theo branch này
 *   --task <id>              chỉ định task trực tiếp
 *   --trusted-root <dir>     (CI) thư mục checkout của NHÁNH ĐÍCH: đọc scope.config.json + scope của task
 *                            từ đây thay vì từ code của PR; không đọc .active-task của PR
 *   --actor <login>          (CI) tài khoản GitHub tạo PR; so với adminUsers trong scope.config.json
 *                            của nhánh đích để biết có phải admin không. BẮT BUỘC khi có --trusted-root
 *   --warn-only              luôn exit 0 (chỉ để chạy thử bằng tay)
 *
 * Hai loại vi phạm:
 *   - ngoài phạm vi (OUTSIDE/DENY/SHARED): sửa, thêm HOẶC xóa file không thuộc scope của task.
 *     Bị chặn khi mode là enforce/strict.
 *   - file khóa (LOCKED): hook, script, config, workflow, *_scope.json... Chỉ admin mới đổi được.
 *     Bị chặn ở MỌI mode.
 *
 * Người làm task (CI): không phải admin thì actor phải nằm trong scope.assignee của task
 * (username GitHub hoặc mảng username). Task suy ra từ tên branch nên cần bước này,
 * nếu không member có thể đặt tên branch theo task của người khác để mượn phạm vi rộng hơn.
 *
 * Cách xác định admin:
 *   - CI (có --trusted-root): actor nằm trong adminUsers của scope.config.json (bản nhánh đích).
 *     KHÔNG dựa vào tên branch, vì tên branch ai cũng tự đặt được.
 *   - Local (pre-commit): theo tên branch (adminBranches). Chỉ là lớp cảnh báo sớm, không phải bảo mật;
 *     quyết định thật nằm ở CI.
 */
const fs = require('fs');
const path = require('path');
const lib = require('./lib');

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const has = (n) => argv.includes(n);

const root = lib.repoRoot();
const branch = opt('--branch') ?? lib.currentBranch(root);
const targetBranch = opt('--target-branch') ?? branch;
const actor = opt('--actor');

// Chế độ CI: bắt buộc phải đọc được config của nhánh đích. Thiếu thì dừng, KHÔNG rơi về mặc định "warn".
const trustedRoot = opt('--trusted-root') ? path.resolve(opt('--trusted-root')) : undefined;
if (trustedRoot && !fs.existsSync(path.join(trustedRoot, 'scope.config.json'))) {
  console.error(`[scope-check] Không đọc được scope.config.json từ nhánh đích: ${trustedRoot}`);
  console.error('  Dừng để tránh rơi về mode mặc định "warn" (không chặn).');
  process.exit(2);
}
// Chế độ CI: thiếu --actor thì không biết ai tạo PR. Dừng thay vì mặc định coi là admin hay không admin.
if (trustedRoot && !actor) {
  console.error('[scope-check] Thiếu --actor trong chế độ CI (--trusted-root).');
  console.error('  Dừng để tránh quyết định quyền admin khi không biết người tạo PR.');
  process.exit(2);
}

// Trong CI, config lỗi thì buildContext ném lỗi (strict): báo gọn và dừng, không rơi về mode "warn".
let ctx;
try { ctx = lib.buildContext(root, { branch, task: opt('--task'), trustedRoot }); }
catch (e) { console.error(`[scope-check] ${e.message}`); process.exit(2); }
const mode = lib.modeFor(ctx.config, targetBranch);

let changes;
if (has('--staged')) changes = lib.changedStagedStatus(root);
else if (opt('--base')) changes = lib.changedSinceStatus(root, opt('--base'));
else if (has('--files')) changes = argv.slice(argv.indexOf('--files') + 1).map((p) => ({ status: 'M', path: p }));
else { console.error('Thiếu --staged | --base <ref> | --files ...'); process.exit(2); }

const VERB = { A: 'thêm', M: 'sửa', D: 'xóa', T: 'đổi kiểu' };

// Admin theo người (CI) hoặc theo tên branch (local). Không phân biệt hoa/thường với username GitHub.
function isAdminActor(config, login) {
  const list = (config.adminUsers || []).map((u) => String(u).toLowerCase());
  return list.includes(String(login).toLowerCase());
}
const admin = trustedRoot ? isAdminActor(ctx.config, actor) : lib.isAdminBranch(ctx.config, branch);
const adminPattern = (ctx.config.adminBranches || []).join(', ') || '(chưa cấu hình)';
const adminHint = trustedRoot
  ? 'tài khoản nằm trong adminUsers (scope.config.json của nhánh đích)'
  : `branch ${adminPattern}`;
const locked = lib.lockedPatterns(ctx.config);

const violations = []; // { text, fatal }
const notes = [];
const toCheck = [];

for (const { status, path: f } of changes) {
  const verb = VERB[status[0]] || 'sửa';
  if (lib.matchAny(f, locked)) {
    if (!admin) violations.push({ fatal: true, text: `Bạn đang ${verb} file cơ chế bảo vệ: ${f}  [LOCKED]\n    File này chỉ admin được đổi (${adminHint}) và cần Leader duyệt.` });
    continue;
  }
  toCheck.push({ verb, f });
}

if (toCheck.length) {
  if (ctx.error) {
    violations.push({ fatal: false, text: ctx.error });
  } else {
    // CI: task suy ra từ tên branch (member tự đặt được), nên phải đối chiếu người tạo PR với assignee của task.
    // Thiếu assignee cũng bị chặn (fail closed). assignee là username GitHub, hoặc mảng username.
    if (trustedRoot && !admin) {
      const owners = [].concat(ctx.scope.assignee || []).map((u) => String(u).toLowerCase());
      if (!owners.length) {
        violations.push({ fatal: true, text: `${ctx.taskId} chưa có assignee trong ${lib.scopePath(ctx.taskId)}.\n    Nhờ admin cập nhật phạm vi (demo-task-update) để ghi người được giao.` });
      } else if (!owners.includes(String(actor).toLowerCase())) {
        violations.push({ fatal: true, text: `PR của ${actor} đang dùng phạm vi của ${ctx.taskId}, nhưng task này được giao cho: ${owners.join(', ')}.\n    Kiểm tra lại tên branch (có thể bạn đặt nhầm mã task).` });
      }
    }
    lib.effectiveAllow(ctx.scope).warnings.forEach((w) => notes.push(`Cảnh báo cấu hình phạm vi: ${w}`));
    for (const { verb, f } of toCheck) {
      const r = lib.evaluate(f, ctx.scope, ctx.config);
      if (!r.ok) violations.push({ fatal: false, text: `Bạn đang ${verb} file ngoài phạm vi: ${f}  [${r.code}]\n    ${r.message}` });
    }
  }
}
if (ctx.taskId && changes.some((c) => c.path === lib.scopePath(ctx.taskId)))
  {notes.push(`Phạm vi của ${ctx.taskId} có thay đổi: reviewer/CODEOWNERS cần xem kỹ ${lib.scopePath(ctx.taskId)}.`);}

const tag = `[scope-check] branch=${branch || '?'} task=${ctx.taskId || '?'} mode=${mode}${trustedRoot ? ` actor=${actor}` : ''}${admin ? ' (admin)' : ''}${trustedRoot ? ' (trusted-root)' : ''}`;
notes.forEach((n) => console.log(`${tag}\n  ℹ ${n}`));
if (!violations.length) { console.log(`${tag}: OK (${changes.length} file)`); process.exit(0); }

console.error(`${tag}: ${violations.length} vi phạm`);
violations.forEach((v) => console.error(`  ✖ ${v.text}`));
console.error('  → Cần sửa thêm hợp lệ? Nhờ Leader cập nhật phạm vi (demo-task-update trên branch admin), hoặc tách thay đổi ra PR riêng.');

const block = !has('--warn-only') && (violations.some((v) => v.fatal) || mode === 'enforce' || mode === 'strict');
if (block) { console.error('  BỊ CHẶN (commit/PR không được chấp nhận).'); process.exit(1); }
console.error(`  (mode=${mode}${has('--warn-only') ? ', --warn-only' : ''}: chỉ cảnh báo, không chặn)`);
process.exit(0);
