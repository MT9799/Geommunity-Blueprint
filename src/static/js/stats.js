/* stats.js —— 本机使用统计与绘制预设（时长累计 / 样式持久化）
 *
 * 只统计时长，不上传、不关联身份；数据存在 localStorage 的 geombp-stats。
 * 每 30 秒落盘一次，页面隐藏 / 离开时也落盘，避免直接关页丢掉最后一段。
 * 页面按 mode 分摊：level.html = 游玩，board.html?mode=maker = 制题，
 * board.html?mode=solver = 搜索；其它页面只计入总时长。
 *
 * 绘制预设存在 geombp-style-presets：点 / 线 / 圆各一组，长度 / 角度 / 面积
 * 各自独立一组。首页统计页与画板共用同一份读写逻辑。
 */
(function (global) {
    'use strict';

    const KEY = 'geombp-stats';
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

    global.geombpStats = {KEY: KEY, read: read, flush: flush, add: add, slotOf: slotOf};

    /** 绘制预设：六类对象各自独立，默认值与白名单校验都集中在这里 */
    const STYLE_PRESETS_KEY = 'geombp-style-presets';
    const STYLE_WIDTHS = [0.5, 0.75, 1, 1.25, 1.5];
    const STYLE_TYPES = ['point', 'line', 'circle', 'metricLength', 'metricAngle', 'metricArea'];
    const STYLE_DEFAULT = {
        point: {colorChoice: 'auto', color: '#191919', width: 0.75, showName: true, labelAngle: -45},
        line: {colorChoice: 'auto', color: '#191919', width: 0.75, showName: false, dashed: false, mark: 0, labelAngle: -45},
        circle: {colorChoice: 'auto', color: '#191919', width: 0.75, showName: false, dashed: false, labelAngle: -45},
        metricLength: {color: '#008000', width: 0.5, fontSize: 15, decimals: 2, showName: true},
        metricAngle: {color: '#008000', width: 0.5, fontSize: 15, decimals: 2, angleRadiusLevel: 3, showName: true},
        metricArea: {color: '#008000', width: 0.5, fontSize: 15, decimals: 2, fillOpacity: 0.1, showName: true},
    };
    const isColor = value => typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : null;
    const isWidth = value => STYLE_WIDTHS.includes(value) ? value : null;
    const STYLE_SPECS = {
        point: {
            colorChoice: value => ['auto', 'color', 'autoPlayMode'].includes(value) ? value : null,
            color: isColor, width: isWidth,
            showName: value => typeof value === 'boolean' ? value : null,
            labelAngle: value => Number.isFinite(value) && value >= -180 && value <= 180 ? value : null,
        },
        line: {
            colorChoice: value => ['auto', 'color', 'autoPlayMode'].includes(value) ? value : null,
            color: isColor, width: isWidth,
            showName: value => typeof value === 'boolean' ? value : null,
            dashed: value => typeof value === 'boolean' ? value : null,
            mark: value => Number.isInteger(value) && value >= 0 && value <= 6 ? value : null,
            labelAngle: value => Number.isFinite(value) && value >= -180 && value <= 180 ? value : null,
        },
        circle: {
            colorChoice: value => ['auto', 'color', 'autoPlayMode'].includes(value) ? value : null,
            color: isColor, width: isWidth,
            showName: value => typeof value === 'boolean' ? value : null,
            dashed: value => typeof value === 'boolean' ? value : null,
            labelAngle: value => Number.isFinite(value) && value >= -180 && value <= 180 ? value : null,
        },
        metricLength: {
            color: isColor, width: isWidth,
            fontSize: value => Number.isFinite(value) && value >= 6 && value <= 72 ? value : null,
            decimals: value => Number.isInteger(value) && value >= 0 && value <= 15 ? value : null,
            showName: value => typeof value === 'boolean' ? value : null,
        },
        metricAngle: {
            color: isColor, width: isWidth,
            fontSize: value => Number.isFinite(value) && value >= 6 && value <= 72 ? value : null,
            decimals: value => Number.isInteger(value) && value >= 0 && value <= 15 ? value : null,
            angleRadiusLevel: value => Number.isInteger(value) && value >= 1 && value <= 5 ? value : null,
            showName: value => typeof value === 'boolean' ? value : null,
        },
        metricArea: {
            color: isColor, width: isWidth,
            fontSize: value => Number.isFinite(value) && value >= 6 && value <= 72 ? value : null,
            decimals: value => Number.isInteger(value) && value >= 0 && value <= 15 ? value : null,
            fillOpacity: value => Number.isFinite(value) && value >= 0 && value <= 1 ? value : null,
            showName: value => typeof value === 'boolean' ? value : null,
        },
    };

    const clone = value => JSON.parse(JSON.stringify(value));

    function defaultsOf(type) {
        return STYLE_DEFAULT[type] ? clone(STYLE_DEFAULT[type]) : {};
    }

    function allDefaults() {
        const out = {};
        STYLE_TYPES.forEach(type => { out[type] = defaultsOf(type); });
        return out;
    }

    function readSavedPresets() {
        try {
            const saved = JSON.parse(localStorage.getItem(STYLE_PRESETS_KEY) || 'null');
            return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
        } catch (error) {
            return {};
        }
    }

    function readPresets() {
        const out = allDefaults();
        const saved = readSavedPresets();
        STYLE_TYPES.forEach(type => {
            const values = saved[type];
            if (!values || typeof values !== 'object' || Array.isArray(values)) return;
            // 旧会话里混入的制题器 / 求解器关卡配色（autoPlayMode）不读回自由画板预设：
            // 否则首页点的预览会变深红、自由画板点的默认标签也可能一起被关掉
            if (type === 'point' || type === 'line' || type === 'circle') {
                if (values.colorChoice === 'autoPlayMode') return;
            }
            Object.entries(STYLE_SPECS[type]).forEach(([key, validate]) => {
                const value = validate(values[key]);
                if (value !== null) out[type][key] = value;
            });
        });
        return out;
    }

    function savedPresetKeys(type) {
        const saved = readSavedPresets()[type];
        return saved && typeof saved === 'object' && !Array.isArray(saved) ? Object.keys(saved) : [];
    }

    function replaceValues(target, values) {
        Object.keys(target).forEach(key => { delete target[key]; });
        Object.assign(target, values);
    }

    /** 页面启动时把已保存预设并进 geometryStyle（保留对象引用）；types 限定只恢复指定类型 */
    function restoreStylePresets(style, types) {
        const saved = readPresets();
        const allowed = Array.isArray(types) ? types : STYLE_TYPES;
        allowed.forEach(type => {
            if (!STYLE_TYPES.includes(type) || !saved[type]) return;
            if (!style[type] || typeof style[type] !== 'object') style[type] = {};
            replaceValues(style[type], saved[type]);
        });
        return style;
    }

    function writePresets(style, types) {
        const data = {};
        const allowed = Array.isArray(types) ? types : STYLE_TYPES;
        allowed.forEach(type => {
            if (!STYLE_TYPES.includes(type)) return;
            const values = style && style[type];
            if (!values || typeof values !== 'object') return;
            data[type] = {};
            Object.keys(STYLE_SPECS[type]).forEach(key => {
                if (values[key] !== undefined) data[type][key] = values[key];
            });
        });
        // 只更新本次允许写入的类型，避免临时预设把缓存里原有配置整份覆盖掉
        const saved = readSavedPresets();
        allowed.forEach(type => {
            if (data[type]) saved[type] = data[type];
        });
        try { localStorage.setItem(STYLE_PRESETS_KEY, JSON.stringify(saved)); } catch (error) { /* 隐私模式忽略 */ }
    }

    function setPreset(style, type, patch) {
        if (!STYLE_TYPES.includes(type) || !style) return;
        if (!style[type] || typeof style[type] !== 'object') style[type] = defaultsOf(type);
        Object.assign(style[type], patch || {});
        writePresets(style, [type]);
    }

    function resetPreset(style, type) {
        if (!STYLE_TYPES.includes(type) || !style) return;
        if (!style[type] || typeof style[type] !== 'object') style[type] = {};
        replaceValues(style[type], defaultsOf(type));
        writePresets(style, [type]);
    }

    const metricPresetKey = metricType => metricType === 'd' ? 'metricAngle'
        : metricType === 'a' ? 'metricArea' : 'metricLength';

    /** 按钮 / 首页预览用的实际样例样式：autoPlayMode 映射为关卡配色 */
    const sampleStyleOf = (type, preset) => {
        const style = Object.assign({}, preset || {});
        if (style.colorChoice === 'autoPlayMode') {
            style.color = type === 'point' ? '#b30000' : '#808080';
        }
        return style;
    };

    global.geombpStylePresets = {
        KEY: STYLE_PRESETS_KEY,
        WIDTHS: STYLE_WIDTHS.slice(),
        TYPES: STYLE_TYPES.slice(),
        defaultsOf, allDefaults, read: readPresets, savedKeys: savedPresetKeys,
        restore: restoreStylePresets, write: writePresets, set: setPreset, reset: resetPreset,
        metricPresetKey, sampleStyleOf,
    };
})(window);
