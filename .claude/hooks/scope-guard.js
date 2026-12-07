#!/usr/bin/env node
'use strict';
/**
 * Hook Claude Code.
 *   scope-guard.js pre   -> PreToolUse (Edit|Write|MultiEdit|NotebookEdit|Bash): chặn trước khi ghi
 *   scope-guard.js stop  -> Stop/SubagentStop: đối chiếu git diff, bắt các đường lách (script, formatter...)
 * deny: exit 2 + stderr (Claude đọc được lý do). ask: JSON để hỏi người dùng.
 */
const lib = require('../../scripts/scope/lib');

const mode = process.argv[2] || 'pre';
let raw = '';
process.stdin.on('data', (d) => (raw += d)).on('end', () => {
  let input = {}; try { input = JSON.parse(raw); } catch { /* ignore */ }
  try { mode === 'stop' ? stop(input) : pre(input); }
  catch (e) { process.stderr.write(`[SCOPE-GUARD] Lỗi hook, từ chối để an toàn: ${e.message}\n`); process.exit(2); }
});

const deny = (msg) => { process.stderr.write(`${msg  }\n`); process.exit(2); };
const ask = (msg) => {
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: msg } }));
  process.exit(0);
};

function pre(input) {
  const root = lib.repoRoot(input.cwd);
  const ctx = lib.buildContext(root);
  const ti = input.tool_input || {};
  let targets;
  if (input.tool_name === 'Bash') {
    const { paths, opaque } = lib.bashTargets(ti.command || '');
    if (opaque) deny(lib.denyText(ctx.taskId, 'Lệnh ghi file bằng code/biến không xác định được đích. Hãy dùng công cụ Edit/Write để sửa file.'));
    targets = paths;
  } else {
    targets = [ti.file_path || ti.notebook_path].filter(Boolean);
  }
  let asking = null;
  for (const t of targets) {
    const rel = lib.toRel(root, t, input.cwd);
    const r = lib.guardPath(ctx, rel);
    if (r.decision === 'deny') deny(lib.denyText(ctx.taskId, r.message));
    if (r.decision === 'ask') asking = r.message;
  }
  if (asking) ask(asking);
  process.exit(0);
}

function stop(input) {
  const root = lib.repoRoot(input.cwd);
  const ctx = lib.buildContext(root);
  const bad = [];
  for (const f of lib.changedWorktree(root)) {
    const r = lib.guardPath(ctx, f);
    if (r.decision === 'deny') bad.push(`${f}: ${r.message}`);
  }
  if (!bad.length) process.exit(0);
  const reason = `[SCOPE-GUARD] Phát hiện thay đổi ngoài phạm vi${ctx.taskId ? ` của ${ctx.taskId}` : ''}:\n- ${bad.join('\n- ')}\n` +
    'Hãy hoàn tác các file này (git restore <file> hoặc git clean -f -- <file> cho file mới), rồi thông báo cho người dùng. Cần sửa hợp lệ thì đề nghị chạy demo-task-update.';
  if (input.stop_hook_active) { process.stderr.write(`${reason  }\n(đã nhắc 1 lần, không chặn tiếp để tránh vòng lặp)\n`); process.exit(0); }
  process.stdout.write(JSON.stringify({ decision: 'block', reason }));
  process.exit(0);
}
