/* storageLoad.js */

/**
 * 撤销历史的一档：只记与上一档的差异（增量快照），完整 {elements, lists, grid}
 * 在第一次被读取时沿链按需展开并缓存。
 *
 * 导入 / 载入几万个对象时，若每档都存「从第 0 个到这一档」的完整累积数组，
 * 内存与耗时都是 1+2+…+N = O(N²)（3.5 万行直接卡退）；
 * 改成每档只存这一档新加 / 改动的对象后，整条历史总共 O(N)。
 * 读取接口（step.elements / step.lists / step.grid / JSON.stringify）与原完整快照一致，
 * StorageManager 之外的调用方无需改动。
 */
class StorageStep {
    constructor(prev, patch) {
        this._prev = prev || null;
        this._patch = patch || {};
        this._resolved = null;
    }
    get elements() { return this.resolve().elements; }
    get lists() { return this.resolve().lists; }
    get grid() { return this.resolve().grid; }
    // JSON.stringify 时展开成完整快照，兼容所有按「完整快照栈」读取的旧逻辑
    toJSON() { return this.resolve(); }
    /** 沿链展开到这一档；只缓存目标档，中间档用完即弃，避免把整条链都缓存成 O(N²) */
    resolve() {
        if (this._resolved) return this._resolved;
        const chain = [];
        let node = this;
        while (node && !node._resolved) {
            chain.push(node);
            node = node._prev;
        }
        const base = node ? node._resolved : {elements: [], lists: {}, grid: null};
        // 一次性在单个可变数组上推进到目标档，绝不在每一档都 concat 出一份完整数组：
        // 后者从空缓存展开几万档时会产生几万个长度递增的数组（累计数 GB 临时分配），
        // 正是「导入大 gmt 后点一下撤回就爆内存」的根因
        this._resolved = applyStoragePatchChain(base, chain);
        return this._resolved;
    }
    forgetResolved() { this._resolved = null; }
}

const normalizeStorageSnapshot = snapshot => {
    if (Array.isArray(snapshot)) return {elements: snapshot.slice(), lists: {}, grid: null};
    return {
        elements: (snapshot?.elements || []).slice(),
        lists: snapshot?.lists || {},
        grid: snapshot?.grid || null,
    };
};

/**
 * 从 base 起按正序把一整条增量补丁链推进到目标档，只产出一份完整快照。
 * 全程在单个可变 elements 数组与 lists 上原地推进（add / listsAdd 用 push），
 * 不在每一档都 concat 出一份完整数组 —— 这是 O(N) 而非逐档 O(N²)，
 * 从空缓存展开几万档也不会产生数 GB 临时分配。
 * @param {{elements: any[], lists: Object, grid: any}} base
 * @param {StorageStep[]} chain 从目标档往回收集，需反转成正序应用
 */
function applyStoragePatchChain(base, chain) {
    const elements = (base.elements || []).slice();
    const lists = {};
    for (const [key, value] of Object.entries(base.lists || {})) {
        lists[key] = Array.isArray(value) ? value.slice() : value;
    }
    let grid = base.grid || null;
    for (let index = chain.length - 1; index >= 0; index--) {
        const patch = chain[index]._patch;
        if (patch.replace) {
            elements.length = 0;
            for (let i = 0; i < patch.replace.length; i++) elements.push(patch.replace[i]);
        } else {
            if (patch.remove && patch.remove.length) {
                const removed = new Set(patch.remove);
                let write = 0;
                for (let i = 0; i < elements.length; i++) {
                    if (!removed.has(elements[i].id)) elements[write++] = elements[i];
                }
                elements.length = write;
            }
            if (patch.update && patch.update.length) {
                const updated = new Map();
                patch.update.forEach(item => { if (item && item.id) updated.set(item.id, item); });
                for (let i = 0; i < elements.length; i++) {
                    const hit = updated.get(elements[i].id);
                    if (hit) elements[i] = hit;
                }
            }
            if (patch.add && patch.add.length) {
                for (let i = 0; i < patch.add.length; i++) elements.push(patch.add[i]);
            }
        }
        // lists 两种语义：lists 覆盖指定栏（普通作图 / 精确差异），listsAdd 往指定栏追加（导入逐档）
        if (patch.lists) {
            Object.entries(patch.lists).forEach(([key, value]) => {
                lists[key] = Array.isArray(value) ? value.slice() : value;
            });
        }
        if (patch.listsAdd) {
            Object.entries(patch.listsAdd).forEach(([key, value]) => {
                if (!Array.isArray(value) || !value.length) return;
                if (!lists[key]) lists[key] = [];
                for (let i = 0; i < value.length; i++) lists[key].push(value[i]);
            });
        }
        if (patch.hasGrid) grid = patch.grid || null;
    }
    return {elements: elements, lists: lists, grid: grid};
}

/** 两个对象字典是否完全一致（含 base / superstructureId 等嵌套字段） */
function sameStorageElement(a, b) {
    if (a === b) return true;
    if (!a || !b) return false;
    const keys = Object.keys(a);
    if (keys.length !== Object.keys(b).length) return false;
    for (const key of keys) {
        if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
        const va = a[key];
        const vb = b[key];
        if (va === vb) continue;
        if (va && vb && typeof va === 'object' && typeof vb === 'object') {
            if (JSON.stringify(va) !== JSON.stringify(vb)) return false;
        } else {
            return false;
        }
    }
    return true;
}

/** 由上一档的完整快照算出到下一档的最小增量补丁 */
function diffStorageSnapshots(prev, next) {
    if (!prev) {
        return {replace: next.elements, lists: next.lists, hasGrid: true, grid: next.grid};
    }
    const prevElements = prev.elements || [];
    const nextElements = next.elements || [];
    const prevById = new Map(prevElements.map(item => [item.id, item]));
    const nextById = new Map(nextElements.map(item => [item.id, item]));
    const patch = {};
    const removed = prevElements.filter(item => !nextById.has(item.id)).map(item => item.id);
    if (removed.length) patch.remove = removed;
    const added = [];
    const updated = [];
    nextElements.forEach(item => {
        const before = prevById.get(item.id);
        if (!before) added.push(item);
        else if (!sameStorageElement(before, item)) updated.push(item);
    });
    // 顺序口径：共同对象的相对顺序不变、新增对象全在末尾时，才能用「删 + 改 + 末尾加」表达；
    // 否则（删掉又用同名重建、对象重排等罕见情形）整档 replace，保证与完整快照逐字一致
    let orderOk = true;
    let seenAdded = false;
    let commonPrev = 0;
    for (const item of nextElements) {
        if (!prevById.has(item.id)) { seenAdded = true; continue; }
        if (seenAdded) { orderOk = false; break; }
        while (commonPrev < prevElements.length && !nextById.has(prevElements[commonPrev].id)) commonPrev++;
        if (commonPrev >= prevElements.length || prevElements[commonPrev].id !== item.id) {
            orderOk = false;
            break;
        }
        commonPrev++;
    }
    if (!orderOk) {
        patch.replace = nextElements;
    } else {
        if (updated.length) patch.update = updated;
        if (added.length) patch.add = added;
    }
    const prevLists = prev.lists || {};
    const nextLists = next.lists || {};
    const changedLists = {};
    const keys = new Set([...Object.keys(prevLists), ...Object.keys(nextLists)]);
    keys.forEach(key => {
        const before = Array.isArray(prevLists[key]) ? prevLists[key] : [];
        const now = Array.isArray(nextLists[key]) ? nextLists[key] : [];
        if (before.length !== now.length || now.some((id, index) => id !== before[index])) {
            changedLists[key] = now;
        }
    });
    if (Object.keys(changedLists).length) patch.lists = changedLists;
    if (JSON.stringify(prev.grid || null) !== JSON.stringify(next.grid || null)) {
        patch.hasGrid = true;
        patch.grid = next.grid || null;
    }
    return patch;
}

// 序列化时的短字段名（增量历史也要尽量小，避免记录体积反弹）
const STORAGE_PATCH_FIELDS = {
    add: 'a', remove: 'r', update: 'u', replace: 'p',
    lists: 'l', listsAdd: 'la', grid: 'g', hasGrid: 'hg',
};

const encodeStoragePatch = patch => {
    const row = {};
    for (const [key, short] of Object.entries(STORAGE_PATCH_FIELDS)) {
        if (patch[key] !== undefined) row[short] = patch[key];
    }
    return row;
};

const decodeStoragePatch = row => {
    const patch = {};
    if (!row || typeof row !== 'object') return patch;
    // STORAGE_PATCH_FIELDS 是「全名 -> 短名」，编码读全名、解码读短名
    for (const [key, short] of Object.entries(STORAGE_PATCH_FIELDS)) {
        if (row[short] !== undefined) patch[key] = row[short];
    }
    return patch;
};

/**
 * 几何元素全存储
 */
class StorageManager {
    constructor() {
        this.repository = [];
        this.pointer = -1;
        this.status = false;
        // 最近展开过的几档完整快照（LRU）：撤销 / 重做沿链走一档即可，
        // 全部保留会让 N 档历史又退回 O(N²) 内存
        this._cache = [];
    }

    _remember(step) {
        if (!step || !step._resolved) return;
        const at = this._cache.indexOf(step);
        if (at >= 0) this._cache.splice(at, 1);
        this._cache.push(step);
        while (this._cache.length > 4) this._cache.shift().forgetResolved();
    }

    /**
     * 存储
     * @param {any} snapshot 完整快照（几何对象数组，或 {elements, lists, grid}），或现成的 StorageStep
     */
    append(snapshot) {
        if (!this.status) return;
        this.pointer++;
        let step;
        if (snapshot instanceof StorageStep) {
            // 导入 / 载入逐档铺历史：调用方已按 O(1) 造好增量档，不必展开上一档做 diff
            step = snapshot;
        } else {
            const prevStep = this.pointer > 0 ? this.repository[this.pointer - 1] : null;
            const prev = prevStep ? prevStep.resolve() : null;
            const next = normalizeStorageSnapshot(snapshot);
            step = new StorageStep(prevStep, diffStorageSnapshots(prev, next));
            // 手头就是这一档的完整快照，直接缓存省一次重算
            step._resolved = next;
        }
        // 截断重做后继时，缓存里可能还有被丢掉的档，一并清掉（追加到末尾时跳过扫描）
        if (this.pointer < this.repository.length) this._cache = [];
        this.repository.splice(this.pointer, Infinity, step);
        this._remember(step);
    }

    /**
     * 快照浅拷贝
     * 兼容两种格式：早期的「元素数组」与现在的「元素 + 选定栏」对象
     * @param {any} snapshot
     * @returns {any}
     */
    copy(snapshot) {
        if (Array.isArray(snapshot)) return [...snapshot];
        const lists = {};
        const snapshotLists = snapshot?.lists || {};
        for (const [key, value] of Object.entries(snapshotLists)) lists[key] = [...value];
        // grid：网格信息（{m, n, unit, style} 或 null）—— 不带上它的话，撤销 / 重做之后
        // 网格对象回来了、网格标记却丢了（导出不再带 #grid= 行、求解器也不认这是网格模式）
        return {elements: [...(snapshot?.elements || [])], lists: lists, grid: snapshot?.grid || null};
    }

    /**
     * 恢复
     * @returns {any}
     */
    restore() {
        if (this.pointer === 0) return;
        this.pointer--;
        const step = this.repository[this.pointer];
        const snapshot = this.copy(step);
        // resolve() 会把这一档的完整快照缓存在 step._resolved；必须纳入 LRU，
        // 否则每撤回一次就永久多留一份 N 元素的快照（大图连撤会爆内存）
        this._remember(step);
        return snapshot;
    }

    /**
     * 重做
     * @returns {any}
     */
    redo() {
        if (this.pointer === this.repository.length) return;
        this.pointer++;
        const step = this.repository[this.pointer];
        const snapshot = this.copy(step);
        // 同 restore：redo 展开出来的快照也要受 LRU 约束，不能无限累积
        this._remember(step);
        return snapshot;
    }

    /**
     * 获取指针状态
     * @returns {[boolean, boolean]} top-bottom
     */
    getPointerStatus() {
        const len = this.repository.length;
        const list = new Array();
        if (this.pointer + 1 === len) {
            list.push(true);
        }else{
            list.push(false);
        }
        if (this.pointer <= 0) {
            list.push(true);
        }else{
            list.push(false);
        }
        return list;
    }

    /**
     * 重置
     */
    clear() {
        this.repository = [];
        this.pointer = -1;
        this._cache = [];
    }

    /**
     * 使能
     * @param {boolean} bool
     */
    setStatus(bool) {
        this.status = bool;
    }

    /**
     * 序列化
     * v3 增量格式：每档只写与上档的差异，整份历史 O(N)；
     * 旧格式（repository 每档是完整快照）仍能由 deserialization 读入
     * @returns {string} JSON
     */
    serialization() {
        return JSON.stringify({
            v: 3,
            repository: this.repository.map(step => encodeStoragePatch(step._patch)),
            pointer: this.pointer,
            status: this.status,
        });
    }

    /**
     * 反序列化
     * @param {string} json
     */
    deserialization(json) {
        const dict = JSON.parse(json);
        // 存进来的是空值（如字符串 "null"）时当作没有记录，避免解析后取属性报错
        if (!dict) return;
        this.clear();
        this.pointer = typeof dict.pointer === 'number' ? dict.pointer : -1;
        this.status = !!dict.status;
        const rows = Array.isArray(dict.repository) ? dict.repository : [];
        let prev = null;
        let prevFull = null;
        rows.forEach(row => {
            // v3 已经是增量补丁；旧格式是完整快照，就地 diff 成增量链（不再各自存一份累积数组）
            const patch = dict.v === 3 ? decodeStoragePatch(row)
                : diffStorageSnapshots(prevFull, normalizeStorageSnapshot(row));
            const step = new StorageStep(prev, patch);
            this.repository.push(step);
            prev = step;
            prevFull = dict.v === 3 ? null : normalizeStorageSnapshot(row);
        });
        if (this.repository.length) this._remember(this.repository[this.repository.length - 1]);
    }
}

/**
 * 步数存储
 */
class MovesStorageManager {
    constructor() {
        this.repository = [];
        this.pointer = -1;
        this.status = false;
    }

    /**
     * 存储
     * @param {{string: number}} moveDict
     */
    append(moveDict) {
        if (!this.status) return;
        this.pointer++;
        // 浅拷贝避免同一对象引用
        const copyDict = Object.assign({}, moveDict);
        // 删除后继列表元素并添加新元素
        this.repository.splice(this.pointer, Infinity, copyDict);
    }

    /**
     * 读取
     * @returns {{string: number}}
     */
    get() {
        const copy = Object.assign({}, this.repository[this.pointer]);
        return copy;
    }

    /**
     * 恢复
     * @returns {{string: number}}
     */
    restore() {
        if (this.pointer === 0) return;
        this.pointer--;
        const copy = Object.assign({}, this.repository[this.pointer]);
        return copy;
    }

    /**
     * 重做
     * @returns {{string: number}}
     */
    redo() {
        if (this.pointer === this.repository.length) return;
        this.pointer++;
        const copy = Object.assign({}, this.repository[this.pointer]);
        return copy;
    }

    /**
     * 重置
     */
    clear() {
        this.repository = [];
        this.pointer = -1;
    }

    /**
     * 使能
     * @param {boolean} bool
     */
    setStatus(bool) {
        this.status = bool;
    }

    /**
     * 序列化
     * @returns {string} JSON
     */
    serialization() {
        const dict = {};
        dict.repository = this.repository;
        dict.pointer = this.pointer;
        dict.status = this.status;
        const json = JSON.stringify(dict);
        return json;
    }

    /**
     * 反序列化
     * @param {string} json
     */
    deserialization(json) {
        const dict = JSON.parse(json);
        // 存进来的是空值（如字符串 "null"）时当作没有记录，避免解析后取属性报错
        if (!dict) return;
        this.repository = dict.repository;
        this.pointer = dict.pointer;
        this.status = dict.status;
    }
}
