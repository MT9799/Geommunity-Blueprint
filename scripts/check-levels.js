#!/usr/bin/env node
/**
 * 核验全部关卡的 gmt 图形有效性。
 *
 * 复现口径与 TODO.md 2.1 一致：
 *   parseGmt(gmt) -> new GeometryElementManager().loadStorage(elements)
 *   -> 筛出 getValid() === false 的对象。
 *
 * 用法：
 *   npm run check:levels
 *   npm run check:levels -- --strict   # 发现失效对象时也返回非零退出码
 *
 * 默认只在解析 / 加载出错时返回非零；失效对象会全部列出来。
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const levelsPath = path.join(root, 'data', 'levels.json');
const toolsFunctionPath = path.join(root, 'src', 'static', 'js', 'toolsFunction.js');
const geometryPath = path.join(root, 'src', 'static', 'js', 'geometry.js');
const boardToolsPath = path.join(root, 'src', 'board-tools.js');
const strict = process.argv.includes('--strict');

function readSource(file, label) {
  if (!fs.existsSync(file)) throw new Error(`找不到 ${label}：${file}`);
  return fs.readFileSync(file, 'utf8');
}

function extractConst(source, name) {
  const match = source.match(new RegExp(`const ${name} = ([^;]+);`));
  if (!match) throw new Error(`board-tools.js 里找不到常量 ${name}`);
  return `const ${name} = ${match[1]};`;
}

function extractBetween(source, startMarker, endMarker, label) {
  const start = source.indexOf(startMarker);
  if (start < 0) throw new Error(`board-tools.js 里找不到 ${label} 的起点`);
  const end = source.indexOf(endMarker, start);
  if (end < 0) throw new Error(`board-tools.js 里找不到 ${label} 的终点`);
  return source.slice(start, end);
}

function loadRuntime() {
  const boardSource = readSource(boardToolsPath, 'src/board-tools.js');
  const toolsFunctionSource = readSource(toolsFunctionPath, 'src/static/js/toolsFunction.js');
  const geometrySource = readSource(geometryPath, 'src/static/js/geometry.js');

  const gridSpecStartMarker = '  const parseGridSpec = text => {';
  const gridSpecStart = boardSource.indexOf(gridSpecStartMarker);
  if (gridSpecStart < 0) throw new Error('board-tools.js 里找不到 parseGridSpec 的起点');
  const gridTemplateComment = boardSource.indexOf('网格模板', gridSpecStart);
  if (gridTemplateComment < 0) throw new Error('board-tools.js 里找不到 parseGridSpec 的终点');
  const gridSpecEnd = boardSource.lastIndexOf('  /**', gridTemplateComment);
  if (gridSpecEnd < gridSpecStart) throw new Error('board-tools.js 里找不到 parseGridSpec 的终点');
  const gridSpecSource = boardSource.slice(gridSpecStart, gridSpecEnd);
  const parseGmtSource = extractBetween(
    boardSource,
    '  window.parseGmt = text => {',
    '  const loadGmt = text => {',
    'parseGmt',
  );

  const sandbox = {
    console,
    setTimeout,
    clearTimeout,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  vm.runInContext(toolsFunctionSource, sandbox, {filename: toolsFunctionPath});
  vm.runInContext('globalThis.ToolsFunction = ToolsFunction;', sandbox);
  vm.runInContext(geometrySource, sandbox, {filename: geometryPath});
  vm.runInContext('globalThis.GeometryElementManager = GeometryElementManager;', sandbox);

  const prelude = [
    extractConst(boardSource, 'GRID_DEFAULT_UNIT'),
    extractConst(boardSource, 'GRID_MAX_SIZE'),
    gridSpecSource,
    parseGmtSource,
  ].join('\n');
  vm.runInContext(prelude, sandbox, {filename: boardToolsPath});

  if (typeof sandbox.window.parseGmt !== 'function') throw new Error('parseGmt 没有成功载入');
  if (typeof sandbox.GeometryElementManager !== 'function') throw new Error('GeometryElementManager 没有成功载入');
  return {parseGmt: sandbox.window.parseGmt, GeometryElementManager: sandbox.GeometryElementManager};
}

function main() {
  const {parseGmt, GeometryElementManager} = loadRuntime();
  const levels = JSON.parse(readSource(levelsPath, 'data/levels.json'));
  if (!Array.isArray(levels)) throw new Error('data/levels.json 不是数组');

  const invalidLevels = [];
  const errors = [];
  let loaded = 0;

  for (const level of levels) {
    const key = `${level.pack || '?'}/${level.id || '?'}`;
    const file = path.join(root, 'data', level.file || '');
    try {
      if (!level.file) throw new Error('缺少 file 字段');
      const gmt = readSource(file, key);
      const parsed = parseGmt(gmt);
      const manager = new GeometryElementManager();
      manager.loadStorage(parsed.elements);
      const invalid = manager.getAllByOrder()
        .filter(element => typeof element.getValid === 'function' && !element.getValid())
        .map(element => element.getId());
      if (invalid.length) invalidLevels.push({level: key, file: level.file, invalid});
      loaded++;
    } catch (error) {
      errors.push({level: key, file: level.file, message: error && error.message ? error.message : String(error)});
    }
  }

  console.log(`关卡总数：${levels.length}`);
  console.log(`成功载入：${loaded}`);
  console.log(`解析 / 加载错误：${errors.length}`);
  errors.forEach(item => console.log(`  [错误] ${item.level} (${item.file})：${item.message}`));
  console.log(`发现失效对象的关卡：${invalidLevels.length}`);
  invalidLevels.forEach(item => {
    console.log(`  ${item.level} (${item.file})：${item.invalid.join('、')}`);
  });

  if (errors.length || (strict && invalidLevels.length)) process.exitCode = 1;
}

try {
  main();
} catch (error) {
  console.error(`[关卡核验失败] ${error && error.message ? error.message : String(error)}`);
  process.exitCode = 1;
}
