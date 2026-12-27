#!/usr/bin/env node
// 打包「单文件可运行版」：把 src/lib/*.js 按依赖顺序内联成一个 HTML（play.html），
// 双击即玩，不需要起 http 服务（file:// 下 ES module 会被 CORS 拦，所以才有这一步）。
// 用法：node tools/bundle.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORDER = ['prng', 'rules', 'solver', 'generator', 'layout', 'playback', 'render', 'app'];

function strip(src) {
  return src
    .split('\n')
    .filter((l) => !/^\s*import\s/.test(l))
    // `export { a, b };` 这种再导出语句直接删掉（同文件里名字本来就在作用域内）
    .filter((l) => !/^\s*export\s*\{/.test(l))
    .map((l) => l.replace(/^export\s+(?=(function|const|let|class|async))/, ''))
    .join('\n');
}

const parts = [];
for (const name of ORDER) {
  const f = path.join(ROOT, 'src', 'lib', name + '.js');
  parts.push(`/* ============ ${name}.js ============ */\n` + strip(fs.readFileSync(f, 'utf8')));
}
const boot = '\n/* ============ boot ============ */\nstartApp(document.getElementById("c"));\n';
const js = parts.join('\n') + boot;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>《仓推》CANGTUI — 单文件可玩版</title>
<style>
  html, body { margin: 0; padding: 0; background: #f7f2e8; }
  canvas { display: block; width: 1280px; height: 720px; margin: 0 auto; }
</style>
</head>
<body>
<canvas id="c" width="1280" height="720"></canvas>
<script>
${js}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'play.html'), html, 'utf8');
console.log('写出 play.html', html.length, 'bytes');
