'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');
const lib = require('./lib');

const SRC = path.resolve(__dirname, '../..');
const HOOK = path.join(SRC, '.claude/hooks/scope-guard.js');
const CLI = path.join(SRC, 'scripts/scope/check-scope.js');

/** Tạo repo tạm có đủ file mẫu, đứng ở branch feature/TASK-123-x */
function sandbox(branch = 'feature/TASK-123-huy-don-hang') {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'scope-'));
  const g = (...a) => execFileSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: d, stdio: 'ignore' });
  g('init', '-q', '-b', 'main');
  for (const f of ['scope.config.json', 'src/modules/order/order.service.ts', 'src/modules/payment/payment.service.ts', 'src/utils/date.ts', 'src/modules/auth/register.form.ts', 'scripts/scope/lib.js', 'scripts/scope/check-scope.js', '.githooks/pre-commit', '.github/workflows/scope-check.yml']) {
    fs.mkdirSync(path.dirname(path.join(d, f)), { recursive: true });
    fs.copyFileSync(path.join(SRC, f), path.join(d, f));
  }
  fs.writeFileSync(path.join(d, '.githooks/pre-commit'), ['#!/bin/sh', 'node scripts/scope/check-scope.js --staged || exit 1', ''].join('\n'));
  fs.mkdirSync(path.join(d, 'tasks/TASK-123'), { recursive: true });
  fs.writeFileSync(path.join(d, 'tasks/TASK-123/TASK-123_scope.json'), JSON.stringify({
    task_id: 'TASK-123',
    status: 'active',
    owner: 'LoiNQ',
    assignee: 'loinq',
    allow: ['src/modules/order/**'],
    deny: ['src/modules/payment/**', 'src/modules/auth/**'],
    shared_requires_approval: ['src/utils/date.ts'],
    extra: [],
    history: [{ version: 1, by: 'loinq', approved_by: 'leader', change: 'init', reason: 'fixture test' }],
  }, null, 2));
  fs.writeFileSync(path.join(d, 'tasks/TASK-123/TASK-123_jobcard.md'), '# TASK-123\n');
  g('add', '-A'); g('commit', '-qm', 'init'); g('switch', '-qc', branch);
  return { d, g };
}
const hook = (d, mode, input) => spawnSync('node', [HOOK, mode], { input: JSON.stringify({ cwd: d, ...input }), env: { ...process.env, CLAUDE_PROJECT_DIR: d }, encoding: 'utf8' });
const edit = (d, f) => hook(d, 'pre', { tool_name: 'Edit', tool_input: { file_path: path.join(d, f) } });
const bash = (d, command) => hook(d, 'pre', { tool_name: 'Bash', tool_input: { command } });
const cli = (d, ...a) => spawnSync('node', [CLI, ...a], { cwd: d, env: { ...process.env, CLAUDE_PROJECT_DIR: d }, encoding: 'utf8' });

test('glob', () => {
  assert.ok(lib.globToRegExp('src/modules/order/**').test('src/modules/order/a/b.ts'));
  assert.ok(!lib.globToRegExp('src/modules/order/**').test('src/modules/orders/a.ts'));
  assert.ok(lib.globToRegExp('**/*_scope.json').test('tasks/T-1/T-1_scope.json'));
  assert.ok(lib.globToRegExp('feature/*').test('feature/TASK-1-x'));
  assert.ok(!lib.globToRegExp('feature/*').test('feature/a/b'));
});

test('Task2: Edit trong phạm vi được, ngoài phạm vi bị chặn kèm lý do', () => {
  const { d } = sandbox();
  assert.strictEqual(edit(d, 'src/modules/order/order.service.ts').status, 0);
  const r = edit(d, 'src/modules/payment/payment.service.ts');
  assert.strictEqual(r.status, 2);
  assert.match(r.stderr, /SCOPE-GUARD.*TASK-123.*vùng bị cấm/s);
  assert.match(r.stderr, /demo-task-update/);
  const s = edit(d, 'src/utils/date.ts');
  assert.strictEqual(s.status, 2); assert.match(s.stderr, /dùng chung/);
  assert.strictEqual(edit(d, 'src/modules/auth/register.form.ts').status, 2);
});

test('Task2: không rõ task thì từ chối', () => {
  const { d } = sandbox('some-random-branch');
  const r = edit(d, 'src/modules/order/order.service.ts');
  assert.strictEqual(r.status, 2); assert.match(r.stderr, /Chưa rõ.*task/s);
});

test('Task2: .active-task mâu thuẫn branch thì từ chối', () => {
  const { d } = sandbox();
  fs.writeFileSync(path.join(d, '.active-task'), 'TASK-999\n');
  const r = edit(d, 'src/modules/order/order.service.ts');
  assert.strictEqual(r.status, 2); assert.match(r.stderr, /khác \.active-task/);
});

test('Task2: đường dẫn lắt léo ../ và symlink vẫn bị bắt', () => {
  const { d } = sandbox();
  assert.strictEqual(edit(d, 'src/modules/order/../payment/payment.service.ts').status, 2);
  fs.symlinkSync(path.join(d, 'src/modules/payment'), path.join(d, 'src/modules/order/link'));
  assert.strictEqual(edit(d, 'src/modules/order/link/payment.service.ts').status, 2);
});

test('Task2: AI không được tự sửa hook/config; sửa scope.json phải hỏi người dùng', () => {
  const { d } = sandbox();
  assert.strictEqual(edit(d, '.claude/settings.json').status, 2);
  assert.strictEqual(edit(d, 'scripts/scope/lib.js').status, 2);
  const r = edit(d, 'tasks/TASK-123/TASK-123_scope.json');
  assert.strictEqual(r.status, 0);
  assert.strictEqual(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, 'ask');
  assert.strictEqual(edit(d, 'tasks/TASK-123/TASK-123_jobcard.md').status, 0);
});

test('Task2 (đường lách): lệnh terminal ghi file', () => {
  const { d } = sandbox();
  const P = 'src/modules/payment/payment.service.ts';
  assert.strictEqual(bash(d, `sed -i 's/charge/pay/' ${P}`).status, 2);
  assert.strictEqual(bash(d, `echo x > ${P}`).status, 2);
  assert.strictEqual(bash(d, `echo x | tee ${P}`).status, 2);
  assert.strictEqual(bash(d, `rm ${P}`).status, 2);
  assert.strictEqual(bash(d, `mv src/utils/date.ts src/modules/order/d.ts`).status, 2);
  assert.strictEqual(bash(d, `python3 -c "open('${P}','w').write('x')"`).status, 2);
  assert.strictEqual(bash(d, `node -e "require('fs').writeFileSync('${P}','x')"`).status, 2);
  assert.strictEqual(bash(d, `echo x > $TARGET`).status, 2);
  // lệnh hợp lệ vẫn chạy
  assert.strictEqual(bash(d, `sed -i 's/a/b/' src/modules/order/order.service.ts`).status, 0);
  assert.strictEqual(bash(d, `npm test && ls src`).status, 0);
  assert.strictEqual(bash(d, `git restore src/utils/date.ts`).status, 0); // revert hợp lệ
});

test('Task2 (đường lách còn hở, ghi nhận): formatter/script gián tiếp được hook Stop bắt', () => {
  const { d } = sandbox();
  // pre-hook không thấy được: `npm run format` sửa file ngoài phạm vi
  assert.strictEqual(bash(d, 'npm run format').status, 0);
  fs.appendFileSync(path.join(d, 'src/modules/payment/payment.service.ts'), '// formatted\n');
  fs.writeFileSync(path.join(d, 'src/modules/order/new.ts'), 'ok\n');
  const r = hook(d, 'stop', {});
  const out = JSON.parse(r.stdout);
  assert.strictEqual(out.decision, 'block');
  assert.match(out.reason, /payment\.service\.ts/);
  assert.doesNotMatch(out.reason, /order\/new\.ts/);
  // lần thứ 2 (stop_hook_active) không chặn lặp
  assert.strictEqual(hook(d, 'stop', { stop_hook_active: true }).stdout, '');
});

test('Task1: extra cần reason; file dùng chung cần approved_by', () => {
  const { d } = sandbox();
  const file = path.join(d, 'tasks/TASK-123/TASK-123_scope.json');
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  s.extra = [{ path: 'src/utils/date.ts', reason: 'cần format ngày hủy' }];
  fs.writeFileSync(file, JSON.stringify(s));
  assert.strictEqual(edit(d, 'src/utils/date.ts').status, 2); // chưa duyệt
  s.extra[0].approved_by = 'leader';
  fs.writeFileSync(file, JSON.stringify(s));
  assert.strictEqual(edit(d, 'src/utils/date.ts').status, 0); // đã duyệt
});

test('Task3: pre-commit cảnh báo, CI fail theo mode của nhánh đích', () => {
  const { d, g } = sandbox();
  fs.appendFileSync(path.join(d, 'src/modules/order/order.service.ts'), '// ok\n');
  fs.appendFileSync(path.join(d, 'src/modules/payment/payment.service.ts'), '// tiện tay\n');
  g('add', '-A');
  const pc = cli(d, '--staged', '--warn-only');
  assert.strictEqual(pc.status, 0);
  assert.match(pc.stderr, /Bạn đang sửa file ngoài phạm vi: src\/modules\/payment\/payment\.service\.ts/);
  g('commit', '-qm', 'cancel order');
  // CI: PR vào develop => enforce => fail
  const ci = cli(d, '--base', 'main', '--target-branch', 'develop');
  assert.strictEqual(ci.status, 1); assert.match(ci.stderr, /BỊ CHẶN/);
  // PR vào nhánh khác (mode warn) => chỉ cảnh báo
  assert.strictEqual(cli(d, '--base', 'main', '--target-branch', 'sandbox/x').status, 0);
  // PR chỉ có file trong phạm vi => pass
  g('revert', '--no-edit', 'HEAD'); // đưa về sạch
  fs.appendFileSync(path.join(d, 'src/modules/order/order.service.ts'), '// ok2\n');
  g('add', '-A'); g('commit', '-qm', 'clean');
  assert.strictEqual(cli(d, '--base', 'main', '--target-branch', 'develop').status, 0);
});

test('Task3: không có task trên branch => CI fail (enforce)', () => {
  const { d, g } = sandbox('fix/lan-mat-cuoi');
  fs.appendFileSync(path.join(d, 'src/modules/order/order.service.ts'), '// x\n');
  g('add', '-A'); g('commit', '-qm', 'x');
  const r = cli(d, '--base', 'main', '--target-branch', 'develop');
  assert.strictEqual(r.status, 1); assert.match(r.stderr, /Chưa rõ/);
});

// ---------- chặn commit / xóa file / file khóa ----------
const P = 'src/modules/payment/payment.service.ts';
const commit = (d, msg) => spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-qm', msg], { cwd: d, env: { ...process.env, CLAUDE_PROJECT_DIR: d }, encoding: 'utf8' });
function withHook(branch) { const s = sandbox(branch); s.g('config', 'core.hooksPath', '.githooks'); return s; }

test('Commit: sửa file ngoài phạm vi thì BỊ CHẶN, bỏ file đó ra thì commit được', () => {
  const { d, g } = withHook();
  fs.appendFileSync(path.join(d, 'src/modules/order/order.service.ts'), '// ok\n');
  fs.appendFileSync(path.join(d, P), '// tiện tay\n');
  g('add', '-A');
  const r = commit(d, 'x');
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /sửa file ngoài phạm vi: src\/modules\/payment/);
  assert.match(r.stderr, /BỊ CHẶN/);
  g('restore', '--staged', P);
  assert.strictEqual(commit(d, 'x').status, 0);
});

test('Commit: xóa file ngoài phạm vi bị chặn, xóa file trong phạm vi thì được', () => {
  const { d, g } = withHook();
  g('rm', '-q', P);
  const r = commit(d, 'x');
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /xóa file ngoài phạm vi: src\/modules\/payment/);
  g('reset', '-q', 'HEAD', '--', P); g('checkout', '--', P);
  g('rm', '-q', 'src/modules/order/order.service.ts');
  assert.strictEqual(commit(d, 'x').status, 0);
});

test('Commit: sửa file hook/script/config bị chặn, kể cả branch chỉ cảnh báo', () => {
  const { d, g } = withHook('wip/thu-nghiem'); // mode warn, không có task
  fs.appendFileSync(path.join(d, 'scripts/scope/lib.js'), '// luôn trả ok\n');
  g('add', '-A');
  const r = commit(d, 'x');
  assert.notStrictEqual(r.status, 0);
  assert.match(r.stderr, /sửa file cơ chế bảo vệ: scripts\/scope\/lib\.js.*LOCKED/s);
});

test('File khóa: xóa/sửa hook, workflow, scope.config bị chặn ở mọi mode', () => {
  const { d, g } = sandbox('wip/thu-nghiem');
  g('rm', '-q', '.githooks/pre-commit', '.github/workflows/scope-check.yml');
  fs.appendFileSync(path.join(d, 'scope.config.json'), ' ');
  g('add', '-A');
  const r = cli(d, '--staged');
  assert.strictEqual(r.status, 1);
  assert.match(r.stderr, /xóa file cơ chế bảo vệ: \.githooks\/pre-commit/);
  assert.match(r.stderr, /xóa file cơ chế bảo vệ: \.github\/workflows\/scope-check\.yml/);
  assert.match(r.stderr, /sửa file cơ chế bảo vệ: scope\.config\.json/);
});

test('File khóa: *_scope.json chỉ đổi được trên branch admin', () => {
  const widenScope = (d, g) => {
    const f = path.join(d, 'tasks/TASK-123/TASK-123_scope.json');
    const s = JSON.parse(fs.readFileSync(f, 'utf8')); s.allow.push('**'); fs.writeFileSync(f, JSON.stringify(s, null, 2)); g('add', '-A');
  };
  const a = sandbox('feature/TASK-123-x'); widenScope(a.d, a.g);
  const ra = cli(a.d, '--staged');
  assert.strictEqual(ra.status, 1); assert.match(ra.stderr, /LOCKED/);
  const b = sandbox('scope-admin/TASK-123-mo-rong'); widenScope(b.d, b.g);
  assert.strictEqual(cli(b.d, '--staged').status, 0);
});

test('Branch admin: sửa file khóa được; file thường vẫn phải có task và đúng phạm vi', () => {
  const { d, g } = sandbox('scope-admin/doi-cau-hinh'); // không có mã task
  fs.appendFileSync(path.join(d, 'scope.config.json'), ' ');
  g('add', '-A');
  assert.strictEqual(cli(d, '--staged').status, 0);
  fs.appendFileSync(path.join(d, 'src/modules/order/order.service.ts'), '// x\n');
  g('add', '-A');
  const r = cli(d, '--staged');
  assert.strictEqual(r.status, 1); assert.match(r.stderr, /Chưa rõ/);
});

test('CI: PR đụng file khóa fail dù branch đích chỉ ở mode warn', () => {
  const { d, g } = sandbox();
  fs.appendFileSync(path.join(d, 'scripts/scope/lib.js'), '// bỏ qua kiểm tra\n');
  g('add', '-A'); g('commit', '-qm', 'sửa lib');
  const r = cli(d, '--base', 'main', '--target-branch', 'sandbox/x');
  assert.strictEqual(r.status, 1); assert.match(r.stderr, /LOCKED/);
});

test('Skill: mọi SKILL.md có name khớp tên thư mục và có description', () => {
  const dir = path.join(SRC, '.claude/skills');
  for (const name of fs.readdirSync(dir)) {
    const md = fs.readFileSync(path.join(dir, name, 'SKILL.md'), 'utf8');
    const fm = md.match(/^---\n([\s\S]*?)\n---/);
    assert.ok(fm, `${name}: thiếu frontmatter`);
    assert.match(fm[1], new RegExp(`^name: ${name}$`, 'm'));
    assert.match(fm[1], /^description: .{20,}/m);
  }
});
