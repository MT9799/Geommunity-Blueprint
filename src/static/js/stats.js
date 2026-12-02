/* stats.js —— 本机使用统计（时长累计）
 *
 * 只统计时长，不上传、不关联身份；数据存在 localStorage 的 eurevival-stats。
 * 每 30 秒落盘一次，页面隐藏 / 离开时也落盘，避免直接关页丢掉最后一段。
 * 页面按 mode 分摊：level.html = 游玩，board.html?mode=maker = 制题，
 * board.html?mode=solver = 搜索；其它页面只计入总时长。
 */
(function (global) {
    'use strict';

    const KEY = 'eurevival-stats';
    const SLOTS = ['total', 'play', 'maker', 'search'];

    const blank = () => ({total: 0, play: 0, maker: 0, search: 0});

    function read() {
        const out = blank();
        try {
            const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
            SLOTS.forEach(key => {
                if (Number.isFinite(raw[key]) && raw[key] >= 0) out[key] = raw[key];
            });
        } catch (error) { /* 数据坏了就当没有 */ }
        return out;
    }

    function write(data) {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (error) { /* 隐私模式下写不进去，忽略 */ }
    }

    function slotOf() {
        const path = (global.location && global.location.pathname || '').toLowerCase();
        const name = path.split('/').pop() || 'index.html';
        const mode = new URLSearchParams(global.location ? global.location.search : '').get('mode') || '';
        if (name === 'level.html') return 'play';
        if (name === 'board.html' && mode === 'maker') return 'maker';
        // 求解器页面只计入总时长：搜索时长由求解器按实际跑 worker 的时间单独上报
        return null;
    }

    /** 单独累加某个分项（求解器实际搜索时间） 过程函数 */
    function add(slot, ms) {
        if (!SLOTS.includes(slot) || !(Number.isFinite(ms) && ms > 0)) return;
        const data = read();
        data[slot] += ms;
        write(data);
    }

    let lastAt = Date.now();
    let currentSlot = slotOf();

    function flush() {
        const now = Date.now();
        const delta = now - lastAt;
        lastAt = now;
        // 切后台很久再回来时 delta 可能异常大（休眠 / 系统时间改动），丢弃这一段
        if (!(delta > 0) || delta > 6 * 3600 * 1000) return;
        const data = read();
        data.total += delta;
        if (currentSlot) data[currentSlot] += delta;
        write(data);
    }

    if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) flush();
            else lastAt = Date.now();
        });
        global.addEventListener('pagehide', flush);
        global.addEventListener('beforeunload', flush);
        setInterval(() => { if (!document.hidden) flush(); }, 30000);
    }

    global.eurevivalStats = {KEY: KEY, read: read, flush: flush, add: add, slotOf: slotOf};
})(window);
