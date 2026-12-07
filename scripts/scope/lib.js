'use strict';
/**
 * Lõi kiểm tra phạm vi. Hook của AI, pre-commit và CI đều gọi vào đây,
 * nên logic "file nào thuộc phạm vi nào" chỉ tồn tại ở MỘT nơi.
 *
 * Chế độ CI (trustedRoot): config + scope + task được đọc từ bản checkout của NHÁNH ĐÍCH,
 * còn git diff vẫn lấy từ code của PR. .active-task của PR không được tin.
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// ---------- glob ----------
function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') { re += '(?:.*/)?'; i += 2; } else { re += '.*'; i += 1; }
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${  re  }$`);
}
const matchAny = (rel, patterns = []) => patterns.some((p) => globToRegExp(p).test(rel));

// ---------- git / path ----------
function git(root, args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}
function repoRoot(cwd) {
  if (process.env.CLAUDE_PROJECT_DIR) return process.env.CLAUDE_PROJECT_DIR;
  try { return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: cwd || process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); }
  catch { return cwd || process.cwd(); }
}
function currentBranch(root) {
  if (process.env.SCOPE_BRANCH) return process.env.SCOPE_BRANCH;
  try { return git(root, ['rev-parse', '--abbrev-ref', 'HEAD']).trim(); } catch { return ''; }
}
function realpathLoose(p) {
  let cur = p; const rest = [];
  while (!fs.existsSync(cur)) {
    const parent = path.dirname(cur);
    if (parent === cur) break;
    rest.unshift(path.basename(cur)); cur = parent;
  }
  let real; try { real = fs.realpathSync(cur); } catch { real = cur; }
  return path.join(real, ...rest);
}
/** Chuẩn hóa về đường dẫn tương đối so với root (xử lý ../ và symlink). null = nằm ngoài repo. */
function toRel(root, p, cwd) {
  const abs = path.resolve(cwd || root, p);
  const rel = path.relative(fs.realpathSync(root), realpathLoose(abs));
  if (rel.startsWith('..') || path.isAbsolute(rel)) return null;
  return (rel || '.').split(path.sep).join('/');
}

// ---------- config / task / scope ----------
/**
 * opts.strict (chế độ CI): thiếu file hoặc JSON hỏng thì NÉM LỖI, không rơi về mặc định "warn"
 * (mặc định không chặn gì, nên rơi về đó trong CI là fail-open).
 * Ở local (hook AI, pre-commit) không strict: config hỏng thì dùng mặc định để không làm sập hook.
 */
function loadConfig(root, { strict = false } = {}) {
  const def = {
    taskIdPattern: '[A-Z][A-Z0-9]+-\\d+',
    branches: [{ match: '*', mode: 'warn' }],
    alwaysAllowed: ['tasks/{task}/**'],
    protected: [],
    adminOnly: [],
    adminBranches: [],
    adminUsers: [],
    approvalRequiredForAI: [],
  };
  try {
    return { ...def, ...JSON.parse(fs.readFileSync(path.join(root, 'scope.config.json'), 'utf8')) };
  } catch (e) {
    if (strict) throw new Error(`Không đọc được scope.config.json, (${root}): ${e.message}`, { cause: e });
    return def;
  }
}
function modeFor(config, branch) {
  for (const b of config.branches) if (globToRegExp(b.match).test(branch)) return b.mode;
  return 'warn';
}
/**
 * Xác định task từ tên branch và/hoặc .active-task. Mâu thuẫn hoặc thiếu thì trả error.
 * root = null nghĩa là KHÔNG đọc .active-task (chế độ CI: file này do PR viết, không đáng tin).
 */
function resolveTask(root, config, { branch, task } = {}) {
  if (task) return { taskId: task };
  const m = (branch || '').match(new RegExp(config.taskIdPattern));
  const fromBranch = m ? m[0] : null;
  let fromActive = null;
  if (root) {
    try { fromActive = fs.readFileSync(path.join(root, '.active-task'), 'utf8').trim() || null; } catch { /* none */ }
  }
  if (fromBranch && fromActive && fromBranch !== fromActive)
    {return { error: `Task trên branch (${fromBranch}) khác .active-task (${fromActive}). Hãy chuyển đúng branch hoặc chạy lại demo-task-create.` };}
  const taskId = fromBranch || fromActive;
  if (!taskId) return { error: 'Chưa rõ thay đổi này thuộc task nào. Hãy dùng skill demo-task-create để tạo task (hoặc checkout đúng branch feature/TASK-xxx-...).' };
  return { taskId };
}
const scopePath = (taskId) => `tasks/${taskId}/${taskId}_scope.json`;

function loadScope(root, taskId) {
  const file = path.join(root, scopePath(taskId));
  if (!fs.existsSync(file)) return { error: `Không tìm thấy ${scopePath(taskId)}. Hãy chạy demo-task-create cho ${taskId}.` };
  let scope;
  try { scope = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return { error: `${scopePath(taskId)} không phải JSON hợp lệ: ${e.message}` }; }
  if (scope.status !== 'active') return { error: `${taskId} đang ở trạng thái "${scope.status}", không phải "active".` };
  return { scope };
}
/** extra[] là phạm vi mở rộng; file dùng chung bắt buộc có approved_by, mọi extra đều cần reason. */
function effectiveAllow(scope) {
  const shared = scope.shared_requires_approval || [];
  const warnings = []; const allow = [...(scope.allow || [])];
  for (const e of scope.extra || []) {
    const isShared = matchAny(e.path, shared) || shared.includes(e.path);
    if (!e.reason) { warnings.push(`extra "${e.path}" thiếu reason, bị bỏ qua`); continue; }
    if (isShared && !e.approved_by) { warnings.push(`extra "${e.path}" thuộc file dùng chung nhưng chưa có approved_by, bị bỏ qua`); continue; }
    allow.push(e.path);
  }
  return { allow, warnings };
}

/** Quy tắc so khớp: alwaysAllowed > deny > allow(+extra) > shared > ngoài phạm vi */
function evaluate(rel, scope, config) {
  const taskId = scope.task_id;
  if (matchAny(rel, (config.alwaysAllowed || []).map((p) => p.replace('{task}', taskId)))) return { ok: true };
  if (matchAny(rel, scope.deny)) return { ok: false, code: 'DENY', message: `${rel} nằm trong vùng bị cấm của ${taskId} (deny).` };
  if (matchAny(rel, effectiveAllow(scope).allow)) return { ok: true };
  if (matchAny(rel, scope.shared_requires_approval))
    {return { ok: false, code: 'SHARED', message: `${rel} là file dùng chung, cần người duyệt (Leader/chủ module) mới được thêm vào phạm vi của ${taskId}.` };}
  return { ok: false, code: 'OUTSIDE', message: `${rel} nằm ngoài phạm vi được phép của ${taskId}.` };
}

/**
 * opts.trustedRoot: thư mục checkout của NHÁNH ĐÍCH (chế độ CI).
 *   - config + scope đọc từ đó, không đọc từ code của PR
 *   - không đọc .active-task (do PR viết)
 *   - config đọc ở chế độ strict: lỗi thì ném, không rơi về mặc định
 */
function buildContext(root, opts = {}) {
  const dataRoot = opts.trustedRoot || root;
  const config = loadConfig(dataRoot, { strict: !!opts.trustedRoot });
  const branch = opts.branch !== undefined ? opts.branch : currentBranch(root);
  const t = resolveTask(opts.trustedRoot ? null : root, config, { branch, task: opts.task });
  if (t.error) return { root, config, branch, error: t.error };
  const s = loadScope(dataRoot, t.taskId);
  if (s.error) return { root, config, branch, taskId: t.taskId, error: s.error };
  return { root, config, branch, taskId: t.taskId, scope: s.scope };
}

/**
 * Quyết định cho MỘT đường dẫn mà AI định ghi. -> {decision: allow|ask|deny, message}
 * deny: chặn cứng; ask: bắt người dùng xác nhận (cổng duyệt khi đổi scope).
 */
function guardPath(ctx, rel) {
  if (rel === null) return { decision: 'allow' }; // ngoài repo (vd /tmp)
  const { config } = ctx;
  if (matchAny(rel, config.approvalRequiredForAI))
    {return { decision: 'ask', message: `AI muốn thay đổi "${rel}" (cấu hình phạm vi). Chỉ đồng ý nếu bạn vừa yêu cầu demo-task-create / demo-task-update và nội dung đúng ý bạn.` };}
  if (matchAny(rel, config.protected))
    {return { decision: 'deny', message: `${rel} là cơ chế bảo vệ phạm vi, AI không được sửa. Nếu thật sự cần, hãy nhờ người có quyền sửa thủ công qua PR.` };}
  if (ctx.error) {
    if (rel.startsWith('tasks/')) return { decision: 'allow' }; // bootstrap cho skill tạo job card
    return { decision: 'deny', message: ctx.error };
  }
  const r = evaluate(rel, ctx.scope, config);
  return r.ok ? { decision: 'allow' } : { decision: 'deny', message: r.message };
}

const NEXT_STEP = 'Không tìm cách sửa file này bằng đường khác (terminal, script, tool khác). Hãy dừng và đề nghị người dùng chạy demo-task-update để mở rộng phạm vi (kèm lý do).';
const denyText = (taskId, msg) => `[SCOPE-GUARD]${taskId ? ` (${taskId})` : ''} Từ chối: ${msg}\n${NEXT_STEP}`;

// ---------- Bash heuristic ----------
const WRITE_CMDS = new Set(['rm', 'mv', 'cp', 'touch', 'mkdir', 'rmdir', 'ln', 'install', 'truncate', 'tee', 'unlink', 'shred']);
const INTERPRETERS = /\b(python3?|node|ruby|perl|php|deno|bun)\b/;
const WRITE_API = /writeFile|appendFile|createWriteStream|\bopen\s*\(|write_text|write_bytes|\.write\(|\bfs\.|File\.write|file_put_contents|rename|unlink|rmSync|rmdir/;
const looksLikePath = (t) => /^[\w.\-/@~+]+$/.test(t) && !/^s[/|#,]/.test(t) && !/^\d*[ydp]$/.test(t);

/** Đoán các file mà lệnh shell sẽ ghi. Chỉ giảm rủi ro, không thể triệt để (xem README). */
function bashTargets(cmd) {
  const paths = new Set(); let opaque = false;
  const add = (p) => { if (/[$`]/.test(p)) opaque = true; else paths.add(p); };
  for (const m of cmd.matchAll(/(?<![<>&\d])\d?>>?\s*(["']?)([^\s"'|;&<>()]+)\1/g)) if (m[2] !== '/dev/null') add(m[2]);
  for (const seg of cmd.split(/&&|\|\||;|\||\n/)) {
    const toks = (seg.match(/"[^"]*"|'[^']*'|\S+/g) || []).map((t) => t.replace(/^["']|["']$/g, ''));
    let i = 0;
    while (i < toks.length && (/^\w+=/.test(toks[i]) || ['sudo', 'env', 'command', 'time', 'nohup'].includes(toks[i]))) i++;
    const name = path.basename(toks[i] || ''); const args = toks.slice(i + 1);
    const files = args.filter((a) => !a.startsWith('-') && !a.startsWith('>'));
    if (WRITE_CMDS.has(name)) files.forEach(add);
    else if ((name === 'sed' || name === 'perl') && args.some((a) => /^-[a-zA-Z]*i/.test(a) || a.startsWith('--in-place'))) files.filter(looksLikePath).forEach(add);
    else if (name === 'git') {
      const sub = args.find((a) => !a.startsWith('-')); const rest = files.slice(files.indexOf(sub) + 1);
      if (sub === 'rm' || sub === 'mv') rest.forEach(add);
      // checkout/restore/clean/stash/apply...: cho qua (revert là hợp lệ), hook Stop đối chiếu git diff sau đó
    }
  }
  if (INTERPRETERS.test(cmd) && /<<|\s-[ce]\s|--eval/.test(cmd) && WRITE_API.test(cmd)) opaque = true;
  return { paths: [...paths], opaque };
}

// ---------- file khóa + branch admin ----------
const isAdminBranch = (config, branch) => (config.adminBranches || []).some((p) => globToRegExp(p).test(branch || ''));
/** File cơ chế bảo vệ: chỉ admin mới được đổi (người thường không được sửa/xóa/thêm). */
const lockedPatterns = (config) => [...(config.protected || []), ...(config.adminOnly || [])];

// ---------- danh sách file thay đổi ----------
const splitZ = (s) => s.split('\0').filter(Boolean);
function changedStaged(root) { return splitZ(git(root, ['diff', '--cached', '--name-only', '--no-renames', '-z'])); }
function changedSince(root, base) { return splitZ(git(root, ['diff', '--name-only', '--no-renames', '-z', `${base}...HEAD`])); }
function changedWorktree(root) {
  const out = splitZ(git(root, ['status', '--porcelain=v1', '-z', '--untracked-files=all']));
  const files = [];
  for (let i = 0; i < out.length; i++) {
    const e = out[i]; files.push(e.slice(3));
    if (/[RC]/.test(e.slice(0, 2))) files.push(out[++i]);
  }
  return files;
}

function parseNameStatus(out) {
  const t = splitZ(out); const r = [];
  for (let i = 0; i + 1 < t.length; i += 2) r.push({ status: t[i], path: t[i + 1] });
  return r;
}
/** Như changedStaged/changedSince nhưng kèm loại thay đổi (A thêm, M sửa, D xóa). */
function changedStagedStatus(root) { return parseNameStatus(git(root, ['diff', '--cached', '--name-status', '--no-renames', '-z'])); }
function changedSinceStatus(root, base) { return parseNameStatus(git(root, ['diff', '--name-status', '--no-renames', '-z', `${base}...HEAD`])); }

module.exports = {
  isAdminBranch, lockedPatterns, changedStagedStatus, changedSinceStatus,
  globToRegExp, matchAny, repoRoot, currentBranch, toRel, loadConfig, modeFor, resolveTask, scopePath,
  loadScope, effectiveAllow, evaluate, buildContext, guardPath, denyText, bashTargets,
  changedStaged, changedSince, changedWorktree,
};
