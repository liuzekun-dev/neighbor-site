'use strict';
/**
 * 后台认证与会话
 * 密码使用 scrypt 加盐哈希；会话令牌存数据库，带过期时间。
 */
const crypto = require('node:crypto');
const { get, run, all } = require('./db');
const { SESSION_HOURS, ADMIN_USER, ADMIN_PASS } = require('./config');
const { randomId } = require('./http-util');

const SESSION_COOKIE = 'sid';

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function createAdmin(username, password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashPassword(password, salt);
  return run('INSERT INTO admins(username, password_hash, salt) VALUES(?,?,?)', username, passwordHash, salt);
}

/** 首次启动时确保存在管理员 */
function ensureAdmin() {
  const row = get('SELECT COUNT(*) AS n FROM admins');
  if (!row || row.n === 0) {
    createAdmin(ADMIN_USER, ADMIN_PASS);
    return { created: true, username: ADMIN_USER, password: ADMIN_PASS };
  }
  return { created: false };
}

function verifyLogin(username, password) {
  const admin = get('SELECT * FROM admins WHERE username = ?', String(username || '').trim());
  if (!admin) {
    // 恒定时间：避免用户名枚举
    crypto.scryptSync(String(password || ''), 'dummy-salt', 64);
    return null;
  }
  const hash = hashPassword(password, admin.salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(admin.password_hash, 'hex');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  run("UPDATE admins SET last_login_at = datetime('now','localtime') WHERE id = ?", admin.id);
  return admin;
}

function changePassword(adminId, newPassword) {
  const salt = crypto.randomBytes(16).toString('hex');
  run('UPDATE admins SET password_hash = ?, salt = ? WHERE id = ?', hashPassword(newPassword, salt), salt, adminId);
}

/** 创建会话，返回 token */
function createSession(adminId) {
  const token = randomId(24);
  const expiresAt = Date.now() + SESSION_HOURS * 3600 * 1000;
  run('INSERT INTO sessions(token, admin_id, expires_at) VALUES(?,?,?)', token, adminId, expiresAt);
  return { token, expiresAt };
}

function getSession(token) {
  if (!token) return null;
  const row = get(
    'SELECT s.token, s.expires_at, a.id AS admin_id, a.username FROM sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token = ?',
    token
  );
  if (!row) return null;
  if (row.expires_at < Date.now()) {
    run('DELETE FROM sessions WHERE token = ?', token);
    return null;
  }
  return row;
}

function destroySession(token) {
  if (token) run('DELETE FROM sessions WHERE token = ?', token);
}

function purgeExpiredSessions() {
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
}

/* ------------------------------------------------------------------ */
/* 留言提交限流（简单固定窗口）                                        */
/* ------------------------------------------------------------------ */
function checkRateLimit(key, windowMs, max) {
  const now = Date.now();
  const row = get('SELECT * FROM rate_limit WHERE key = ?', key);
  if (!row || row.reset_at < now) {
    run(
      `INSERT INTO rate_limit(key, hits, reset_at) VALUES(?,1,?)
       ON CONFLICT(key) DO UPDATE SET hits = 1, reset_at = excluded.reset_at`,
      key,
      now + windowMs
    );
    return { allowed: true, remaining: max - 1 };
  }
  if (row.hits >= max) {
    return { allowed: false, retryAfterMs: row.reset_at - now };
  }
  run('UPDATE rate_limit SET hits = hits + 1 WHERE key = ?', key);
  return { allowed: true, remaining: Math.max(0, max - row.hits - 1) };
}

module.exports = {
  SESSION_COOKIE,
  ensureAdmin,
  createAdmin,
  verifyLogin,
  changePassword,
  createSession,
  getSession,
  destroySession,
  purgeExpiredSessions,
  checkRateLimit,
};
