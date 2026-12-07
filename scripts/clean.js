'use strict';
/**
 * 清理测试产生的数据，恢复干净状态
 * 用法：node scripts/clean.js
 */
const { run, all } = require('../src/db');

const before = {
  messages: all('SELECT COUNT(*) AS n FROM messages')[0].n,
  articles: all('SELECT COUNT(*) AS n FROM articles')[0].n,
  categories: all('SELECT COUNT(*) AS n FROM categories')[0].n,
};

// 删除测试留言（测试手机号与关键词）
run(
  "DELETE FROM messages WHERE phone IN ('13800138888','13900139999','13700137777') OR name = '限流测试' OR name LIKE '%script%' OR content LIKE '%端到端测试%' OR content LIKE '%包含脚本%'"
);

// 删除测试栏目及其文章
run("DELETE FROM articles WHERE title LIKE '%测试新闻%' OR title LIKE '%草稿新闻%'");
run("DELETE FROM categories WHERE slug IN ('testcat','testcat2') OR name = '测试栏目'");

// 清空限流记录，便于重新测试
run('DELETE FROM rate_limit');
run('DELETE FROM sessions');

const after = {
  messages: all('SELECT COUNT(*) AS n FROM messages')[0].n,
  articles: all('SELECT COUNT(*) AS n FROM articles')[0].n,
  categories: all('SELECT COUNT(*) AS n FROM categories')[0].n,
};

console.log('清理完成');
console.log(`  留言   ${before.messages} → ${after.messages}`);
console.log(`  新闻   ${before.articles} → ${after.articles}`);
console.log(`  栏目   ${before.categories} → ${after.categories}`);
console.log('  已清空限流记录与会话');
