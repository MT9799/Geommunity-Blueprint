/* editToolBag.js */

/**
 * 移动工具里「选中就能直接拖」的图形，实际要挪哪些点 过程函数
 * 同时供标记校验（能不能标 movepoints）与近邻优先级（底层点要不要置顶）复用，
 * 三处必须同一口径，否则会出现「能标记但拖不动 / 点被线抢走」
 * @param {Object} element 几何对象
 * @returns {Object[]} 真正要改坐标的自由点；不可拖时返回空数组
 */
window.moveToolDraggablePointsOf = element => {
    if (!element) return [];
    const type = element.getType?.();
    const base = element.getBase?.() || {};
    const figure = Array.isArray(base.figure) ? base.figure : [];
    // 点本身：自由点与线上点都会真的移动（交点 / 中点这类构造点拖不动）
    if (type === 'point') {
        return ['none', 'online'].includes(base.type) ? [element] : [];
    }
    if (!figure.length) return [];
    const isFree = item => item?.getType?.() === 'point' && item.getBase?.()?.type === 'none';
    // 垂线 / 平行线：定义里是「经过的点 + 方向线」，只挪那个自由点，方向保持不变
    if (base.type === 'perpendicular' || base.type === 'parallel') {
        const point = figure.find(isFree);
        const rest = figure.filter(item => item !== point);
        return point && rest.length && rest.every(item => item.getType?.() === 'line') ? [point] : [];
    }
    // 圆规：圆心是最后一个点（复制圆规是第一个点），半径由其余两点决定，绝不能跟着挪
    if (base.type === 'compass' || base.type === 'copyCompass') {
        const center = figure[base.type === 'compass' ? 2 : 0];
        return isFree(center) ? [center] : [];
    }
    // 原有口径：定义点全是自由点 / 依附于本图形的在线点等时整体平移
    const figureIds = new Set(figure.map(item => item.getId()));
    const isDependentOnSelfOrFigure = item => {
        const itemBase = item.getBase?.();
        if (!itemBase || !Array.isArray(itemBase.bases)) return false;
        return itemBase.bases.some(parent => {
            const parentId = typeof parent?.getId === 'function' ? parent.getId() : null;
            return parentId === element.getId() || figureIds.has(parentId);
        });
    };
    const draggable = figure.every(item =>
        item.getType?.() === 'point'
        && (item.getBase?.()?.type === 'none' || isDependentOnSelfOrFigure(item)));
    if (!draggable) return [];
    return figure.filter(item => item.getBase?.()?.type === 'none');
};

class MoveTool {
    constructor() {
        this.toolName = 'move';
    }

    /**
     * 移动工具操作 过程函数
     * @param {string} type
     * @param {number} x
     * @param {number} y
     */
    toolEvent(type, oriX, oriY) {
        const x = (oriX - transform.x) / transform.scale;
        const y = (oriY - transform.y) / transform.scale;
        
        if (type === "start") {
            this.startEventFunctionMove(x, y);
        }else if (type === "draw") {
            this.drawEventFunctionMove(oriX, oriY);
        }else if (type === "drawComplete") {
            this.drawCompleteEventFunctionMove();
        }
    }

    /**
     * 拖拽结束 过程函数
     * 拖拽点会改变图形坐标，把这一步记入撤销/重做历史（一次拖拽只记一次）
     */
    drawCompleteEventFunctionMove() {
        if (!this.movedFlag) return;
        this.movedFlag = false;
        // 触发存储事件
        const event = new CustomEvent("storage", {
            detail: {
                type: "move",
            },
        });
        window.dispatchEvent(event);
    }
    
    /**
     * 开始 过程函数
     * @param {number} x
     * @param {number} y
     */
    startEventFunctionMove(x, y) {
        if (subTool === "moveView") {
            geometryManager.deleteTool(this.toolName);
            return;
        }
        // 按住 Ctrl / Cmd 点：加选（不先清空选中栏），见下面
        const multi = typeof window !== 'undefined' && !!window.multiSelectModifier;
        // 点 / 线 / 圆放在一起比距离：光标压着哪个就拖哪个
        //（原来点是「半径内有就先选」，于是光标明明压在线上，附近随便一个点也会把它抢走 ——
        // 与 near 的距离优先口径统一）
        const [pickedId] = geometryManager.near([x, y], ["point", "line", "circle", "measurement"]);
        if (!pickedId) {
            // 点在空白处：清空选中栏（多选也一起清掉）
            if (!multi) geometryManager.deleteTool(this.toolName);
            return;
        }
        // 光标下是**已经在选中栏里**的对象：保留整条选中栏 —— 多选之后直接拖动就该一起走。
        // 原来这里进门先清空再重选，于是拖其中一个就把多选丢了、只剩它自己动
        const inSelection = geometryManager.ifIdInCache(this.toolName, pickedId);
        if (!multi && !inSelection) geometryManager.deleteTool(this.toolName);
        // 多选：再点一次已选中的就把它从选中栏里去掉，否则用下一个空闲键加进去
        //（选中栏是一张 map，键不同就能并存：choice、choice2…，与网格那一块同一个机制）
        if (multi) {
            // ifIdInCache 是（tool, id）两个参数：只传 id 时 tool 会拿到对象 id，永远为 false
            if (geometryManager.ifIdInCache(this.toolName, pickedId)) {
                geometryManager.deleteToolQuote(this.toolName, pickedId);
            }else{
                const used = Object.keys(geometryManager.choice?.[this.toolName] || {});
                const key = ['choice', 'choice2', 'choice3', 'choice4', 'choice5', 'choice6', 'choice7', 'choice8']
                    .find(name => !used.includes(name)) || `choice${used.length + 1}`;
                geometryManager.addToolObject(this.toolName, key, "quote", pickedId);
            }
            return;
        }
        const picked = geometryManager.get(pickedId);
        if (picked && picked.getType() === "point") {
            // 已经选着它：保持整条选中栏不动（拖动时整批一起走；取消选中有「点空白」与 Ctrl 点两途）
            if (inSelection) return;
            geometryManager.addToolObject(this.toolName, "choice", "quote", pickedId);
            return;
        }
        if (inSelection) return;
        // 网格当作一整块：点到任意一条格线就把整块都选上（样式一次改一整块）
        const gridIds = (typeof window.isGridObjectId === 'function' && window.isGridObjectId(pickedId)
            && typeof geometryElementLists !== 'undefined' && geometryElementLists.grid)
            ? [...geometryElementLists.grid].filter(id => /^gS[XY]\d+$/.test(id))
            : [];
        if (gridIds.length) {
            // 选中栏是一张 map：键不同就能并存（第一条用 choice，其余 choice2、choice3…）
            gridIds.forEach((id, index) => {
                geometryManager.addToolObject(this.toolName, index === 0 ? "choice" : `choice${index + 1}`, "quote", id);
            });
        }else{
            geometryManager.addToolObject(this.toolName, "choice", "quote", pickedId);
        }
    }
    
    /**
     * 图形的自由定义点 过程函数
     * 图形的定义点（base.figure）全是自由点（坐标为 none 的点）时，拖着图形就能整体平移：
     * 把这些定义点一起挪，依此作出的直线 / 线段 / 圆会跟着走。
     * 圆弧 / 半圆会带几个「从属点」：圆弧的端点是压在弧上的 Linepoint（online，由这条弧决定）、
     * 半圆的中点是两端点的中点（middlePoint，由这两端自由点决定）。它们本身不是自由点，
     * 但跟着弧 / 端点走，所以只要从属点只依赖「这条图形自身」或「图形里其它定义点」，
     * 整体就仍能被自由点平移 —— 只返回真正能平移的自由点即可。
     * @param {Object} element 图形对象
     * @returns {Object[]} 可以一起平移的自由点；条件不满足时返回空数组
     */
    freeDefinitionPoints(element) {
        // 口径统一在 window.moveToolDraggablePointsOf：垂线 / 平行线按经过的自由点拖，
        // 圆规只按圆心拖，普通图形仍是「定义点全可拖才整体平移」
        return typeof window.moveToolDraggablePointsOf === 'function'
            ? window.moveToolDraggablePointsOf(element) : [];
    }
    
    /**
     * 选中栏里的全部对象 过程函数
     * 移动工具支持多选（Ctrl+A 全选、按住 Ctrl 点加选）：选中栏是一张 map，键不同就能并存
     * （choice / choice2 / choice3…，与网格那一块同一个机制）
     * @returns {Object[]}
     */
    selectedElements() {
        const dict = geometryManager.choice?.[this.toolName] || null;
        if (!dict) return [];
        const out = [];
        Object.values(dict).forEach(entry => {
            if (!entry || entry.type !== 'quote') return;
            const item = geometryManager.get(entry.quote);
            if (item) out.push(item);
        });
        return out;
    }

    /**
     * 拖拽 过程函数
     * @param {number} x
     * @param {number} y
     */
    drawEventFunctionMove(x, y) {
        if (subTool === "moveView") {
            drawCanvas();
            return;
        }
    
        const choices = this.selectedElements();
        const choice = choices.length ? choices[0] : null;
    
        function drawCanvas() {
            // 拖拽画布
            const currentDeltaX = x - preX;
            const currentDeltaY = y - preY;
            // 坑点：缩放的本质：缩放会放大物理像素的视觉效果，
            // 因此画布移动 Δx 自动对应为逻辑移动 Δx / scale。
            const currentX = (transform.x + currentDeltaX);
            const currentY = (transform.y + currentDeltaY);
            const currentScale = transform.scale;
            limitLoad(currentX, currentY, currentScale);
            preX = x;
            preY = y;
        }
    
        if (!choice) {
            drawCanvas();
            return;
        }
        // 只选了一个点：照老口径把它直接放到光标处（点跟着光标走，比按位移跟手）
        if (choices.length === 1 && choice.getType() === "point") {
            const logicX = (x - transform.x) / transform.scale;
            const logicY = (y - transform.y) / transform.scale;
            // 先记下拖之前的坐标：移不动的东西（构造出来的交点、被约束住的点…）拖了也白拖，
            // 坐标没变就不算「移动过」，不该污染撤销/重做历史
            const before = choice.getCoordinate();
            geometryManager.modifyPointCoordinate(choice.getId(), logicX, logicY);
            const after = choice.getCoordinate();
            if (before && after && Math.hypot(after[0] - before[0], after[1] - before[1]) > 1e-9) this.movedFlag = true;
            // 拖动途中解可能失效 / 重新成立：实时更新所求显示（游玩页的钩子，其他画板没有则跳过）
            if (typeof window.playPageMoveTick === 'function') window.playPageMoveTick();
            return;
        }
        // 多选（Ctrl+A 全选 / 按住 Ctrl 点加选）与拖图形走同一条路：所有选中的点、
        // 以及定义点全是自由点的图形，一起按同样的位移平移。
        // 一个都动不了（构造出来的交点、被约束住的点、牵着别的图形的图形）时照旧拖画布
        const movingPoints = new Map();
        choices.forEach(item => {
            // 测量对象只供选中 / 改样式，拖动不改变它的定义图形
            if (item.getType() === "measurement") return;
            if (item.getType() === "point") {
                movingPoints.set(item.getId(), item);
            }else{
                this.freeDefinitionPoints(item).forEach(point => movingPoints.set(point.getId(), point));
            }
        });
        if (!movingPoints.size) {
            drawCanvas();
            return;
        }
        const deltaX = (x - preX) / transform.scale;
        const deltaY = (y - preY) / transform.scale;
        movingPoints.forEach(point => {
            const [pointX, pointY] = point.getCoordinate();
            geometryManager.modifyPointCoordinate(point.getId(), pointX + deltaX, pointY + deltaY);
        });
        preX = x;
        preY = y;
        if (deltaX || deltaY) this.movedFlag = true;
        // 平移图形 / 多选拖动同样可能让解失效或恢复：实时更新所求显示
        if (typeof window.playPageMoveTick === 'function') window.playPageMoveTick();
    }

    /**
     * 清除
     */
    clear() {
        geometryManager.deleteTool(this.toolName);
    }
}

/**
 * 关系判断：数值比较的容差与比例化简
 * 比例统一写成「1：x」；x 先试简单整数 / 分数，再试 a/b+√c/d 这种简单根式。
 */
const METRIC_RELATION_TOLERANCE = 1e-8;
// 数值比的显示位数；精确比必须在这些显示位上完全一致，不能只在旧容差内就算命中
const METRIC_RELATION_RATIO_DIGITS = 12;

function metricRelationShownRatio(value) {
    return Number(value).toFixed(METRIC_RELATION_RATIO_DIGITS);
}

function metricRelationTolerance(...values) {
    let scale = 0;
    values.forEach(value => {
        if (Number.isFinite(value)) scale = Math.max(scale, Math.abs(value));
    });
    return Math.max(1e-7, scale * 1e-7);
}

function metricRelationGcd(a, b) {
    a = Math.abs(Math.round(a));
    b = Math.abs(Math.round(b));
    while (b) { const next = a % b; a = b; b = next; }
    return a || 1;
}

function metricRelationFraction(p, q) {
    const divisor = metricRelationGcd(p, q);
    p /= divisor;
    q /= divisor;
    if (q < 0) { p = -p; q = -q; }
    return {p, q};
}

function metricRelationFractionText(p, q) {
    const fraction = metricRelationFraction(p, q);
    if (fraction.q === 1) return String(fraction.p);
    return `${fraction.p}/${fraction.q}`;
}

/** 用连分数找分母上限内最接近的 p/q，避免根式分支逐 q 扫描到 1000 太慢 */
function metricRelationBestFraction(value, maxDenominator, maxNumerator) {
    if (!Number.isFinite(value)) return null;
    let p0 = 0, q0 = 1, p1 = 1, q1 = 0;
    let rest = value;
    for (let step = 0; step < 40; step++) {
        const whole = Math.floor(rest);
        if (!Number.isFinite(whole)) break;
        const p2 = whole * p1 + p0;
        const q2 = whole * q1 + q0;
        if (q2 > maxDenominator || Math.abs(p2) > maxNumerator) break;
        p0 = p1; q0 = q1; p1 = p2; q1 = q2;
        const fraction = rest - whole;
        if (Math.abs(fraction) < 1e-12) break;
        rest = 1 / fraction;
    }
    if (!q1 || Math.abs(p1) > maxNumerator) return null;
    return {p: p1, q: q1};
}

function metricRelationSqrtText(radical) {
    // √c/d 里的 c 若含平方因子，提出来变成 k√inner/den，读起来更接近「简单根式」
    let outside = 1;
    let inner = radical.c;
    for (let factor = 2; factor * factor <= inner; factor++) {
        while (inner % (factor * factor) === 0) {
            outside *= factor;
            inner /= factor * factor;
        }
    }
    let numerator = outside;
    let denominator = radical.d;
    const divisor = metricRelationGcd(numerator, denominator);
    numerator /= divisor;
    denominator /= divisor;
    const coefficient = numerator === 1 ? '' : String(numerator);
    const suffix = denominator === 1 ? '' : `/${denominator}`;
    return `${coefficient}√${inner}${suffix}`;
}

function metricRelationRatioText(a, b) {
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return null;
    const ratio = b / a;
    const tolerance = METRIC_RELATION_TOLERANCE * Math.max(1, ratio);
    const shown = metricRelationShownRatio(ratio);
    // 1. 简单整数 / 分数：分母放宽到 1000，仍按 p+q 最小挑最像“出题人写的”那个
    let rational = null;
    for (let q = 1; q <= 1000; q++) {
        const p = Math.round(ratio * q);
        if (p <= 0 || p > 200000) continue;
        const error = Math.abs(p / q - ratio);
        if (error > tolerance) continue;
        if (metricRelationShownRatio(p / q) !== shown) continue;
        const score = p + q;
        if (!rational || score < rational.score) rational = {score, text: metricRelationFractionText(p, q)};
    }
    // 2. 简单根式：p/q + √c/d，覆盖 1:√2、1:(1+√5)/2 这类常见比例。
    // d / q 都放宽到 1000，p/q 用连分数一次求最接近值，避免三重循环
    let radical = null;
    for (let c = 2; c <= 50; c++) {
        for (let d = 1; d <= 1000; d++) {
            const root = Math.sqrt(c) / d;
            const fraction = metricRelationBestFraction(ratio - root, 1000, 100000);
            if (!fraction) continue;
            const candidate = fraction.p / fraction.q + root;
            if (candidate <= 0) continue;
            if (Math.abs(candidate - ratio) > tolerance) continue;
            if (metricRelationShownRatio(candidate) !== shown) continue;
            const score = Math.abs(fraction.p) + fraction.q + c + d;
            if (!radical || score < radical.score) {
                const squareRoot = metricRelationSqrtText({c, d});
                let text = squareRoot;
                if (fraction.p !== 0) {
                    const head = metricRelationFractionText(fraction.p, fraction.q);
                    text = fraction.p > 0 ? `${head}+${squareRoot}` : `${head}${squareRoot}`;
                }
                radical = {score, text};
            }
        }
    }
    // 分母放宽到 1000 后，√2 也能凑出 1393/985 这种分数；按简洁度挑，
    // 别让大分数盖过 √2、黄金比这类真正简单的闭型
    if (!rational) return radical ? radical.text : null;
    if (!radical) return rational.text;
    // 分母本身就在 1000 以内的分数更直观（1/997、355/113）；更长的分数才让位给短根式
    if (rational.score <= 1000) return rational.text;
    return radical.score < rational.score ? radical.text : rational.text;
}

function metricRelationValueResult(a, b) {
    const tolerance = metricRelationTolerance(a, b);
    return {key: Math.abs(a - b) <= tolerance ? 'board.relationEqual' : 'board.relationNotEqual'};
}

/** 关系判断的一对结果行：先说相等 / 不相等，再永远给出数值比，闭型时附精确比 */
function metricRelationRatioRowsOf(label, a, b) {
    const result = metricRelationValueResult(a, b);
    const rows = [{label, value: t(result.key, result.params)}];
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
        const exact = metricRelationRatioText(a, b);
        rows.push({
            label: t('board.relationRatio'),
            value: t('board.relationRatioValue', {
                numeric: metricRelationShownRatio(b / a),
                exactNote: exact ? t('board.relationRatioExact', {exact}) : '',
            }),
        });
    }
    return rows;
}

/** 关系判断：结果弹窗 过程函数 */
function showMetricRelationDialog(rows, first = null, second = null) {
    document.querySelector('.metric-relation-mask')?.remove();
    // 与画板页其它提示框共用 board-dialog-* 样式，不再自带一套内联外观
    const mask = document.createElement('div');
    mask.className = 'board-dialog-mask metric-relation-mask';
    mask.innerHTML = '<div class="board-dialog"><div class="board-dialog-head"><strong></strong></div>'
        + '<div class="board-dialog-list"></div><div class="board-dialog-actions"></div></div>';
    const labelOf = item => {
        const name = item?.getName?.();
        return name && String(name).trim() ? String(name) : (item?.getId?.() || '?');
    };
    const title = first && second
        ? t('board.relationTitleWithObjects', {a: labelOf(first), b: labelOf(second)})
        : t('board.relationTitle');
    mask.querySelector('strong').textContent = title;
    const list = mask.querySelector('.board-dialog-list');
    rows.forEach(row => {
        const entry = document.createElement('div');
        const label = document.createElement('strong');
        label.textContent = `${row.label}：`;
        const value = document.createElement('span');
        value.textContent = row.value;
        entry.append(label, value);
        const notes = Array.isArray(row.notes) ? row.notes : (row.note ? [row.note] : []);
        notes.forEach(text => {
            const note = document.createElement('div');
            note.className = 'board-dialog-note';
            note.textContent = text;
            entry.appendChild(note);
        });
        list.appendChild(entry);
    });
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.textContent = t('common.close');
    mask.querySelector('.board-dialog-actions').appendChild(closeButton);
    document.body.appendChild(mask);
    const onKey = event => {
        if (event.key === 'Escape') closeDialog();
    };
    const closeDialog = () => {
        document.removeEventListener('keydown', onKey);
        mask.remove();
    };
    closeButton.addEventListener('click', closeDialog);
    mask.addEventListener('click', event => { if (event.target === mask) closeDialog(); });
    document.addEventListener('keydown', onKey);
    closeButton.focus();
}

/** 关系判断：几何对象分类 过程函数 */
function metricRelationCategoryOf(item) {
    const type = item?.getType?.();
    if (type === 'measurement') return {kind: 'measurement', metricType: item.getMetricType?.()};
    if (type === 'point' || type === 'line' || type === 'circle') return {kind: 'figure', shape: type};
    return null;
}

function metricRelationPointCoord(item) {
    const coord = item?.getCoordinate?.();
    return Array.isArray(coord) && Number.isFinite(coord[0]) && Number.isFinite(coord[1]) ? coord : null;
}

function metricRelationLineCoord(item) {
    const coord = item?.getCoordinate?.();
    if (!Array.isArray(coord) || !Array.isArray(coord[0]) || !Array.isArray(coord[1])) return null;
    return coord;
}

function metricRelationCircleCoord(item) {
    const coord = item?.getCoordinate?.();
    if (!Array.isArray(coord) || !Array.isArray(coord[0]) || !Array.isArray(coord[1])) return null;
    const radius = Math.hypot(coord[1][0] - coord[0][0], coord[1][1] - coord[0][1]);
    return {center: coord[0], radius};
}

function metricRelationDistance(a, b) {
    return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function metricRelationPointLineDistance(point, line) {
    const [p1, p2] = line;
    const dx = p2[0] - p1[0];
    const dy = p2[1] - p1[1];
    const length = Math.hypot(dx, dy);
    if (!(length > 1e-12)) return null;
    return Math.abs((point[0] - p1[0]) * dy - (point[1] - p1[1]) * dx) / length;
}

function metricRelationClockwiseDelta(from, to) {
    let delta = to - from;
    while (delta < 0) delta += Math.PI * 2;
    while (delta >= Math.PI * 2) delta -= Math.PI * 2;
    return delta;
}

/** 关系判断：半圆 / 圆弧的圆心角（度） 过程函数 */
function metricRelationArcAngle(item) {
    const base = item?.getBase?.();
    if (!base || !['semicircle', 'arc', 'arc3'].includes(base.type)) return null;
    if (base.type === 'semicircle') return 180;
    const circle = metricRelationCircleCoord(item);
    if (!circle || !Array.isArray(base.figure)) return null;
    const angleOf = point => {
        const coord = metricRelationPointCoord(point);
        return coord ? Math.atan2(coord[1] - circle.center[1], coord[0] - circle.center[0]) : null;
    };
    if (base.type === 'arc') {
        const start = angleOf(base.figure[1]);
        const end = angleOf(base.figure[2]);
        if (start === null || end === null) return null;
        return Math.abs(metricRelationClockwiseDelta(start, end)) * 180 / Math.PI;
    }
    const start = angleOf(base.figure[0]);
    const through = angleOf(base.figure[1]);
    const end = angleOf(base.figure[2]);
    if (start === null || through === null || end === null) return null;
    let delta = metricRelationClockwiseDelta(start, end);
    if (metricRelationClockwiseDelta(start, through) > delta) delta -= Math.PI * 2;
    return Math.abs(delta) * 180 / Math.PI;
}

function metricRelationIsIncomplete(item) {
    const type = item?.getType?.();
    if (type === 'line') return item.getDrawType?.() !== 'line';
    if (type === 'circle') return ['semicircle', 'arc', 'arc3'].includes(item.getBase?.()?.type);
    return false;
}

function metricRelationFigureResult(a, b) {
    const catA = metricRelationCategoryOf(a);
    const catB = metricRelationCategoryOf(b);
    const shapeA = catA?.shape;
    const shapeB = catB?.shape;
    const pointA = shapeA === 'point' ? metricRelationPointCoord(a) : null;
    const pointB = shapeB === 'point' ? metricRelationPointCoord(b) : null;
    const lineA = shapeA === 'line' ? metricRelationLineCoord(a) : null;
    const lineB = shapeB === 'line' ? metricRelationLineCoord(b) : null;
    const circleA = shapeA === 'circle' ? metricRelationCircleCoord(a) : null;
    const circleB = shapeB === 'circle' ? metricRelationCircleCoord(b) : null;

    if (pointA && pointB) {
        const distance = metricRelationDistance(pointA, pointB);
        return {key: distance <= metricRelationTolerance(distance) ? 'board.relationCoincident' : 'board.relationNotCoincident'};
    }
    if (pointA && lineB) {
        const distance = metricRelationPointLineDistance(pointA, lineB);
        if (distance === null) return null;
        return {key: distance <= metricRelationTolerance(distance) ? 'board.relationOnLine' : 'board.relationNotOnLine'};
    }
    if (pointB && lineA) return metricRelationFigureResult(b, a);
    if (pointA && circleB) {
        const distance = metricRelationDistance(pointA, circleB.center);
        const tolerance = metricRelationTolerance(distance, circleB.radius);
        if (Math.abs(distance - circleB.radius) <= tolerance) return {key: 'board.relationOnCircle'};
        return {key: distance < circleB.radius ? 'board.relationInsideCircle' : 'board.relationOutsideCircle'};
    }
    if (pointB && circleA) return metricRelationFigureResult(b, a);
    if (lineA && lineB) {
        const dx1 = lineA[1][0] - lineA[0][0];
        const dy1 = lineA[1][1] - lineA[0][1];
        const dx2 = lineB[1][0] - lineB[0][0];
        const dy2 = lineB[1][1] - lineB[0][1];
        const len1 = Math.hypot(dx1, dy1);
        const len2 = Math.hypot(dx2, dy2);
        if (!(len1 > 1e-12) || !(len2 > 1e-12)) return null;
        const cross = Math.abs((dx1 * dy2 - dy1 * dx2) / (len1 * len2));
        const dot = Math.abs((dx1 * dx2 + dy1 * dy2) / (len1 * len2));
        if (cross <= 1e-7) return {key: 'board.relationParallel'};
        if (dot <= 1e-7) return {key: 'board.relationPerpendicular'};
        return {key: 'board.relationIntersect'};
    }
    if (lineA && circleB) {
        const distance = metricRelationPointLineDistance(circleB.center, lineA);
        if (distance === null) return null;
        const tolerance = metricRelationTolerance(distance, circleB.radius);
        if (Math.abs(distance - circleB.radius) <= tolerance) return {key: 'board.relationTangent'};
        return {key: distance < circleB.radius ? 'board.relationIntersect' : 'board.relationDisjoint'};
    }
    if (lineB && circleA) return metricRelationFigureResult(b, a);
    if (circleA && circleB) {
        const distance = metricRelationDistance(circleA.center, circleB.center);
        const difference = Math.abs(circleA.radius - circleB.radius);
        const sum = circleA.radius + circleB.radius;
        const tolerance = metricRelationTolerance(distance, difference, sum);
        if (distance <= tolerance && difference <= tolerance) return {key: 'board.relationContain'};
        if (distance + Math.min(circleA.radius, circleB.radius) < Math.max(circleA.radius, circleB.radius) - tolerance) {
            return {key: 'board.relationContain'};
        }
        if (Math.abs(distance - difference) <= tolerance) return {key: 'board.relationInternalTangent'};
        if (Math.abs(distance - sum) <= tolerance) return {key: 'board.relationExternalTangent'};
        if (distance > sum + tolerance) return {key: 'board.relationDisjoint'};
        return {key: 'board.relationIntersect'};
    }
    return null;
}

/** 关系判断：两对象结果行 过程函数 */
function metricRelationRowsOf(first, second) {
    const categoryA = metricRelationCategoryOf(first);
    const categoryB = metricRelationCategoryOf(second);
    if (!categoryA || !categoryB) return null;
    if (categoryA.kind !== categoryB.kind) return {error: 'board.relationMixedError'};

    const rows = [];
    if (categoryA.kind === 'measurement') {
        if (categoryA.metricType !== categoryB.metricType) return {error: 'board.relationMetricTypeError'};
        const valueA = first.getMetricGeometry?.()?.value;
        const valueB = second.getMetricGeometry?.()?.value;
        if (!Number.isFinite(valueA) || !Number.isFinite(valueB)) return {error: 'board.relationNoValue'};
        const label = categoryA.metricType === 'l' ? t('board.relationLength')
            : categoryA.metricType === 'd' ? t('board.relationAngle') : t('board.relationArea');
        rows.push(...metricRelationRatioRowsOf(label, valueA, valueB));
        return {rows};
    }

    const result = metricRelationFigureResult(first, second);
    if (!result) return {error: 'board.relationNoValue'};
    // 说明按每个对象自身的类型给出：弧与线段一起选时，要分别说明整圆与所在直线，
    // 不能因为「有一个是线」就把弧的说明也写成线段 / 射线。
    const notes = [];
    [first, second].forEach((item, index) => {
        if (!metricRelationIsIncomplete(item)) return;
        const shape = index === 0 ? categoryA.shape : categoryB.shape;
        const noteKey = shape === 'line' ? 'board.relationLineNote'
            : shape === 'circle' ? 'board.relationCircleNote' : null;
        if (noteKey && !notes.includes(t(noteKey))) notes.push(t(noteKey));
    });
    rows.push({label: t('board.relationFigure'), value: t(result.key), notes});

    if (categoryA.shape === 'line' && categoryB.shape === 'line') {
        const lineA = metricRelationLineCoord(first);
        const lineB = metricRelationLineCoord(second);
        if (lineA && lineB) {
            const lengthA = metricRelationDistance(lineA[0], lineA[1]);
            const lengthB = metricRelationDistance(lineB[0], lineB[1]);
            if (first.getDrawType?.() === 'lineSegment' && second.getDrawType?.() === 'lineSegment') {
                rows.push(...metricRelationRatioRowsOf(t('board.relationLength'), lengthA, lengthB));
            }
        }
    }
    if (categoryA.shape === 'circle' && categoryB.shape === 'circle'
        && metricRelationIsIncomplete(first) && metricRelationIsIncomplete(second)) {
        const angleA = metricRelationArcAngle(first);
        const angleB = metricRelationArcAngle(second);
        if (Number.isFinite(angleA) && Number.isFinite(angleB)) {
            rows.push(...metricRelationRatioRowsOf(t('board.relationAngle'), angleA, angleB));
        }
    }
    return {rows};
}

/**
 * 测量工具：长度 / 角度 / 面积 / 关系判断
 * 选中的图形交给 Measurement 对象保存，数值与图形由 canvas.js 的独立 pass 绘制
 */
class MetricTool {
    constructor() {
        this.toolName = 'metric';
        this.selected = [];
    }

    toolEvent(type, oriX, oriY) {
        if (type !== 'click') return;
        const x = (oriX - transform.x) / transform.scale;
        const y = (oriY - transform.y) / transform.scale;
        this.handleClick(x, y);
    }

    handleClick(x, y) {
        const kind = subTool || 'metricLength';
        if (kind === 'metricRelation') {
            this.handleRelationClick(x, y);
            return;
        }
        const isArea = kind === 'metricArea';
        const first = this.selected[0];
        let type = first ? (first.getType() === 'line' ? 'line' : 'point') : null;
        let ids;
        if (type) {
            ids = geometryManager.near([x, y], [type]);
        } else {
            // 点优先：光标压在点上就先选点，压不到点才考虑线（面积只选点）。
            // 否则线上点点在线上时会先命中那条线
            ids = geometryManager.near([x, y], ['point']);
            type = 'point';
            if (!ids.length && !isArea) {
                ids = geometryManager.near([x, y], ['line']);
                type = 'line';
            }
        }
        if (!ids.length) return;
        const id = ids[0];
        // 面积：再点一次第一个点就闭合
        if (isArea && this.selected.length >= 3 && this.selected[0].getId() === id) {
            this.create(kind);
            return;
        }
        if (this.selected.some(item => item.getId() === id)) return;   // 同一个图形不重复选
        this.addSelection(geometryManager.get(id));
        this.checkDone(kind);
        drawContent();
    }

    /** 关系判断：选两个对象后弹窗展示关系，不生成测量对象、不记历史 过程函数 */
    handleRelationClick(x, y) {
        const first = this.selected[0];
        const types = first ? (first.getType() === 'measurement' ? ['measurement'] : ['point', 'line', 'circle']) : ['point', 'line', 'circle', 'measurement'];
        const ids = geometryManager.near([x, y], types, 1);
        if (!ids.length) return;
        const item = geometryManager.get(ids[0]);
        if (!item) return;
        if (this.selected.some(selected => selected.getId() === item.getId())) {
            // 关系判断只选两个对象：再点一下刚选中的第一个对象，视为取消本次选择
            this.clear();
            drawContent();
            if (typeof refreshToolFloating === 'function') refreshToolFloating();
            return;
        }
        this.addSelection(item);
        if (this.selected.length < 2) {
            drawContent();
            return;
        }
        const firstItem = this.selected[0];
        const secondItem = this.selected[1];
        const result = metricRelationRowsOf(firstItem, secondItem);
        this.clear();
        if (typeof drawContent === 'function') drawContent();
        if (!result) return;
        if (result.error) {
            if (typeof boardToast === 'function') boardToast(t(result.error));
            return;
        }
        showMetricRelationDialog(result.rows, firstItem, secondItem);
    }

    /** 加进选中栏：与其他工具一样走 manager 的 choice，画布上才有选中高亮 过程函数 */
    addSelection(item) {
        if (!item) return;
        this.selected.push(item);
        const used = Object.keys(geometryManager.choice?.[this.toolName] || {});
        const key = ['choice', 'choice2', 'choice3', 'choice4', 'choice5']
            .find(name => !used.includes(name)) || `choice${used.length + 1}`;
        geometryManager.addToolObject(this.toolName, key, 'quote', item.getId());
    }

    checkDone(kind) {
        const first = this.selected[0];
        if (!first) return;
        const limit = kind === 'metricLength' ? (first.getType() === 'line' ? 1 : 2)
            : kind === 'metricAngle' ? (first.getType() === 'line' ? 2 : 3) : Infinity;
        if (this.selected.length >= limit) this.create(kind);
    }

    create(kind) {
        const metricType = kind === 'metricLength' ? 'l' : kind === 'metricAngle' ? 'd' : 'a';
        const id = geometryManager.getId('measurement');
        const item = new Measurement(id, metricType, this.selected.slice());
        const presetKey = typeof geombpStylePresets !== 'undefined'
            ? geombpStylePresets.metricPresetKey(metricType)
            : (metricType === 'd' ? 'metricAngle' : metricType === 'a' ? 'metricArea' : 'metricLength');
        const preset = typeof geometryStyle !== 'undefined' && geometryStyle[presetKey];
        if (preset) {
            if (preset.color) item.modifyColor(preset.color);
            if (preset.width) item.modifyWidth(preset.width);
            if (typeof preset.showName === 'boolean') item.modifyShowName(preset.showName);
            // 预设里的字号 / 位数 / 透明度 / 角弧半径也要带过来
            if (typeof preset.fontSize === 'number') item.modifyFontSize(preset.fontSize);
            if (typeof preset.decimals === 'number') item.modifyDecimals(preset.decimals);
            if (typeof preset.fillOpacity === 'number') item.modifyFillOpacity(preset.fillOpacity);
            if (typeof preset.angleRadiusLevel === 'number') item.modifyAngleRadiusLevel(preset.angleRadiusLevel);
        }
        geometryManager.addObject(item);
        this.selected = [];
        // 清掉选中高亮：测量对象已经生成，原来的点 / 线不该继续发光
        geometryManager.deleteTool(this.toolName);
        // 面积那条路径是「点回首点 → 直接 create 后 return」，这里必须自己重绘，
        // 否则画布停在旧画面，看着像「点完没反应」
        if (typeof drawContent === 'function') drawContent();
        window.dispatchEvent(new CustomEvent('storage', {detail: {type: 'metric'}}));
    }

    clear() {
        this.selected = [];
        if (typeof geometryManager !== 'undefined') geometryManager.deleteTool(this.toolName);
    }
}

class EraserTool {
    constructor() {
        this.toolName = 'eraser';
    }

    // 橡皮擦工具事件
    toolEvent(type, oriX, oriY) {
        const x = (oriX - transform.x) / transform.scale;
        const y = (oriY - transform.y) / transform.scale;
    
        if (type === "click") {
            this.clickEventFunctionEraser(x, y);
        }else if (type === "draw") {
            this.drawEventFunctionEraser(x, y);
        }
    }
    
    /**
     * 点击
     * @param {number} x 
     * @param {number} y 
     */
    clickEventFunctionEraser(x, y) {
        this.deleteEraser(x, y);
    }
    
    /**
     * 拖拽
     * @param {number} x 
     * @param {number} y 
     */
    drawEventFunctionEraser(x, y) {
        this.deleteEraser(x, y);
    }
    
    /**
     * 删除
     * @param {number} x 
     * @param {number} y 
     */
    deleteEraser(x, y) {
        if (subTool === "choicePoint") {
            const [id] = geometryManager.near([x, y], ["point"]);
            if (!id) return;
            // 关卡自带的图形是题目的一部分，游玩时不允许擦掉
            if (typeof isProtectedElement === 'function' && isProtectedElement(id)) {
                if (typeof boardToast === 'function') boardToast(t('board.toastGivenNoDelete'));
                return;
            }
            geometryManager.deleteObject(id);
            // 触发存储事件
            const event = new CustomEvent("storage", {
                detail: {
                    type: "point",
                },
            });
            window.dispatchEvent(event);
        }else{
            const [id] = geometryManager.near([x, y], ["point", 'line', 'circle', 'measurement']);
            if (!id) return;
            // 关卡自带的图形是题目的一部分，游玩时不允许擦掉
            if (typeof isProtectedElement === 'function' && isProtectedElement(id)) {
                if (typeof boardToast === 'function') boardToast(t('board.toastGivenNoDelete'));
                return;
            }
            geometryManager.deleteObject(id);
            // 触发存储事件
            const event = new CustomEvent("storage", {
                detail: {
                    type: "point",
                },
            });
            window.dispatchEvent(event);
        }
    }
}
