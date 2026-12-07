'use strict';
/**
 * 极简 HTML 模板引擎
 * ---------------------------------------------------------------
 * 不引入任何模板依赖，支持：
 *   {{ expr }}        —— 插值，默认自动 HTML 转义
 *   {{{ expr }}}      —— 插值，不转义（用于可信 HTML 片段）
 *   {{#if expr}}…{{else}}…{{/if}}
 *   {{#each list}}…{{/each}}   循环体内可用 {{.}} 或 {{{{this}}}}、以及列表项字段
 *   {{#unless expr}}…{{/unless}}
 *
 * 每次渲染时视图可注入 helper 变量。
 */

const fs = require('node:fs');
const path = require('node:path');

const cache = new Map();

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
  '`': '&#96;',
};

function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"'`]/g, (c) => ESCAPE_MAP[c]);
}

/** 只在允许的静态变量里放 HTML（例如富文本正文） */
const RAW_KEYS = new Set(['contentHtml', 'settingsRendered']);

const VIEWS_DIR = path.join(__dirname, 'views');

function loadView(name) {
  if (cache.has(name)) return cache.get(name);
  const file = path.join(VIEWS_DIR, name.endsWith('.html') ? name : name + '.html');
  if (!fs.existsSync(file)) throw new Error(`视图不存在: ${file}`);
  const src = fs.readFileSync(file, 'utf8');
  cache.set(name, src);
  return src;
}

function clearCache() {
  cache.clear();
}

/** 解析 a.b.c 形式的取值路径 */
function resolvePath(scope, expr) {
  const parts = expr.trim().split('.');
  let cur = scope;
  for (const p of parts) {
    if (p === 'this') continue;
    if (cur == null) return undefined;
    cur = cur[p];
  }
  return cur;
}

const BLOCK_TAGS = ['if', 'each', 'unless'];

/**
 * 扫描 `{{#tag expr}}…{{/tag}}` 区块，正确处理嵌套与同类型嵌套。
 * 仅当遇到同名标签的闭合时才收尾，其他类型的开合正确计数但不参与本区块配对。
 */
function findBlock(tpl, from, tag) {
  const openRe = new RegExp(`\\{\\{#${tag}\\s+([^}]+)\\}\\}`, 'g');
  openRe.lastIndex = from;
  const m = openRe.exec(tpl);
  if (!m) return null;

  const headStart = m.index;
  const headEnd = m.index + m[0].length;

  // 统一扫描所有 block 标签
  const anyRe = /\{\{(#(if|each|unless)\s+[^}]+|\/(if|each|unless)|else)\}\}/g;
  anyRe.lastIndex = headEnd;

  let depth = 1;
  let elseStart = -1;
  let endPos = -1;
  let bodyEndPos = -1;

  let t;
  while ((t = anyRe.exec(tpl))) {
    const token = t[0];
    const openTag = t[2]; // #if => 'if'
    const closeTag = t[3]; // /if => 'if'

    if (openTag) {
      depth++;
      continue;
    }

    if (closeTag) {
      depth--;
      if (depth === 0) {
        bodyEndPos = t.index;
        endPos = t.index + token.length;
        break;
      }
      continue;
    }

    // {{else}}：只有在最外层（depth === 1，即属于本区块自身）才作为分隔符
    if (token === '{{else}}' && depth === 1 && elseStart === -1) {
      elseStart = t.index;
    }
  }

  if (endPos === -1) throw new Error(`未闭合的 {{#${tag}${m[1] ? ' ' + m[1] : ''}}}`);

  return {
    start: headStart,
    end: endPos,
    expr: m[1],
    body: tpl.slice(headEnd, elseStart === -1 ? bodyEndPos : elseStart),
    elseBody: elseStart === -1 ? '' : tpl.slice(elseStart + '{{else}}'.length, bodyEndPos),
  };
}

function renderString(tpl, scope) {
  let out = '';

  // 逐段处理：找最近的块标签或插值
  const re = /\{\{\{([\s\S]+?)\}\}\}|\{\{([\s\S]+?)\}\}/g;
  let last = 0;
  let m;

  while ((m = re.exec(tpl))) {
    const tag = (m[1] || m[2]).trim();
    const isRaw = m[1] !== undefined;

    // 块开始？
    const blockMatch = /^#(if|each|unless)\s+([\s\S]+)$/.exec(tag);
    if (blockMatch) {
      const tagName = blockMatch[1];
      const expr = blockMatch[2];
      const blk = findBlock(tpl, m.index, tagName);
      if (!blk) throw new Error(`未闭合的区块: {{${tag}}}`);

      out += tpl.slice(last, blk.start);

      const val = resolvePath(scope, expr);

      if (tagName === 'if') {
        out += renderString(val ? blk.body : blk.elseBody, scope);
      } else if (tagName === 'unless') {
        out += renderString(!val ? blk.body : blk.elseBody, scope);
      } else {
        const list = Array.isArray(val) ? val : val ? Object.values(val) : [];
        if (list.length === 0) {
          out += renderString(blk.elseBody, scope);
        } else {
          list.forEach((item) => {
            // 列表项既可以直接是值，也可以是对象；把 item 字段展开到作用域
            const childScope = item && typeof item === 'object' ? Object.assign(Object.create(scope), item, { '.': item }) : Object.assign(Object.create(scope), { '.': item });
            out += renderString(blk.body, childScope);
          });
        }
      }

      last = blk.end;
      re.lastIndex = blk.end;
      continue;
    }

    // 结束标签不应单独出现（已由 findBlock 吞掉），跳过
    if (/^(\/if|\/unless|\/each|else)$/.test(tag)) continue;

    out += tpl.slice(last, m.index);
    const val = tag === '.' ? scope['.'] : resolvePath(scope, tag);

    if (isRaw) {
      out += String(val ?? '');
    } else {
      out += escapeHtml(val);
    }
    last = m.index + m[0].length;
  }

  out += tpl.slice(last);
  return out;
}

/** 渲染视图 */
function render(name, data = {}) {
  const tpl = loadView(name);
  const scope = Object.create(null);
  // helper
  scope.esc = escapeHtml;
  Object.assign(scope, data);
  return renderString(tpl, scope);
}

/** 片段渲染（不读文件） */
function renderFragment(tpl, data = {}) {
  return renderString(tpl, Object.assign(Object.create(null), data));
}

module.exports = { render, renderFragment, escapeHtml, clearCache, renderString };
