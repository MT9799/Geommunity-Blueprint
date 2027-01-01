/* canvas.js */
/**
 * 绘制函数 过程函数
 */
 // 画布
const canvas = document.getElementById("canvas_id1");
const rect = canvas.getBoundingClientRect();
let canvasTop = rect.top;
let canvasLeft = rect.left;
let canvasWidth = rect.width;
let canvasHeight = rect.height;
let viewportInitialized = false;
// 后备像素与逻辑像素之比：resize 时定下来，绘制时**照它**缩放。
// 绘制时再读一次 devicePixelRatio 是不行的（见 resizeCanvas）
let canvasRatio = 1;
const ct = canvas.getContext("2d");
let minMoveX = -500 - canvasWidth,
    minMoveY = -500 - canvasWidth;
const maxMoveX = 500, // max是负的
    maxMoveY = 500,
    // 缩放范围给足：0.1 ~ 10 太小，滚几下一会儿就顶到头（表现为「卡住不能继续放大/缩小」）
    minScale = 1e-4,
    maxScale = 1e4,
    // 初始 / 「还原视角」的缩放倍数。
    // 放在这里而不是各页脚本里：画板（index.js）与关卡游玩（playPage.js）共用一个值。
    initialScale = (Math.random() - 0.5) * 0.01 + 0.5;
// 图形尺寸基准（宽度倍率为 1 时的像素值）：点的外径半径与线的粗细。
// 真实图形 = 基准 × 对象自己的粗细（见 drawPoint / drawLine / drawCircle）；
// 预览（半成品草稿图、光标下的点预览）与选中圈同样要乘**当前档位**
//（见 defaultElementWidth）—— 只乘基准的话预览永远按档位 3「中」画，比新画的图形粗一档
const POINT_RADIUS_BASE = 6;
const LINE_WIDTH_BASE = 3;

/** 深色画布底色（深灰黑，非纯黑；与 #container_canvas 外壳一致） */
const CANVAS_DARK_BG = '#101416';
const CANVAS_DEFAULT_BLACK = '#191919';

/** 当前画布是否处于深色模式 */
function isCanvasDark() {
    return window.Theme?.currentTheme() === 'dark';
}

/** 是否项目默认黑（几何元素默认色 #191919，含等价 rgb 写法） */
function isDefaultCanvasBlack(color) {
    if (typeof color !== 'string') return false;
    const value = color.trim().toLowerCase();
    return value === CANVAS_DEFAULT_BLACK
        || value === 'rgb(25, 25, 25)' || value === 'rgb(25,25,25)';
}

/**
 * 几何元素显示层颜色映射：深色模式下仅把默认黑 #191919 反转为 #ffffff。
 * 只影响绘制，不改动 GeometryElement.color 模型数据，因此 .gmt / 样式记录 / 撤销重做均保持原色。
 */
function displayColor(color) {
    return isCanvasDark() && isDefaultCanvasBlack(color) ? '#ffffff' : color;
}

/** 默认黑对应的对比色（点内芯 / 标签描边）：浅色 #ffffff，深色反转为 #000000 */
function displayContrastColor(color) {
    if (isCanvasDark() && isDefaultCanvasBlack(color)) return '#000000';
    return autoBackgroundColor(color);
}

/** 点内芯用色：浅色白芯、深色黑芯（与点的自身颜色无关，给定点与非给定点一致） */
function pointInsideColor() {
    return isCanvasDark() ? '#000000' : '#ffffff';
}

/** 画布内默认白色（预览点内芯 / 光标内部）：深色下反转为 #000000 */
function displayWhite(color) {
    if (!isCanvasDark() || typeof color !== 'string') return color;
    const value = color.trim().toLowerCase();
    if (value === '#ffffff' || value === '#fff'
        || value === 'rgb(255, 255, 255)' || value === 'rgb(255,255,255)') {
        return '#000000';
    }
    return color;
}

/** 当前模式默认的点 / 线 / 圆粗细 过程函数（拿不到就退回档位 2「较小」） */
function previewWidthOf(type) {
    return typeof defaultElementWidth === 'function' ? defaultElementWidth(type) : 0.75;
}
/**
 * 取这一下事件的**小数**视口坐标 过程函数
 *
 * MouseEvent.clientX/clientY 在浏览器里是整数，PointerEvent 才保留小数；
 * 覆盖层预览点走 PointerEvent，草稿图 / 点击落点走 MouseEvent，混用会让两者差最多 1px，
 * 而且草稿只在整数边界跳一格（移动不连续）。board-tools.js 在每次 pointermove / pointerdown /
 * pointerup 时把小数坐标记到 window.pointerClientPosition，这里在同一时刻的 MouseEvent 中优先取它。
 * @param {Event} event
 * @returns {number[]} [clientX, clientY]
 */
function pointerClientOf(event) {
    const pointer = typeof window !== 'undefined' ? window.pointerClientPosition : null;
    if (pointer && Number.isFinite(pointer.x) && Number.isFinite(pointer.y)) {
        const stamp = event && typeof event.timeStamp === 'number' ? event.timeStamp : null;
        if (stamp === null || Math.abs((pointer.timeStamp || 0) - stamp) < 100) {
            return [pointer.x, pointer.y];
        }
    }
    return [event.clientX, event.clientY];
}
/**
 * 绘制用宽度倍率 过程函数
 * 游玩模式下已作出解的「所求显示」图形由 board-tools.js 加大一档（见 window.boardDisplayWidth）；
 * 其余模式 / 拿不到该函数时照用对象自身宽度。只影响绘制，不改对象真实 width（不污染快照与记录）。
 */
function displayWidthOf(element) {
    return typeof window.boardDisplayWidth === 'function'
        ? window.boardDisplayWidth(element)
        : (element.getWidth() || 1);
}
// 虚线的划段：一段实线 / 一段空白，按线宽走（与线宽一样除以 scale，屏幕上是固定长短）
const DASH_ON_RATIO = 4;
const DASH_OFF_RATIO = 3;

/**
 * 虚线的 setLineDash 参数 过程函数
 * @param {number} width 线宽倍率
 * @returns {number[]} 画布逻辑坐标下的 [实线段长, 空白长]
 */
function dashPatternOf(width) {
    const unit = (LINE_WIDTH_BASE * (width || 1)) / transform.scale;
    return [DASH_ON_RATIO * unit, DASH_OFF_RATIO * unit];
}

// 圆的虚线最少分几段：圆特别小时（半径只够画几段）也不至于糊成一整圈
const MIN_CIRCLE_DASH_COUNT = 8;

/**
 * 圆的虚线 setLineDash 参数 过程函数
 * 与直线不同：圆是**闭合**的，划段排不满整圈时，收尾剩下的那一小段正好接在开头那一段前面
 * （arc 的起点是 x 轴正方向），看着就像那里凭空多出特别长的一段 —— 所以按周长取整段数，
 * 把「一段实线 + 一段空白」压成正好排满一圈的长度
 * @param {number} radius 半径（逻辑坐标）
 * @param {number} width 线宽倍率
 * @returns {number[]} 画布逻辑坐标下的 [实线段长, 空白长]
 */
function circleDashPatternOf(radius, width) {
    const circumference = 2 * Math.PI * Math.abs(radius || 0);
    if (!Number.isFinite(circumference) || circumference <= 0) return dashPatternOf(width);
    const [on, off] = dashPatternOf(width);
    const period = on + off;
    const count = Math.max(MIN_CIRCLE_DASH_COUNT, Math.round(circumference / period));
    const step = circumference / count;
    return [step * (on / period), step * (off / period)];
}
// 点完一下之后先不画预览，等指针真的移动过再画：
// 点完一条线时光标还停在那条线上，这时立刻画出「过该点的平行线 / 垂线」会让人以为点已经取好了
// 记的是**未吸附的原始指针坐标**：用吸附后的坐标比较时，吸附候选会随亚像素抖动在两个图形之间跳，
// 坐标一下差出十几像素，判定就失效了（鼠标没动也会冒出预览）
let previewWaitPointer = null;
/**
 * 让预览等指针移动 过程函数
 * 点击落点后调用：记下这一刻指针的原始画布坐标，指针真的动开之前不再画预览（见 toolPreviewState）
 * @param {number} [x] 原始指针 x（未吸附）
 * @param {number} [y] 原始指针 y（未吸附）
 */
function previewWaitForMove(x, y) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    previewWaitPointer = {x: x, y: y};
}

/**
 * 指针移动了 过程函数
 * 每个真实的指针移动事件都要调用它：动开 2px 以上才解除「先不画预览」的限制
 * @param {number} x 原始指针 x（未吸附）
 * @param {number} y 原始指针 y（未吸附）
 */
function previewPointerMoved(x, y) {
    if (!previewWaitPointer) return;
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (Math.hypot(x - previewWaitPointer.x, y - previewWaitPointer.y) > 2) previewWaitPointer = null;
}

/**
 * 还在等指针移动吗 过程函数
 * @returns {boolean}
 */
function previewWaiting() {
    return !!previewWaitPointer;
}
/**
 * 双指缩放进行中：先不画工具预览 过程变量 / 过程函数
 * 手机双指缩放时画布每帧都在按新比例重绘，半成品预览会跟着缩放反复跳；
 * 由触摸处理在双指手势开始时置位、结束时复位（见 playPage.js / index.js 的 touch 处理）
 */
let previewSuppressed = false;
function setPreviewSuppressed(suppressed) { previewSuppressed = !!suppressed; }
const hex = '0123456789abcdef';

// 当窗口大小改变时调整画布
window.addEventListener('resize', resizeCanvas);

/**
 * 设备像素比 过程函数
 * 高分屏（手机 / Retina）按 dpr 放大画布的物理像素，绘制时再缩回 CSS 像素坐标，
 * 这样线条不会因为 1 逻辑像素 = 1 物理像素而发糊
 * @returns {number}
 */
function canvasPixelRatio() {
    return window.devicePixelRatio || 1;
}

/**
 * 调整画布 过程函数
 */
function resizeCanvas() {
    const previousWidth = canvasWidth;
    const previousHeight = canvasHeight;
    // 尺寸基准取**视口**：documentElement.clientWidth/Height 不含滚动条（innerWidth 含，
    // 带滚动条的设备上会让画布比可视区域更宽 —— 就是「画布被拉伸得特别宽」那种样子）。
    // 注意不能用画布容器的 clientHeight：容器是 height:100%、父级高度 auto 时，它的高度
    // 由内容（画布自己）撑出来，拿它当尺寸就成了自反馈，画布会越走越怪
    const viewWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewHeight = document.documentElement.clientHeight || window.innerHeight;
    const cssWidth = Math.max(1, Math.round(viewWidth));
    const cssHeight = Math.max(1, Math.round(viewHeight));
    // CSS 尺寸就是显示尺寸（逻辑像素）
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;
    const currentRect = canvas.getBoundingClientRect();
    canvasTop = currentRect.top;
    canvasLeft = currentRect.left;
    // 这里的宽高一律按 CSS 像素（逻辑坐标），绘制时由 drawContent 统一放大到物理像素
    canvasWidth = cssWidth;
    canvasHeight = cssHeight;
    // 后备像素 × 像素比：这一次 resize 定下来的比例，绘制时用的就是它（见 canvasRatio）
    canvasRatio = canvasPixelRatio();
    canvas.width = Math.max(1, Math.round(canvasWidth * canvasRatio));
    canvas.height = Math.max(1, Math.round(canvasHeight * canvasRatio));
    minMoveX = -500 - canvasWidth;
    minMoveY = -500 - canvasWidth;
    if (!viewportInitialized) {
        transform.x = canvasWidth / 2;
        transform.y = canvasHeight / 2;
        viewportInitialized = true;
    }else if (previousWidth && previousHeight) {
        transform.x += (canvasWidth - previousWidth) / 2;
        transform.y += (canvasHeight - previousHeight) / 2;
    }
    drawContent()
}

/**
 * 重新量一下画布在页面里的位置 过程函数
 * 画布位置会因为页面滚动 / 上方元素高度变化 / 移动端地址栏收放而改变，而这些都不触发 window 的
 * resize —— 位置陈旧时所有「clientX - canvasLeft」口径的点击/触摸都会整体偏移（就是"点不准"）。
 * 按下 / 触摸开始时量一次即可，代价只有一次 getBoundingClientRect
 */
function refreshCanvasRect() {
    const currentRect = canvas.getBoundingClientRect();
    canvasLeft = currentRect.left;
    canvasTop = currentRect.top;
    // 尺寸也顺手校准：有些设备容器尺寸变了却不触发窗口 resize（换了手机 / 分屏 / 旋屏）
    if (Math.abs(currentRect.width - canvasWidth) > 1 || Math.abs(currentRect.height - canvasHeight) > 1) {
        resizeCanvas();
    }
}

/**
 * 求解器解法覆盖层 状态
 * 由求解器面板写入（{points: [{x,y}], lines: [{x1,y1,x2,y2}], circles: [{x,y,r}]}，世界坐标），
 * 这里只负责把它画出来 —— 解法是「看」的，不是画布上的真对象，所以不参与选取与导出
 */
let solverSolutionOverlay = null;
/** 解法覆盖层的颜色（品红），与求解器面板用的一致 */
const SOLVER_SOLUTION_COLOR = '#ff00ff';
/** 解法覆盖层的透明度：点 / 线 / 圆都半透明画，免得盖住下面的给定图形与自己的作图 */
const SOLVER_SOLUTION_ALPHA = 0.5;
/**
 * 求解器的「可动构造计划」 状态
 * 面板选中某个解时写入 {solution, result, dag, step, pointIds, elementIds}；
 * 与快照的区别：它存的是「怎么作出来的」，每次重绘都按**当前**画布重算一遍，
 * 于是拖动手柄点时品红解法跟着变形。为空时才用上面的快照。
 */
let solverSolutionPlan = null;

/**
 * 关系雷达的覆盖层 状态
 * 由关系雷达面板写入（{entries: [...], tolerance, angleTolerance, span}，条目里存的是**画布对象 id**）；
 * 这里每次重绘都拿那些 id 的**当前**坐标重算一遍（见 GeoRelations.evaluateOverlay），
 * 于是图形被拖动时紫色高亮跟着走；算不出来的（对象被删 / 关系已不成立）就不画，
 * 面板那边按 stale 下标把对应结果标成「已失效」。
 * 与解法覆盖层一样：关系是「看」的，不是画布上的真对象，不参与选取与导出
 */
let relationRadarOverlay = null;
/** 关系雷达的覆盖层颜色（紫色）与透明度 */
const RELATION_RADAR_COLOR = '#8a2be2';
const RELATION_RADAR_ALPHA = 0.5;

/**
 * 关系雷达复算时的对象查表 过程函数（全局：面板与画布共用同一份）
 * 只给「纯几何」：点给坐标，直线 / 射线 / 线段给两个端点，圆给圆心与半径
 * @param {string} id 画布对象 id
 * @returns {Object|null} {kind, …}；对象不存在 / 不是这三类 / 已被删就给 null
 */
function relationRadarLookup(id) {
    // 合成 id（交点 @ix: / 两点连线 @seg: / 两点圆 @circ:）：不在画布对象表里，交给内核现算
    // （第 10 / 11 条：交点是伪点、任意两点连线 / 圆也不是真对象）
    if (typeof GeoRelations !== 'undefined' && typeof GeoRelations.resolveSyntheticId === 'function') {
        const synthetic = GeoRelations.resolveSyntheticId(relationRadarLookup, id);
        if (synthetic) return synthetic;
    }
    const item = typeof geometryManager !== 'undefined' ? geometryManager.get(id) : null;
    if (!item) return null;
    if (item.getValid && !item.getValid()) return null;
    const type = item.getType();
    const coordinate = item.getCoordinate?.();
    if (!coordinate) return null;
    if (type === 'point') {
        const [x, y] = coordinate;
        return Number.isFinite(x) && Number.isFinite(y) ? {kind: 'point', x: x, y: y} : null;
    }
    if (type === 'circle') {
        const [[cx, cy], [px, py]] = coordinate;
        const r = Math.hypot(px - cx, py - cy);
        return r > 0 && Number.isFinite(r) ? {kind: 'circle', cx: cx, cy: cy, r: r} : null;
    }
    if (type === 'line') {
        const [[x1, y1], [x2, y2]] = coordinate;
        if (![x1, y1, x2, y2].every(Number.isFinite)) return null;
        const result = {kind: 'line', x1: x1, y1: y1, x2: x2, y2: y2, drawType: item.getDrawType?.() || 'line'};
        // 把「定义这条线的真实点」也带上：垂 / 平 / 定点角 / 平分线这类线，用来定方向的那一端是
        // 单位长度点、并不是作出的点；雷达要标的是真作出的那端，所以把定义点坐标一并给内核比对
        const base = item.getBase ? item.getBase() : null;
        const figure = base && base.figure;
        if (Array.isArray(figure)) {
            const pts = [];
            for (const el of figure) {
                if (el && el.getType && el.getType() === 'point') {
                    const c = el.getCoordinate && el.getCoordinate();
                    if (c && Number.isFinite(c[0]) && Number.isFinite(c[1])) pts.push([c[0], c[1]]);
                }
            }
            if (pts.length) result.basePoints = pts;
        }
        return result;
    }
    return null;
}

/** 由两个点造直线方程 过程函数（不求规范化，够求交用） */
function solverPlanLine(first, second) {
    return {
        a: second.y - first.y,
        b: first.x - second.x,
        c: first.x * second.y - first.y * second.x,
        type: 1,
    };
}

/** 由圆心与圆周点造圆方程 过程函数（c 存半径平方） */
function solverPlanCircle(center, through) {
    return {
        a: center.x,
        b: center.y,
        c: (center.x - through.x) * (center.x - through.x) + (center.y - through.y) * (center.y - through.y),
        type: 0,
    };
}

/** 方程 → 直线上两点 过程函数（覆盖层画无限直线用） */
function solverLineFromEquation(element) {
    if (Math.abs(element.b) > 1e-12) {
        return {x1: 0, y1: element.c / element.b, x2: 1, y2: (element.c - element.a) / element.b};
    }
    return {x1: element.c / element.a, y1: 0, x2: element.c / element.a, y2: 1};
}

/** 两个元素的所有交点 过程函数（最多两个；两圆先求根轴） */
function solverPlanIntersections(first, second) {
    const out = [];
    if (!first || !second) return out;
    const push = p => {
        if (isFinite(p.x) && isFinite(p.y)) out.push(p);
    };
    const lineCircle = (line, circle) => {
        const denom = line.a * line.a + line.b * line.b;
        if (Math.abs(denom) < 1e-12) return;
        const dist = line.a * circle.a + line.b * circle.b - line.c;
        const delta = denom * circle.c - dist * dist;
        if (delta < -1e-9) return;
        if (delta <= 1e-9) {
            push({x: circle.a - line.a * dist / denom, y: circle.b - line.b * dist / denom});
            return;
        }
        const root = Math.sqrt(delta);
        push({x: circle.a - (line.a * dist + line.b * root) / denom,
              y: circle.b - (line.b * dist - line.a * root) / denom});
        push({x: circle.a - (line.a * dist - line.b * root) / denom,
              y: circle.b - (line.b * dist + line.a * root) / denom});
    };
    if (first.type === 0 && second.type === 0) {
        const a = 2 * (first.a - second.a);
        const b = 2 * (first.b - second.b);
        if (Math.abs(a) < 1e-12 && Math.abs(b) < 1e-12) return out;
        const c = first.a * first.a - second.a * second.a + first.b * first.b - second.b * second.b
            - first.c + second.c;
        lineCircle({a: a, b: b, c: c, type: 1}, first);
        return out;
    }
    if (first.type === 0) lineCircle(second, first);
    else if (second.type === 0) lineCircle(first, second);
    else {
        const det = first.a * second.b - first.b * second.a;
        if (Math.abs(det) < 1e-12) return out;
        push({x: (first.c * second.b - first.b * second.c) / det,
              y: (first.a * second.c - first.c * second.a) / det});
    }
    return out;
}

/** 画布对象当前的方程 过程函数（点返回 null） */
function solverPlanEquationOf(item) {
    const coordinate = item && item.getCoordinate ? item.getCoordinate() : null;
    if (!coordinate) return null;
    if (item.getType() === 'line') {
        return solverPlanLine({x: coordinate[0][0], y: coordinate[0][1]},
                              {x: coordinate[1][0], y: coordinate[1][1]});
    }
    if (item.getType() === 'circle') {
        return solverPlanCircle({x: coordinate[0][0], y: coordinate[0][1]},
                                {x: coordinate[1][0], y: coordinate[1][1]});
    }
    return null;
}

/** 范围判据的容差（求解器用 request.eps，页面按同一口径） */
const SOLVER_PLAN_RANGE_EPS = 1e-9;

/**
 * 交点是否落在这个元素的范围内 过程函数
 * 射线 / 线段在求解器里是带范围的一等类型（见 solver/bs-core.js 的 isInRange），
 * 范围外的交点求解器根本不会作出来（同 C++ 版 bs_v8 的 IsInRange：射线按起点一侧的点积、
 * 线段按两端点同侧）。拖动图形重算解法时按同一口径夹取，才不会冒出解法里没有的点
 * @param {Object} element 元素（type 2 射线 / 3 线段 时看 bound）
 * @param {{x: number, y: number}} point
 * @param {Object[]|null} bounds 端点表（与请求里的 x1,y1,x2,y2 同形）
 * @param {number} [eps]
 * @returns {boolean}
 */
function solverPlanInRange(element, point, bounds, eps) {
    if (!element) return true;
    const bound = bounds && element.bound !== undefined && element.bound !== null ? bounds[element.bound] : null;
    if (!bound) return true;
    const tolerance = typeof eps === 'number' && eps > 0 ? eps : SOLVER_PLAN_RANGE_EPS;
    // 弧也是「元素 + 范围」：圆（type 0）带 arc 范围时按角度区间裁剪交点（a / b 是圆心）
    if (element.type === 0) {
        if (!bound.arc) return true;
        const TAU = Math.PI * 2;
        const a1 = Math.atan2(bound.y1 - element.b, bound.x1 - element.a);
        const a2 = Math.atan2(bound.y2 - element.b, bound.x2 - element.a);
        const ap = Math.atan2(point.y - element.b, point.x - element.a);
        const mod = v => { v %= TAU; return v < 0 ? v + TAU : v; };
        const tol = Math.max(tolerance, 1e-8);
        if (!bound.ccw) return mod(a2 - a1) >= mod(ap - a1) - tol;
        return mod(a1 - a2) >= mod(a1 - ap) - tol;
    }
    if (element.type !== 2 && element.type !== 3) return true;
    if (element.type === 2) {
        // 射线：点要在起点「往后」那一侧
        const dx = (bound.x1 - point.x) * (bound.x1 - bound.x2);
        const dy = (bound.y1 - point.y) * (bound.y1 - bound.y2);
        return dx + dy > -tolerance;
    }
    // 线段：点要在两端点之间（两端点同侧判据）
    const dx = (bound.x1 - point.x) * (bound.x2 - point.x);
    const dy = (bound.y1 - point.y) * (bound.y2 - point.y);
    return dx + dy < tolerance;
}

/**
 * 按计划算出「当前画布上的解法」 过程函数
 * 给定点 / 给定元素读画布对象的实时位置，新元素与新交点按计划重算；
 * 计划里没记到的（或对象已被删）就沿用记录值 —— 于是解法永远贴着图形
 * @param {Object} job {solution, result, dag, step, pointIds, elementIds, bounds, eps}
 * @returns {{points: Array, lines: Array, circles: Array}}
 */
function evaluateSolverSolutionPlan(job) {
    const {solution, result, dag, step, pointIds, elementIds, bounds, eps} = job;
    const shown = Math.max(0, Math.min(solution.newElementCount, step));
    const initialPointCount = result.initialPointCount;
    const initialElementCount = result.initialElementCount;
    const pointCount = solution.points.length;
    const elementCount = solution.elements.length;

    const points = new Array(pointCount);
    const pointValid = new Array(pointCount).fill(true);
    for (let i = 0; i < pointCount; i++) points[i] = {x: solution.points[i].x, y: solution.points[i].y};
    const elements = new Array(elementCount);
    const elementValid = new Array(elementCount).fill(true);
    for (let i = 0; i < elementCount; i++) {
        const element = solution.elements[i];
        elements[i] = {a: element.a, b: element.b, c: element.c, type: element.type};
    }

    // 给定点跟着画布对象走（拖动手柄点时位置会变）；对象被删就标无效
    for (let i = 0; i < initialPointCount && i < pointIds.length; i++) {
        const item = geometryManager.get(pointIds[i]);
        if (!item || item.getType() !== 'point') {
            pointValid[i] = false;
            continue;
        }
        points[i] = {x: item.x, y: item.y};
    }
    // 给定元素用对象当前的方程（于是给定直线会跟着它的端点转）；
    // 线段 / 射线还要带上类型与范围，下面跟它们的交点按范围夹取
    for (let i = 0; i < initialElementCount && i < elementIds.length; i++) {
        const equation = solverPlanEquationOf(geometryManager.get(elementIds[i]));
        if (!equation) {
            elementValid[i] = false;
            continue;
        }
        const recorded = solution.elements[i] || {};
        elements[i] = Object.assign(equation, {type: recorded.type, bound: recorded.bound});
    }

    const overlay = {points: [], lines: [], circles: []};
    for (let s = 1; s <= shown; s++) {
        const elementIndex = initialElementCount + s - 1;
        if (elementIndex >= elementCount) break;
        const definition = dag && dag.definitions ? dag.definitions[elementIndex] : null;
        // 反推不出定义（或定义点已失效）就无法跟着图形重算 —— 标为无效，宁可不画，
        // 也不能拿旧坐标硬画：那样图形一变形，它就会停在原地「悬空卡住」
        if (!definition) {
            elementValid[elementIndex] = false;
        } else if (pointValid[definition[0]] && pointValid[definition[1]] &&
                   points[definition[0]] && points[definition[1]]) {
            elements[elementIndex] = solution.elements[elementIndex].type === 0
                ? solverPlanCircle(points[definition[0]], points[definition[1]])
                : solverPlanLine(points[definition[0]], points[definition[1]]);
        } else {
            elementValid[elementIndex] = false;
        }

        // 这一步新出现的交点：来源无效、或两个元素已经不相交时，这个点同样无效
        for (let pi = initialPointCount; pi < pointCount; pi++) {
            if (solution.pointBirth[pi] !== s) continue;
            const origin = dag && dag.origins ? dag.origins[pi] : null;
            if (!origin || !elementValid[origin[0]] || !elementValid[origin[1]] ||
                !elements[origin[0]] || !elements[origin[1]]) {
                pointValid[pi] = false;
                continue;
            }
            // 交点还要落在两个元素各自的范围内：给定线段 / 射线的延长线上不会有点
            const candidates = solverPlanIntersections(elements[origin[0]], elements[origin[1]])
                .filter(candidate => solverPlanInRange(elements[origin[0]], candidate, bounds, eps)
                    && solverPlanInRange(elements[origin[1]], candidate, bounds, eps));
            if (!candidates.length) {
                pointValid[pi] = false;
                continue;
            }
            // 两个分支时取离记录位置最近的那个
            const recorded = solution.points[pi];
            let best = candidates[0];
            let bestDistance = Infinity;
            candidates.forEach(candidate => {
                const distance = (candidate.x - recorded.x) * (candidate.x - recorded.x)
                    + (candidate.y - recorded.y) * (candidate.y - recorded.y);
                if (distance < bestDistance) {
                    bestDistance = distance;
                    best = candidate;
                }
            });
            points[pi] = best;
        }

        if (!elementValid[elementIndex]) continue;
        const element = elements[elementIndex];
        if (element.type === 0) {
            overlay.circles.push({x: element.a, y: element.b, r: Math.sqrt(Math.max(0, element.c))});
        } else if (definition) {
            overlay.lines.push({x1: points[definition[0]].x, y1: points[definition[0]].y,
                                x2: points[definition[1]].x, y2: points[definition[1]].y});
        } else {
            overlay.lines.push(solverLineFromEquation(element));
        }
        for (let pi = initialPointCount; pi < pointCount; pi++) {
            if (solution.pointBirth[pi] === s && pointValid[pi]) overlay.points.push(points[pi]);
        }
    }
    // 网格模式下内核把格点当「已知点」铺进去（pointBirth 记 0、下标又排在给定点之后），
    // 按「出生步」永远画不出来 —— 可解法常常正是架在这些格点上的（line/ray 工具在网格题里的解
    // 几乎都会用格点），于是要把**解法真正用到**的那几个格点补画出来，
    // 否则面板上的解法看起来「凭空画出了线」（见 #5）
    const usedLattice = new Set();
    for (let s = 1; s <= shown; s++) {
        const elementIndex = initialElementCount + s - 1;
        const definition = dag && dag.definitions ? dag.definitions[elementIndex] : null;
        if (!definition) continue;
        definition.forEach(pi => {
            if (pi >= initialPointCount && solution.pointBirth[pi] === 0 && pointValid[pi] && points[pi]) {
                usedLattice.add(pi);
            }
        });
    }
    usedLattice.forEach(pi => overlay.points.push(points[pi]));
    // 给定线段 / 射线**不再补画整条直线**：求解器已经按它们的范围夹取交点
    // （见 board-tools.js 的 buildSolverRequest），解法用到的每一段都在范围内，
    // 画布上本来就有那些图形，覆盖层不必再画
    return overlay;
}

/**
 * 绘制求解器给出的解法 过程函数
 * 有可动计划就按计划现算（拖动图形时跟着变形），否则画面板给的快照；
 * 圆 → 弧，直线 → 裁到可视范围，点 → 实心圆。
 * 点 / 线 / 圆一律半透明（见 SOLVER_SOLUTION_ALPHA）：解法压在给定图形与自己的作图之上，
 * 全不透明时容易看不清下面的原图
 */
function drawSolverSolutionOverlay() {
    const overlay = solverSolutionPlan ? evaluateSolverSolutionPlan(solverSolutionPlan) : solverSolutionOverlay;
    if (!overlay) return;
    ct.save();
    ct.globalAlpha = SOLVER_SOLUTION_ALPHA;
    ct.strokeStyle = SOLVER_SOLUTION_COLOR;
    ct.fillStyle = SOLVER_SOLUTION_COLOR;
    ct.lineWidth = 3 / transform.scale;
    ct.lineCap = 'round';
    overlay.circles.forEach(circle => {
        ct.beginPath();
        ct.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
        ct.stroke();
    });
    overlay.lines.forEach(line => {
        const bounds = ToolsFunction.getLineBounds(
            [line.x1, line.y1, line.x2, line.y2, canvasWidth, canvasHeight], transform);
        ct.beginPath();
        ct.moveTo(bounds.p1.x, bounds.p1.y);
        ct.lineTo(bounds.p2.x, bounds.p2.y);
        ct.stroke();
    });
    overlay.points.forEach(point => {
        ct.beginPath();
        ct.arc(point.x, point.y, 4 / transform.scale, 0, Math.PI * 2);
        ct.fill();
    });
    ct.restore();
}

/**
 * 绘制关系雷达标出来的隐含关系 过程函数
 * 存的是对象 id，每帧拿当前坐标重算（GeoRelations.evaluateOverlay）—— 图形一动，紫色标记跟着动；
 * 算不出来的（对象被删、关系已不成立）不画，交给面板标「已失效」。
 * 画在解法覆盖层之后（关系通常比解法更「宽」，压在上面看得清）
 */
function drawRelationRadarOverlay() {
    if (!relationRadarOverlay || typeof GeoRelations === 'undefined') return;
    const overlay = GeoRelations.evaluateOverlay(relationRadarOverlay, relationRadarLookup);
    if (!overlay.lines.length && !overlay.circles.length && !overlay.arcs.length && !overlay.points.length) return;
    ct.save();
    ct.globalAlpha = RELATION_RADAR_ALPHA;
    ct.strokeStyle = RELATION_RADAR_COLOR;
    ct.fillStyle = RELATION_RADAR_COLOR;
    ct.lineWidth = 2.5 / transform.scale;
    ct.lineCap = 'round';
    // 角 / 角平分线的弧：用虚线，与直线段区分开
    const dash = [6 / transform.scale, 5 / transform.scale];
    const drawCircle = circle => {
        ct.beginPath();
        ct.arc(circle.cx, circle.cy, circle.r, 0, Math.PI * 2);
        ct.stroke();
    };
    const drawLine = line => {
        let bounds;
        if (line.segment) {
            // 线上比：只连两点之间的线段，不延伸到画布边界
            bounds = {p1: {x: line.x1, y: line.y1}, p2: {x: line.x2, y: line.y2}};
        } else {
            bounds = ToolsFunction.getLineBounds(
                [line.x1, line.y1, line.x2, line.y2, canvasWidth, canvasHeight], transform);
        }
        ct.beginPath();
        ct.moveTo(bounds.p1.x, bounds.p1.y);
        ct.lineTo(bounds.p2.x, bounds.p2.y);
        ct.stroke();
    };
    // 实线：平行 / 垂直的那两条线、紧圆规复制出来的圆
    ct.setLineDash([]);
    overlay.circles.filter(circle => !circle.dashed).forEach(drawCircle);
    overlay.lines.filter(line => !line.dashed).forEach(drawLine);
    // 虚线：多点共线 / 多点共圆 / 等距中心（见 bs-relations.js 的 DASHED_KINDS）
    ct.setLineDash(dash);
    overlay.circles.filter(circle => circle.dashed).forEach(drawCircle);
    overlay.lines.filter(line => line.dashed).forEach(drawLine);
    // 角 / 角平分线的弧：也是虚线，与直线段区分开
    overlay.arcs.forEach(arc => {
        ct.beginPath();
        ct.arc(arc.cx, arc.cy, arc.r, arc.from, arc.from + arc.delta, arc.delta < 0);
        ct.stroke();
    });
    ct.setLineDash([]);
    overlay.points.forEach(point => {
        ct.beginPath();
        ct.arc(point.x, point.y, 4 / transform.scale, 0, Math.PI * 2);
        ct.fill();
    });
    ct.restore();
}

// 静态底图缓存：几万个对象的全量重绘要几百 ms，而鼠标移动时图形本身并没变，
// 只是草稿预览 / 光标在动。每次 drawContent 画完静态层就顺手把像素存一份，
// 鼠标移动时若状态签名未变就直接贴底图、只重画动态层，避免每帧重绘全图。
const staticLayerCanvas = document.createElement('canvas');
const staticLayerCt = staticLayerCanvas.getContext('2d');
let staticLayerKey = '';
// 当前这一帧已经画过标签的屏幕像素：同像素重叠的标签只画一次（见 drawLabel）
let labelScreenKeys = null;

const staticLayerSignature = () => {
    const lists = typeof geometryElementLists === 'object' && geometryElementLists ? geometryElementLists : null;
    let listsKey = '';
    if (lists) {
        for (const key of Object.keys(lists).sort()) {
            const set = lists[key];
            // 标记栏一般很小，直接带内容比只带 size 更能防止「数量不变但成员换了」时漏刷新
            listsKey += key + ':' + (set ? [...set].join(',') : '') + ';';
        }
    }
    return [isCanvasDark() ? 'dark' : 'light',
        canvas.width, canvas.height, canvasRatio,
        transform.x, transform.y, transform.scale,
        typeof tool === 'string' ? tool : '',
        typeof subTool === 'string' ? subTool : '',
        typeof geometryManager !== 'undefined' && geometryManager
            ? geometryManager.getAllByOrder().length : 0,
        typeof storageManager !== 'undefined' && storageManager ? storageManager.pointer : -1,
        listsKey,
    ].join('|');
};

/** 画动态层（草稿预览 / 光标 / 测量数字）：静态底图之上只重画这几样 */
function drawDynamicLayers() {
    // 绘制绘制中的半透明预览
    drawToolPreview();
    // 绘制光标
    drawPointer();
    // 测量对象的数字部分压在最顶层
    drawMeasurementLabels();
}

function drawContent() {
    // 重置变换，按物理像素清屏
    ct.setTransform(1, 0, 0, 1, 0, 0);
    ct.clearRect(0, 0, canvas.width, canvas.height);

    // 保存当前状态
    ct.save();

    // 绘制背景颜色
    drawColor();

    // 物理像素 → CSS 像素：之后都是逻辑坐标绘制。
    // 用 resize 时定下的 canvasRatio，而不是当场再读一次 devicePixelRatio —— 中途 dpr 变了
    // （浏览器缩放 / 拖到另一块屏 / 移动端旋转）就会与后备像素分家：图形被拉伸失真、点击也跟着偏
    ct.scale(canvasRatio, canvasRatio);

    // 应用变换
    ct.translate(transform.x, transform.y);
    ct.scale(transform.scale, transform.scale);

    // 高级工具标注层：浅灰、最细，先于图形绘制 —— 压在图形最底层，
    // 连线 / 圆会自然盖住它，所以不必判断「有没有连线」，也不参与任何交互
    drawToolNotationLayer();
    // 测量对象的图形部分（虚线 / 角弧 / 填充）压在最底层
    drawMeasurementLayer();

    // 绘制图形（同帧内按标签落点去重，避免几万个标签压在同一像素上重复描字）
    labelScreenKeys = new Set();
    drawShapes();
    labelScreenKeys = null;

    // 绘制求解器解法（品红覆盖层，画在图形之上）
    drawSolverSolutionOverlay();

    // 绘制关系雷达标出来的隐含关系（紫色覆盖层，压在解法之上）
    drawRelationRadarOverlay();

    // 静态层画完：存一份像素底图供鼠标移动的预览帧复用（此时还没画预览 / 光标）
    if (staticLayerCanvas.width !== canvas.width || staticLayerCanvas.height !== canvas.height) {
        staticLayerCanvas.width = canvas.width;
        staticLayerCanvas.height = canvas.height;
    }
    staticLayerCt.setTransform(1, 0, 0, 1, 0, 0);
    staticLayerCt.clearRect(0, 0, canvas.width, canvas.height);
    staticLayerCt.drawImage(canvas, 0, 0);
    staticLayerKey = staticLayerSignature();

    drawDynamicLayers();

    // 恢复状态
    ct.restore();

    // 关系雷达的「已失效」标记跟着画布走：图形一动，某条关系可能就不成立了。
    // 面板自己做了节流（面板在 board-tools.js 里），这里只负责喊一声
    window.relationRadarAfterDraw?.();
}

/**
 * 鼠标移动时的快速重绘 过程函数
 * 静态图形未变时直接贴缓存底图、只重画草稿预览 / 光标 / 测量数字；
 * 任何几何 / 样式 / 变换 / 工具 / 标记变化都会让 drawContent 刷新底图与签名，
 * 签名不符时这里退回全量 drawContent，保证显示绝不错位
 */
window.drawPreviewFrame = () => {
    // 按住拖动时几何可能实时变化（如移动工具拖点、拖画布），不走缓存以免底图滞后
    if (typeof isPressing !== 'undefined' && isPressing) {
        drawContent();
        return;
    }
    const key = staticLayerSignature();
    if (!staticLayerKey || key !== staticLayerKey || !staticLayerCanvas.width) {
        drawContent();
        return;
    }
    ct.setTransform(1, 0, 0, 1, 0, 0);
    ct.clearRect(0, 0, canvas.width, canvas.height);
    ct.drawImage(staticLayerCanvas, 0, 0);
    ct.save();
    ct.scale(canvasRatio, canvasRatio);
    ct.translate(transform.x, transform.y);
    ct.scale(transform.scale, transform.scale);
    drawDynamicLayers();
    ct.restore();
    window.relationRadarAfterDraw?.();
};

/**
 * 绘制背景颜色 过程函数
 */
function drawColor() {
    ct.fillStyle = isCanvasDark() ? CANVAS_DARK_BG : 'rgb(255, 255, 255)';
    ct.fillRect(0, 0, canvas.width, canvas.height);
}

/**
 * 预览形状对应表 常量
 * 键是工具名，值是预览时要画的图形；一次点击就能完成的工具不需要预览
 */
const previewShapes = {
    line: 'line',
    ray: 'ray',
    lineSegment: 'lineSegment',
    circle: 'circle',
    threePointCircle: 'circle3',
    semicircle: 'semicircle',
    arc: 'arc',
    arc3: 'arc3',
    perpendicularBisector: 'perpendicularBisector',
    middlePoint: 'middlePoint',
    // 切换项里的工具：键名用 subTool
    threePointCompass: 'compassCircle',
    threePointAngleBisector: 'bisector',
    // 没有小项切换的页面（关卡游玩的角平分线 / 圆规）里 subTool 就是工具名本身，也要能找到形状
    compass: 'compassCircle',
    angleBisector: 'bisector',
    // 圆心工具只用光标下那个点预览（落在圆的圆心上，见 board-tools.js 的 drawPreview），不在这里画
    // 复制圆规：先点一个圆，圆心跟着光标走（半径 = 那个圆的半径），图形还是圆
    compassCopy: 'circle',
    // 复制角：选完源角三点 + 目标始边上的点后，光标处补目标顶点，预览复制出来的射线
    copyAngle: 'copyAngle',
    // 两直线角平分线：点了第一条线、光标靠近第二条线时才预览
    twoLineAngleBisector: 'twoLineBisector',
    // 点 + 线混合的工具：先点了线之后，光标处的点补上，预览过它的平行线 / 垂线
    parallelLine: 'parallelLine',
    perpendicularLine: 'perpendicularLine',
    // 切线：先点了点 → 光标靠近圆才预览（过该点的两条切线）；先点了圆 → 光标处补点预览切线
    tangent: 'tangent',
    // 极线：先点了圆 → 光标处补一个点，预览该点关于这个圆的极线
    polarLine: 'line',
    // 极点：先选了圆/线后，光标靠近线/圆时预览计算出来的极点
    polarPoint: 'pole',
};

/**
 * 绘制预览配置 过程函数
 * 至少要点两次的工具才做预览；切换项里的工具按 subTool 找形状
 * @returns {{keys: string[], need: number, shape: string}|null}
 */
function toolPreviewConfig() {
    if (typeof tool !== 'string' || typeof subTool !== 'string') return null;
    const shape = previewShapes[subTool] || previewShapes[tool];
    if (!shape) return null;
    if (typeof toolItems === 'undefined') return null;
    const choiceDict = toolItems[tool]?.choice;
    if (!choiceDict) return null;
    // 与 loadChoice 一致：有 general 就用 general，否则用当前切换项
    const subChoiceDict = Object.keys(choiceDict).includes('general') ? choiceDict.general : choiceDict[subTool];
    if (!subChoiceDict) return null;
    const types = Object.values(subChoiceDict);
    if (types.length < 2) return null;
    return {keys: Object.keys(subChoiceDict), need: types.length, shape: shape};
}

/**
 * 预览用的光标位置 过程函数（主画布里的半透明草稿图）
 * 靠近已有点时吸到点上；否则吸到最近的线 / 圆上（点工具落在对象上也是这个行为）；都没有就用原始位置
 *
 * 注意：这里只是三处吸附中的②；①是 board-tools.js drawPreview（覆盖层「光标下的小圆点」，
 * PointerEvent 原始坐标），③是 playPage.js / index.js mouseUpEventFunction →
 * snapCursorPosition（真正落点）。三处都从原始光标坐标进入、共用 board-tools.js 的
 * previewSnapLogicalOf，各吸一次。pointerPosition 在鼠标 / 触摸移动时记的也是原始坐标，
 * 不能再在这里二次吸附 —— 否则草稿图是 snap(snap(raw))，会与预览点错位。
 * @returns {number[]}
 */
function previewCursor() {
    // pointerPosition 已是原始光标坐标（见 mouseMoveEventFunction / touchmoveEventFunction），
    // 这里只做一次吸附，和覆盖层预览点、真正落点完全同源
    const cursor = [
        (pointerPosition.x - transform.x) / transform.scale,
        (pointerPosition.y - transform.y) / transform.scale,
    ];
    // 与光标下那个预览点用同一套吸附逻辑（board-tools.js 的预览吸附）：
    // 之前这里少算了「相交的位置」这一档，于是点预览吸在正确的交点上、
    // 半透明图形预览却从邻近的另一个交点旁边擦过去（两个交点靠得近时特别明显）
    if (typeof window.previewSnapLogical === 'function') {
        const snap = window.previewSnapLogical(cursor[0], cursor[1]);
        return [snap.x, snap.y];
    }
    const [nearId] = geometryManager.near(cursor, ['point']);
    if (nearId) return geometryManager.get(nearId).getCoordinate();
    const [elementId] = geometryManager.near(cursor, ['line', 'circle']);
    const element = elementId ? geometryManager.get(elementId) : null;
    const coord = element?.getCoordinate?.();
    if (!coord) return cursor;
    const p1 = {x: coord[0][0], y: coord[0][1]};
    const p2 = {x: coord[1][0], y: coord[1][1]};
    const p3 = {x: cursor[0], y: cursor[1]};
    if (element.getType() === 'line') {
        // 不夹紧的投影：nearPointOnLine 会把比例夹到 [0,1]，落在渲染段外的点会被拽回端点
        const point = ToolsFunction.onlineCoordinateOf(p1, p2, p3);
        return [point.x, point.y];
    }
    const value = ToolsFunction.nearPointOnCircle(p1, p3);
    const point = ToolsFunction.radianToCoordinate(p1, p2, value);
    return [point.x, point.y];
}

/**
 * 测量工具的半透明光标预览状态 过程函数（仅非游玩模式的画板页）
 * 用一个临时 Measurement 走与真正落定后完全相同的几何 / 数值计算，保证预览的数值、
 * 角弧、填充与最终图形一致；选中点跟随光标补齐：
 *   · 长度：已选 1 个点 → 光标补第二点；
 *   · 角度：已选 2 个点 → 光标补顶点外的第三点（三点角）；两直线角则已选 1 条线 → 光标附近第二条线；
 *   · 面积：已选 ≥2 个点 → 光标补下一个顶点，闭合前一直跟着画多边形。
 * @returns {{shape: 'metric', metric: Measurement, cursor: number[]|null}|null}
 */
function metricCursorPreviewState() {
    if (typeof tools === 'undefined' || !tools.metric || !Array.isArray(tools.metric.selected)) return null;
    const kind = subTool || 'metricLength';
    if (kind !== 'metricLength' && kind !== 'metricAngle' && kind !== 'metricArea') return null;
    const selected = tools.metric.selected;
    const pointOf = item => {
        if (item?.getType?.() !== 'point') return null;
        const coord = item.getCoordinate?.();
        return Array.isArray(coord) && typeof coord[0] === 'number' ? [coord[0], coord[1]] : null;
    };
    const cursor = previewCursor();
    // 面积预览跨过「刚点完（previewWaiting）」与「光标吸到已选点（sameAsSelected）」两层门控：
    // 只要拼出的多边形面积不为 0 就照常显示（含刚点新点、点空白、靠近首点准备闭合）。
    // 长度 / 角度仍与其他工具一样，等指针移开、且不压在已选点上才画预览。
    const isArea = kind === 'metricArea';
    if (!isArea && previewWaiting()) return null;
    const sameAsSelected = selected.some(item => {
        const coord = pointOf(item);
        return coord && Math.abs(coord[0] - cursor[0]) < 1e-6 && Math.abs(coord[1] - cursor[1]) < 1e-6;
    });
    if (!isArea && sameAsSelected) return null;
    const cursorPoint = {
        getType: () => 'point',
        getCoordinate: () => [cursor[0], cursor[1]],
        getValid: () => true,
    };
    let metricType = null, figures = null, showCursorDot = true;
    if (kind === 'metricLength') {
        // 选了线时点一下就成，不需要预览；只处理「先点一个点」的情况
        if (selected.length === 1 && pointOf(selected[0])) {
            metricType = 'l';
            figures = [selected[0], cursorPoint];
        }
    } else if (kind === 'metricAngle') {
        if (selected.length === 2 && pointOf(selected[0]) && pointOf(selected[1])) {
            metricType = 'd';
            figures = [selected[0], selected[1], cursorPoint];
        } else if (selected.length === 1 && selected[0].getType?.() === 'line') {
            // 两直线角：已点第一条线，光标靠近另一条线时预览两条线的夹角
            const rawCursor = [
                (pointerPosition.x - transform.x) / transform.scale,
                (pointerPosition.y - transform.y) / transform.scale,
            ];
            const [secondId] = geometryManager.near(rawCursor, ['line'], 1, [selected[0].getId()]);
            const second = secondId ? geometryManager.get(secondId) : null;
            if (second) {
                metricType = 'd';
                figures = [selected[0], second];
                showCursorDot = false;
            }
        }
    } else if (kind === 'metricArea') {
        if (selected.length >= 2 && selected.every(item => pointOf(item))) {
            metricType = 'a';
            figures = selected.concat([cursorPoint]);
        }
    }
    if (!metricType || !figures) return null;
    const metric = new Measurement('__metric_preview__', metricType, figures);
    // 与 MetricTool.create 同一套预设：颜色 / 线径 / 字号 / 位数 / 角弧半径 / 填充透明度 / 标签
    const presetKey = typeof geombpStylePresets !== 'undefined'
        ? geombpStylePresets.metricPresetKey(metricType)
        : (metricType === 'd' ? 'metricAngle' : metricType === 'a' ? 'metricArea' : 'metricLength');
    const preset = typeof geometryStyle !== 'undefined' && geometryStyle[presetKey];
    if (preset) {
        if (preset.color) metric.modifyColor(preset.color);
        if (preset.width) metric.modifyWidth(preset.width);
        if (typeof preset.showName === 'boolean') metric.modifyShowName(preset.showName);
        if (typeof preset.fontSize === 'number') metric.modifyFontSize(preset.fontSize);
        if (typeof preset.decimals === 'number') metric.modifyDecimals(preset.decimals);
        if (typeof preset.fillOpacity === 'number') metric.modifyFillOpacity(preset.fillOpacity);
        if (typeof preset.angleRadiusLevel === 'number') metric.modifyAngleRadiusLevel(preset.angleRadiusLevel);
    }
    const previewShape = metric.getMetricGeometry();
    if (!previewShape) return null;
    // 面积退化为 0（所有点共线 / 重合）时不画；否则即便 waiting / 吸到已选点也照常显示
    if (isArea && !(previewShape.value > 1e-9)) return null;
    return {shape: 'metric', metric, cursor: showCursorDot ? cursor : null};
}

/**
 * 预览状态 过程函数
 * 已经点过「需要的点数 - 1」个点时（还差最后一次点击），用鼠标位置补齐最后一点
 * @returns {{shape: string, coords: number[][]}|null}
 */
function toolPreviewState() {
    // 交点工具拖拽作图：这一笔会一次标出这一对图形的全部交点，预览也得把全部候选画出来，
    // 而不是只画工具缓存里那个吸附到最近交点的「跟随点」（缓存点已由 drawShapes 跳过）。
    // 放在 isDragging 的通用拦截之前：其它工具拖拽时的草稿由真对象绘制，交点工具没有草稿图形
    if (tool === 'intersection' && typeof isDragging !== 'undefined' && isDragging && !previewSuppressed) {
        const first = geometryManager.getToolKey('intersection', 'choice1');
        const second = geometryManager.getToolKey('intersection', 'choice2');
        if (!first || !second || first === second) return null;
        const coords = ToolsFunction.intersectionCandidates(first, second)
            .filter(item => ToolsFunction.pointInElementRange(item.x, item.y, first)
                && ToolsFunction.pointInElementRange(item.x, item.y, second))
            .map(item => [item.x, item.y]);
        return coords.length ? {shape: 'intersections', coords} : null;
    }
    if (typeof isDragging === 'undefined' || isDragging) return null;
    // 双指缩放进行中：先不画预览（否则会跟着缩放反复跳）
    if (previewSuppressed) return null;
    // 非游玩模式的测量工具（tool === 'metric' 只在画板页存在）：
    // 长度点了一个点、角度 / 面积点了两个点后，其余位置跟随光标画半透明数值预览
    // （关系判断是选两个对象弹窗，不画草稿）。
    // 放在 previewWaiting 之前：面积预览在「刚点完」时只要面积不为 0 也照常显示，
    // 长度 / 角度仍由 metricCursorPreviewState 内部守 previewWaiting。
    if (tool === 'metric') return metricCursorPreviewState();
    // 刚点完一下、指针还没真的移动：先不画预览
    if (previewWaiting()) return null;
    // 没吸附过的原始光标位置：用来判断「光标靠近了哪个圆 / 哪条线」
    const rawCursor = [
        (pointerPosition.x - transform.x) / transform.scale,
        (pointerPosition.y - transform.y) / transform.scale,
    ];
    const config = toolPreviewConfig();
    if (!config) return null;
    const selected = config.keys.map(key => geometryManager.getToolKey(tool, key)).filter(item => item);
    if (selected.length !== config.need - 1) return null;
    const cursor = previewCursor();
    // 刚点完第一个点时，光标还压在那个点上：两点重合，方向不定（会被画成一条默认竖直的线），
    // 所以这时的预览先不画，等光标真的移开再给
    const sameAsSelected = selected.some(item => {
        const coord = item.getCoordinate?.();
        return Array.isArray(coord) && typeof coord[0] === 'number'
            && Math.abs(coord[0] - cursor[0]) < 1e-6 && Math.abs(coord[1] - cursor[1]) < 1e-6;
    });
    if (sameAsSelected) return null;
    // 弧工具的预览必须和最终弧段保持一致，不能直接复用整圆预览。
    if (subTool === 'semicircle') {
        return {shape: 'semicircle', coords: [selected[0].getCoordinate(), cursor]};
    }
    if (subTool === 'arc') {
        const center = selected[0].getCoordinate();
        const start = selected[1].getCoordinate();
        const radius = Math.hypot(start[0] - center[0], start[1] - center[1]);
        const resolved = typeof prospectiveArcPoint === 'function'
            ? prospectiveArcPoint(subTool, rawCursor[0], rawCursor[1])
            : null;
        const endpoint = resolved
            ? [resolved.x, resolved.y]
            : cursor;
        const angle = Math.atan2(endpoint[1] - center[1], endpoint[0] - center[0]);
        return {
            shape: 'arc',
            coords: [center, start, [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)]],
            previewPoint: endpoint,
        };
    }
    if (subTool === 'arc3') {
        return {shape: 'arc3', coords: [selected[0].getCoordinate(), selected[1].getCoordinate(), cursor]};
    }
    // 复制圆规：先点了一个圆之后，光标处就是圆心，半径跟着那个圆（还没点圆时没有预览）
    if (subTool === 'compassCopy') {
        const circle = selected.find(item => item.getType() === 'circle');
        const coord = circle?.getCoordinate?.();
        if (!coord) return null;
        const radius = Math.hypot(coord[1][0] - coord[0][0], coord[1][1] - coord[0][1]);
        return {shape: 'circle', coords: [cursor, [cursor[0] + radius, cursor[1]]]};
    }
    // 两直线角平分线：点了第一条线之后，光标靠近第二条线时才预览（作出的就是两条，预览也画两条）
    if (subTool === 'twoLineAngleBisector') {
        const first = selected.find(item => item.getType() === 'line');
        if (!first) return null;
        const [secondId] = geometryManager.near(rawCursor, ['line'], 1, [first.getId()]);
        const second = secondId ? geometryManager.get(secondId) : null;
        const bisectors = second ? previewTwoLineBisectors(first, second) : null;
        return bisectors ? {shape: 'twoLineBisector', coords: bisectors} : null;
    }
    // 切线：先点了点 → 光标靠近一个圆时才预览（过该点的两条切线，圆上一条、圆内没有）；
    // 先点了圆 → 光标处补一个点（像平行线 / 垂线那样），预览过它的两条切线
    if (tool === 'tangent' || subTool === 'tangent') {
        const pickedPoint = selected.find(item => item.getType() === 'point');
        const pickedCircle = selected.find(item => item.getType() === 'circle');
        if (pickedPoint) {
            const [circleId] = geometryManager.near(rawCursor, ['circle'], 1);
            const circle = circleId ? geometryManager.get(circleId) : null;
            const lines = circle ? previewTangentLines(pickedPoint.getCoordinate(), circle) : null;
            // coords 是「依次成对的点」的平铺（切点、远端、切点、远端…），绘制时按两个一组取
            return lines && lines.length ? {shape: 'tangent', coords: lines.flat()} : null;
        }
        if (pickedCircle) {
            const lines = previewTangentLines(cursor, pickedCircle);
            return lines && lines.length ? {shape: 'tangent', coords: lines.flat()} : null;
        }
        return null;
    }
    // 极点：先选了圆 → 光标靠近线时预览；先选了线 → 光标靠近圆时预览
    if (subTool === 'polarPoint') {
        const picked = selected[0];
        if (!picked) return null;
        if (picked.getType() === 'circle') {
            const [lineId] = geometryManager.near(rawCursor, ['line'], 1);
            const line = lineId ? geometryManager.get(lineId) : null;
            const pole = line ? previewPole(line, picked) : null;
            return pole ? {shape: 'pole', coords: [pole]} : null;
        }
        if (picked.getType() === 'line') {
            const [circleId] = geometryManager.near(rawCursor, ['circle'], 1);
            const circle = circleId ? geometryManager.get(circleId) : null;
            const pole = circle ? previewPole(picked, circle) : null;
            return pole ? {shape: 'pole', coords: [pole]} : null;
        }
        return null;
    }
    // 极线：先点了点 → 光标靠近一个圆才预览；先点了圆 → 光标处补一个点，预览该点的极线
    if (subTool === 'polarLine') {
        const pickedPoint = selected.find(item => item.getType() === 'point');
        const pickedCircle = selected.find(item => item.getType() === 'circle');
        if (pickedPoint) {
            const [circleId] = geometryManager.near(rawCursor, ['circle'], 1);
            const circle = circleId ? geometryManager.get(circleId) : null;
            const coords = circle ? previewPolarLine(pickedPoint.getCoordinate(), circle) : null;
            return coords ? {shape: 'line', coords: coords} : null;
        }
        if (pickedCircle) {
            const coords = previewPolarLine(cursor, pickedCircle);
            return coords ? {shape: 'line', coords: coords} : null;
        }
        return null;
    }
    // 平行线 / 垂线：先点了线，光标处补一个点
    if (tool === 'parallelLine' || tool === 'perpendicularLine') {
        const line = selected.find(item => item.getType() === 'line');
        if (!line) return null;
        const lineCoord = line.getCoordinate();
        if (!lineCoord) return null;
        return {shape: config.shape, coords: [cursor, lineCoord[0], lineCoord[1]]};
    }
    // 三点圆规：前两点定半径，光标处是圆心（没有小项切换时 subTool 就是 'compass'）
    if (tool === 'compass' && subTool !== 'compassCopy') {
        return {shape: config.shape, coords: [cursor, selected[0].getCoordinate(), selected[1].getCoordinate()]};
    }
    return {shape: config.shape, coords: selected.map(item => item.getCoordinate()).concat([cursor])};
}

/**
 * 两条直线的两条角平分线（预览用）
 * @param {Object} line1 直线一
 * @param {Object} line2 直线二
 * @returns {number[][]|null} [交点, 第一条角平分线方向上的远点, 第二条角平分线方向上的远点]；平行时返回 null
 */
function previewTwoLineBisectors(line1, line2) {
    const coord1 = line1.getCoordinate?.();
    const coord2 = line2.getCoordinate?.();
    const cross = ToolsFunction.lineIntersectionByGeometryObject(line1, line2);
    if (!coord1 || !coord2 || !cross || !cross.flag) return null;
    const unit = (p, q) => {
        const norm = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return norm ? [(q[0] - p[0]) / norm, (q[1] - p[1]) / norm] : null;
    };
    const dir1 = unit(coord1[0], coord1[1]);
    const dir2 = unit(coord2[0], coord2[1]);
    if (!dir1 || !dir2) return null;
    const apex = [cross.value.x, cross.value.y];
    const far = 10000;
    // 两个方向的角平分：单位方向相加与相减各得一条（相减那条在两线平行时退化，会被过滤掉）
    const points = [[dir1[0] + dir2[0], dir1[1] + dir2[1]], [dir1[0] - dir2[0], dir1[1] - dir2[1]]]
        .map(dir => {
            const norm = Math.hypot(dir[0], dir[1]);
            return norm > 1e-9 ? [apex[0] + dir[0] / norm * far, apex[1] + dir[1] / norm * far] : null;
        })
        .filter(item => item);
    if (!points.length) return null;
    return [apex].concat(points);
}

/**
 * 过一点作圆的切线（预览用） 过程函数
 * 与切线对象的算法同一口径（toolsFunction.js 的 tangent 分支）：起点都取切点，
 * 点在圆上一条（逆时针切向）、圆外两条、圆内没有
 * @param {number[]} from 过点（逻辑坐标）
 * @param {Object} circle 切圆
 * @returns {number[][]} 依次成对的点（切点、远端…），每条切线两个；没有切线时返回空数组
 */
function previewTangentLines(from, circle) {
    const coord = circle?.getCoordinate?.();
    if (!coord) return [];
    const [cx, cy] = coord[0];
    const radius = Math.hypot(coord[1][0] - cx, coord[1][1] - cy);
    if (radius < 1e-12) return [];
    const [ax, ay] = from;
    const distance = Math.hypot(ax - cx, ay - cy);
    if (distance < radius - 1e-10) return [];
    const far = 10000;
    // 切线用「切点 + 远端」两点表示（画的时候再按画布裁成一条线）
    const lineAt = angle => {
        const tx = cx + radius * Math.cos(angle);
        const ty = cy + radius * Math.sin(angle);
        const dx = tx - ax;
        const dy = ty - ay;
        const norm = Math.hypot(dx, dy);
        if (norm < 1e-12) return null;
        return [[tx, ty], [tx + dx / norm * far, ty + dy / norm * far]];
    };
    if (Math.abs(distance - radius) <= 1e-10) {
        // 点在圆上：只有一条，方向与半径垂直（与切线对象 index 0 一致）
        const dirX = (ay - cy) / radius;
        const dirY = -(ax - cx) / radius;
        return [[[ax - dirX * far, ay - dirY * far], [ax + dirX * far, ay + dirY * far]]];
    }
    const offset = Math.acos(radius / distance);
    const base = Math.atan2(ay - cy, ax - cx);
    return [base - offset, base + offset].map(lineAt).filter(item => item);
}

/**
 * 线关于圆的极点（预览用） 过程函数
 * 与 toolsFunction.js 的 polarPoint 同一口径：线 s 关于圆 c 的极点
 * @param {Object} line 线
 * @param {Object} circle 圆
 * @returns {number[]|null} 极点坐标；线过圆心（极点在无穷远）时 null
 */
function previewPole(line, circle) {
    const lineCoord = line?.getCoordinate?.();
    const circleCoord = circle?.getCoordinate?.();
    if (!lineCoord || !circleCoord) return null;
    const p1 = {x: lineCoord[0][0], y: lineCoord[0][1]};
    const p2 = {x: lineCoord[1][0], y: lineCoord[1][1]};
    const c1 = {x: circleCoord[0][0], y: circleCoord[0][1]};
    const c2 = {x: circleCoord[1][0], y: circleCoord[1][1]};
    const pole = ToolsFunction.polarPoint(p1, p2, c1, c2);
    return pole ? [pole.x, pole.y] : null;
}

/**
 * 点关于圆的极线（预览用） 过程函数
 * 与 toolsFunction.js 的 polarLine 分支同一口径：垂足 = 圆心 + (P-圆心)·r²/|P-圆心|²，
 * 方向 = P→圆心在屏幕上逆时针 90°（画布 y 轴向下），单位 = |P-圆心|
 * @param {number[]} from 极点（逻辑坐标）
 * @param {Object} circle 圆
 * @returns {number[][]|null} 极线上的两点（垂足 - 方向、垂足）；退化时 null
 */
function previewPolarLine(from, circle) {
    const coord = circle?.getCoordinate?.();
    if (!coord) return null;
    const [cx, cy] = coord[0];
    const radius = Math.hypot(coord[1][0] - cx, coord[1][1] - cy);
    if (radius < 1e-12) return null;
    const [ax, ay] = from;
    const dx = ax - cx;
    const dy = ay - cy;
    const distanceSquared = dx * dx + dy * dy;
    if (distanceSquared < 1e-20) return null;
    const factor = (radius * radius) / distanceSquared;
    const baseX = cx + dx * factor;
    const baseY = cy + dy * factor;
    // 与正式对象同一对点：垂足是 index 1
    return [[baseX + dy, baseY - dx], [baseX, baseY]];
}

/**
 * 是否需要重绘预览 过程函数
 * 鼠标移动时用它判断要不要重绘
 * @returns {boolean}
 */
function hasToolPreview() {
    return !!toolPreviewState();
}

// 上一帧有没有画预览
let toolPreviewShown = false;

/**
 * 鼠标移动时要不要重绘 过程函数
 * 不能只看「这一帧有没有预览」：上一帧有、这一帧没有（圆心预览离开了圆、
 * 两直线角平分线离开了第二条线）时也得重绘一次，否则那份半透明预览会一直留在画布上
 * @returns {boolean}
 */
function needRedrawForPreview() {
    const shown = hasToolPreview();
    const changed = shown !== toolPreviewShown;
    toolPreviewShown = shown;
    return shown || changed;
}

/**
 * 外围圆心 工具函数
 * @param {number[]} a 点 A
 * @param {number[]} b 点 B
 * @param {number[]} c 点 C
 * @returns {number[]|null} 三点共线时返回 null
 */
function previewCircumcenter(a, b, c) {
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (!d) return null;
    const a2 = a[0] * a[0] + a[1] * a[1];
    const b2 = b[0] * b[0] + b[1] * b[1];
    const c2 = c[0] * c[0] + c[1] * c[1];
    return [
        (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d,
        (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d,
    ];
}

/**
 * 绘制点的预览 过程函数
 * 与真实点一致：外径 = POINT_RADIUS_BASE × **当前点档位**、白芯是它的一半，且是屏幕上的固定大小
 * （除以 scale，跟 drawPoint 一样）；透明度也用光标下那个点预览的 0.5 —— 否则在 0.35 的半透明里会显得又小又淡
 * @param {number[]} coord 逻辑坐标
 */
function drawPreviewPoint(coord) {
    const [x, y] = coord;
    const outRadius = (POINT_RADIUS_BASE * previewWidthOf('point')) / transform.scale;
    ct.globalAlpha = 0.5;
    ct.beginPath();
    ct.arc(x, y, outRadius, 0, Math.PI * 2);
    ct.fillStyle = displayColor('rgb(25, 25, 25)');
    ct.fill();
    ct.beginPath();
    ct.arc(x, y, outRadius / 2, 0, Math.PI * 2);
    ct.fillStyle = displayWhite('rgb(255, 255, 255)');
    ct.fill();
}

/**
 * 绘制工具预览 过程函数
 * 半透明地画出「再点一次就会作出的图形」
 */
function drawToolPreview() {
    const state = toolPreviewState();
    if (!state) return;
    if (state.shape === 'metric') {
        drawMetricPreview(state);
        return;
    }
    const [first, second, third] = state.coords;
    ct.save();
    ct.globalAlpha = 0.35;
    ct.strokeStyle = displayColor('rgb(25, 25, 25)');
    ct.fillStyle = displayColor('rgb(25, 25, 25)');
    // 预览粗细同样乘当前档位（原来写死基准值 = 档位 3「中」，比新画的图形粗一档）
    ct.lineWidth = (LINE_WIDTH_BASE * previewWidthOf(state.shape === 'circle' ? 'circle' : 'line'))
        / transform.scale;

    if (state.shape === 'intersections') {
        // 交点工具拖拽中：这一对图形的全部候选交点，画法与光标下的点预览一致
        state.coords.forEach(coord => drawPreviewPoint(coord));
    }else if (state.shape === 'lineSegment') {
        ct.beginPath();
        ct.moveTo(first[0], first[1]);
        ct.lineTo(second[0], second[1]);
        ct.stroke();
    }else if (state.shape === 'line' || state.shape === 'ray') {
        const bounds = ToolsFunction.getLineBounds([first[0], first[1], second[0], second[1], canvasWidth, canvasHeight], transform);
        ct.beginPath();
        if (state.shape === 'line') {
            ct.moveTo(bounds.p1.x, bounds.p1.y);
            ct.lineTo(bounds.p2.x, bounds.p2.y);
        }else{
            ct.moveTo(first[0], first[1]);
            if (first[0] < second[0]) ct.lineTo(bounds.p2.x, bounds.p2.y);
            else ct.lineTo(bounds.p1.x, bounds.p1.y);
        }
        ct.stroke();
    }else if (state.shape === 'circle') {
        const distance = Math.hypot(second[0] - first[0], second[1] - first[1]);
        ct.beginPath();
        ct.arc(first[0], first[1], distance, 0, 2 * Math.PI);
        ct.stroke();
    }else if (state.shape === 'circle3') {
        const center = previewCircumcenter(first, second, third);
        if (center) {
            ct.beginPath();
            ct.arc(center[0], center[1], Math.hypot(first[0] - center[0], first[1] - center[1]), 0, 2 * Math.PI);
            ct.stroke();
        }
    }else if (state.shape === 'semicircle') {
        const center = [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2];
        const radius = Math.hypot(second[0] - first[0], second[1] - first[1]) / 2;
        if (radius) {
            const from = Math.atan2(first[1] - center[1], first[0] - center[0]);
            ct.beginPath();
            ct.arc(center[0], center[1], radius, from, from + Math.PI, false);
            ct.stroke();
        }
    }else if (state.shape === 'arc') {
        const center = first;
        const radius = Math.hypot(second[0] - center[0], second[1] - center[1]);
        if (radius) {
            const from = Math.atan2(second[1] - center[1], second[0] - center[0]);
            const end = Math.atan2(third[1] - center[1], third[0] - center[0]);
            ct.beginPath();
            ct.arc(center[0], center[1], radius, from, from + ToolsFunction.clockwiseDelta(from, end), false);
            ct.stroke();
        }
        if (state.previewPoint) drawPreviewPoint(state.previewPoint);
    }else if (state.shape === 'arc3') {
        const center = previewCircumcenter(first, second, third);
        if (center) {
            const radius = Math.hypot(first[0] - center[0], first[1] - center[1]);
            const from = Math.atan2(first[1] - center[1], first[0] - center[0]);
            const through = Math.atan2(second[1] - center[1], second[0] - center[0]);
            const end = Math.atan2(third[1] - center[1], third[0] - center[0]);
            const delta = ToolsFunction.clockwiseDelta(from, end);
            const anticlockwise = ToolsFunction.clockwiseDelta(from, through) > delta;
            ct.beginPath();
            ct.arc(center[0], center[1], radius, from, anticlockwise ? end : from + delta, anticlockwise);
            ct.stroke();
        }
    }else if (state.shape === 'perpendicularBisector') {
        // 垂直平分线：过两点的中点，方向与两点连线垂直
        const middle = [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2];
        const dx = -(second[1] - first[1]);
        const dy = second[0] - first[0];
        const norm = Math.hypot(dx, dy);
        if (norm) {
            const far = 10000;
            const bounds = ToolsFunction.getLineBounds([middle[0], middle[1], middle[0] + dx / norm * far, middle[1] + dy / norm * far, canvasWidth, canvasHeight], transform);
            ct.beginPath();
            ct.moveTo(bounds.p1.x, bounds.p1.y);
            ct.lineTo(bounds.p2.x, bounds.p2.y);
            ct.stroke();
        }
    }else if (state.shape === 'pole') {
        // 极点：一个计算出来的点（不是光标位置）
        drawPreviewPoint(state.coords[0]);
    }else if (state.shape === 'middlePoint') {
        drawPreviewPoint([(first[0] + second[0]) / 2, (first[1] + second[1]) / 2]);
    }else if (state.shape === 'tangent') {
        // coords: 依次成对的点（切点、远端…），每条切线两个；点在圆上时只有一条
        for (let index = 0; index + 1 < state.coords.length; index += 2) {
            const from = state.coords[index];
            const to = state.coords[index + 1];
            const bounds = ToolsFunction.getLineBounds([from[0], from[1], to[0], to[1], canvasWidth, canvasHeight], transform);
            ct.beginPath();
            ct.moveTo(bounds.p1.x, bounds.p1.y);
            ct.lineTo(bounds.p2.x, bounds.p2.y);
            ct.stroke();
        }
    }else if (state.shape === 'parallelLine' || state.shape === 'perpendicularLine') {
        // coords: [光标补的点, 线的两个定义点]
        const base = state.coords[0];
        const lineP1 = state.coords[1];
        const lineP2 = state.coords[2];
        let dx = lineP2[0] - lineP1[0];
        let dy = lineP2[1] - lineP1[1];
        if (state.shape === 'perpendicularLine') {
            const swap = dx;
            dx = -dy;
            dy = swap;
        }
        const norm = Math.hypot(dx, dy);
        if (norm) {
            const far = 10000;
            const bounds = ToolsFunction.getLineBounds([base[0], base[1], base[0] + dx / norm * far, base[1] + dy / norm * far, canvasWidth, canvasHeight], transform);
            ct.beginPath();
            ct.moveTo(bounds.p1.x, bounds.p1.y);
            ct.lineTo(bounds.p2.x, bounds.p2.y);
            ct.stroke();
        }
    }else if (state.shape === 'compassCircle') {
        // coords: [圆心（光标）, 半径端点 1, 半径端点 2]
        const center = state.coords[0];
        const radius = Math.hypot(state.coords[2][0] - state.coords[1][0], state.coords[2][1] - state.coords[1][1]);
        ct.beginPath();
        ct.arc(center[0], center[1], radius, 0, 2 * Math.PI);
        ct.stroke();
    }else if (state.shape === 'bisector') {
        // coords: [边上的点, 顶点, 光标（另一条边上的点）]
        const vertex = state.coords[1];
        const flagValue = ToolsFunction.angleBisector(
            {x: state.coords[0][0], y: state.coords[0][1]},
            {x: vertex[0], y: vertex[1]},
            {x: state.coords[2][0], y: state.coords[2][1]});
        if (flagValue.flag) {
            const through = flagValue.value;
            const dx = through.x - vertex[0];
            const dy = through.y - vertex[1];
            const norm = Math.hypot(dx, dy);
            if (norm) {
                const far = 10000;
                const bounds = ToolsFunction.getLineBounds([vertex[0], vertex[1], vertex[0] + dx / norm * far, vertex[1] + dy / norm * far, canvasWidth, canvasHeight], transform);
                ct.beginPath();
                ct.moveTo(bounds.p1.x, bounds.p1.y);
                ct.lineTo(bounds.p2.x, bounds.p2.y);
                ct.stroke();
            }
        }
    }else if (state.shape === 'twoLineBisector') {
        // coords: [交点, 第一条角平分线方向上的远点, 第二条角平分线方向上的远点]
        const apex = state.coords[0];
        for (let i = 1; i < state.coords.length; i++) {
            const bounds = ToolsFunction.getLineBounds([apex[0], apex[1], state.coords[i][0], state.coords[i][1], canvasWidth, canvasHeight], transform);
            ct.beginPath();
            ct.moveTo(bounds.p1.x, bounds.p1.y);
            ct.lineTo(bounds.p2.x, bounds.p2.y);
            ct.stroke();
        }
    }else if (state.shape === 'copyAngle') {
        // coords: [A, B, C, D(目标始边上的点), E(目标顶点，光标)]
        // 与 ToolsFunction.updateLineCoordinate 的 copyAngle 分支同一算法：
        // 以 E 为顶点、ED 为始边，按 ∠ABC（BA → BC）旋转得到射线方向
        const [a, b, c, d, e] = state.coords;
        const source = Math.atan2(a[1] - b[1], a[0] - b[0]) - Math.atan2(c[1] - b[1], c[0] - b[0]);
        const angle = Math.atan2(d[1] - e[1], d[0] - e[0]) - source;
        // 射线：从顶点 E 出发朝计算方向画到画布外（先不管长度，画布会裁掉）
        const far = 10000;
        ct.beginPath();
        ct.moveTo(e[0], e[1]);
        ct.lineTo(e[0] + Math.cos(angle) * far, e[1] + Math.sin(angle) * far);
        ct.stroke();
    }
    ct.restore();
}

// 这一下是手指点的还是鼠标点的：两边的吸附口径要分开 ——
// 手指的落点比鼠标粗得多（指腹十几像素），「附近已有别的点就不在交点处造点」这类规则
// 在触屏上才合理（见 geometryToolBag.js 的 revealHiddenIntersection）；鼠标精确，
// 光标压在相交处就是想在那儿作交点，不该被旁边的点挡掉
let touchInputAt = 0;
/**
 * 记下这一下来自触屏 过程函数（touchstart / touchmove / touchend 里调用）
 */
function markTouchInput() {
    touchInputAt = Date.now();
}
/**
 * 这一下是不是手指点的 过程函数
 * 触摸端的浏览器在 tap 之后还会补发一串合成鼠标事件（mousedown / click…），
 * 用一个时间窗把它们也算成触屏 —— 否则刚点完一下，规则就又切回鼠标口径了
 * @returns {boolean}
 */
function pointerIsTouch() {
    return Date.now() - touchInputAt < 700;
}

// 工具光标（橡皮擦 / 切换线类型 / 样式刷 / 隐藏刷的方块或圆环）是否该画：
// 触摸端手指抬起后指针就没有「当前位置」了，光标不该继续停在原地；
// 抬起后紧接着来的合成鼠标事件（Chrome 在 tap 后会补发）要忽略掉
let pointerCursorVisible = true;
let pointerCursorHiddenAt = 0;
/**
 * 允许画工具光标 过程函数（指针真的动了 / 鼠标按下时调用）
 * @param {boolean} [force] 触摸自己的动作要给 true：只有触摸抬手后紧跟着来的
 *        合成鼠标事件才需要被忽略（否掉它们，手机上的光标才会跟着手指抬起一起消失）
 */
function showPointerCursor(force) {
    if (!force && Date.now() - pointerCursorHiddenAt < 500) return;
    pointerCursorVisible = true;
}
/**
 * 收起工具光标 过程函数（手指抬起 / 触摸取消时调用）
 */
function hidePointerCursor() {
    pointerCursorVisible = false;
    pointerCursorHiddenAt = Date.now();
}

/**
 * 绘制光标 过程函数
 */
function drawPointer() {
    // 手指抬起后先不画（见 hidePointerCursor）
    if (!pointerCursorVisible) return;
    // 刷/擦工具里「点一下就把它去掉」的模式（隐藏刷 / 橡皮 / 点擦橡皮）都用橡皮方块光标；
    // 游玩模式的「隐藏刷模式」同理（见 toolPlayPage.js 的 window.playHideBrushMode）
    const eraseCursor = (tool === 'styleBrush' && typeof subTool !== 'undefined'
        && (subTool === 'brushHidden' || subTool === 'eraser' || subTool === 'pointEraser'))
        || (typeof window.playHideBrushMode === 'function' && window.playHideBrushMode());
    if (tool === "eraser" || eraseCursor) {
        const width = 16 / transform.scale;
        const x = (pointerPosition.x - transform.x) / transform.scale - width / 2;
        const y = (pointerPosition.y - transform.y) / transform.scale - width / 2;

        ct.fillStyle = displayWhite('rgb(255, 255, 255)');
        ct.fillRect(x, y, width, width);

        ct.strokeStyle = displayColor('rgb(25, 25, 25)');
        ct.lineWidth = 3 / transform.scale;
        ct.strokeRect(x, y, width, width);
    }else if (tool === 'lineType' || (tool === 'styleBrush' && !eraseCursor)) {
        // 切换线类型 / 样式刷：光标画成一个圆环，提示「点这里就换类型 / 刷样式」。
        // 圆环半径（屏幕像素）：外圈与内圈，两圈之差就是环的粗细（这里 4px）
        const ringOuter = 11;
        const ringInner = 7;
        const x = (pointerPosition.x - transform.x) / transform.scale;
        const y = (pointerPosition.y - transform.y) / transform.scale;

        ct.fillStyle = displayColor('rgb(25, 25, 25)');
        ct.beginPath();
        ct.arc(x, y, ringOuter / transform.scale, 0, Math.PI * 2);
        ct.fill();

        ct.fillStyle = displayWhite('rgb(255, 255, 255)');
        ct.beginPath();
        ct.arc(x, y, ringInner / transform.scale, 0, Math.PI * 2);
        ct.fill();
    }
}

/**
 * 文本描边
 * @param {Object} ctx
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {string} fillColor
 * @param {string} strokeColor
 * @param {number} lineWidth
 */
function drawStrokedText(ctx, text, x, y, fillColor, strokeColor, lineWidth) {
    // 保存初始状态
    ctx.save();
    
    // 设置描边样式
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    
    // 一次描边即可形成白边：原先为模拟粗描边循环 4 次 strokeText，
    // 每个标签要光栅化 5 遍，标签一多既慢又打断点填充的批处理
    ctx.strokeText(text, x, y);
    
    // 绘制填充文本
    ctx.fillStyle = fillColor;
    ctx.fillText(text, x, y);
    
    // 恢复状态
    ctx.restore();
}

/**
 * 绘制几何图形 过程函数
 */
/**
 * 线类对象的显示层序 过程函数
 * 线段显示在射线上层、射线显示在直线上层，与作图先后无关；
 * 只在这些「线」之间换位置，圆与其它对象的位置保持不变
 * @param {Array} elements 对象列表
 * @returns {Array} 调整过层序的列表
 */
function sortLineLayers(elements) {
    const rankOf = element => {
        if (!element || element.getType() !== 'line') return null;
        // 网格永远是背景：格线是线段，按原来的规则会压在用户画的直线 / 射线上。
        // 这里给它一个更小的层序，用户后画的图形（哪怕与格线重合）就都显在网格之上
        if (typeof window.isGridObjectId === 'function' && window.isGridObjectId(element.getId())) return -1;
        const drawType = element.getDrawType();
        if (drawType === 'line') return 0;
        if (drawType === 'ray') return 1;
        if (drawType === 'lineSegment') return 2;
        return null;
    };
    // 线类对象占用的槽位：把排好序的线类对象写回这些槽位，
    // 中间的圆等对象位置不动，于是「线段在上」只影响线之间
    const slots = [];
    elements.forEach((element, index) => { if (rankOf(element) !== null) slots.push(index); });
    const sorted = elements.slice();
    const lineElements = slots.map(index => sorted[index]).sort((a, b) => rankOf(a) - rankOf(b));
    slots.forEach((index, order) => { sorted[index] = lineElements[order]; });
    return sorted;
}

/**
 * 圆类层序：弧（半圆 / 三点弧）画在整圆之上
 * 与 sortLineLayers 同构：只在线类对象占用的槽位内重排，不影响线与圆的相对层序。
 * 这样「在整圆上作弧」时弧会显示在整圆之上，方便后续选中、标记（见 near 的 circleRank）
 * @param {Array} elements 对象列表
 * @returns {Array} 调整过层序的列表
 */
function sortCircleLayers(elements) {
    const rankOf = element => {
        if (!element || element.getType() !== 'circle') return null;
        // 网格是背景：格圆（若有的话）排在用户画的整圆之下
        if (typeof window.isGridObjectId === 'function' && window.isGridObjectId(element.getId())) return -1;
        // 弧（半圆 / 三点弧）画在整圆之上
        const baseType = element.getBase?.()?.type;
        if (['semicircle', 'arc', 'arc3'].includes(baseType)) return 1;
        return 0;
    };
    const slots = [];
    elements.forEach((element, index) => { if (rankOf(element) !== null) slots.push(index); });
    const sorted = elements.slice();
    const circleElements = slots.map(index => sorted[index]).sort((a, b) => rankOf(a) - rankOf(b));
    slots.forEach((index, order) => { sorted[index] = circleElements[order]; });
    return sorted;
}

// 样式刷「样式来源」的动态虚线高亮：相位随时间推移，由下面的动画循环驱动
let sourceHighlightPhase = 0;
let sourceHighlightFrame = null;

/**
 * 画「样式刷来源」的选中效果 过程函数
 * 与普通选中是同一套包围式描边（线的双线 / 圆的双环 / 点的圆环），
 * 只把描边换成流动的虚线 —— 与之后被刷样式的选中（实线）区分开，
 * 又不会像单独画一圈那样和图形本身重合、看不清
 * @param {Object} element 样式来源图形
 */
function drawChoiceDashed(element) {
    const scale = transform.scale || 1;
    const type = element.getType();
    ct.save();
    // 虚线间距与相位折算到世界坐标（画布整体按 scale 缩放）
    ct.setLineDash([14 / scale, 10 / scale]);
    ct.lineCap = 'round';
    ct.lineDashOffset = -sourceHighlightPhase / scale;
    if (type === 'point') drawChoicePoint(element);
    else if (type === 'line') drawChoiceInfiniteLine(element);
    else if (type === 'circle') drawChoiceCircle(element);
    ct.restore();
}

/**
 * 维护来源高亮的动画循环 过程函数
 * 有来源时才跑（每帧推进相位并重绘），来源取消 / 换工具时停掉
 * @param {boolean} active 当前是否存在样式来源
 */
function ensureSourceHighlightAnimation(active) {
    if (active) {
        if (sourceHighlightFrame !== null) return;
        const step = () => {
            sourceHighlightPhase = (sourceHighlightPhase + 0.35) % 1000;
            sourceHighlightFrame = requestAnimationFrame(step);
            if (typeof drawContent === 'function') drawContent();
        };
        sourceHighlightFrame = requestAnimationFrame(step);
    } else if (sourceHighlightFrame !== null) {
        cancelAnimationFrame(sourceHighlightFrame);
        sourceHighlightFrame = null;
    }
}

/* ------------------------------------------------------------------
 * 高级工具标注层
 * 给平行线 / 垂线 / 中垂线 / 角平分线 / 圆规 / 中点 / 极点极线 / 定值角 / 复制角
 * 画一层浅灰、最细的辅助记号（平行箭头、直角符号、角弧、| 记号、虚线）。
 * 画在 drawShapes 之前 = 图形之下，连线 / 圆会自然把它盖住，
 * 所以不必判断「有没有连线」；只是绘制，不参与命中测试，永远不可交互。
 * 记号的半长 / 间距沿用线段多层记号（drawSegmentMark）的参数。
 * ------------------------------------------------------------------ */
/** 画布上可见的测量对象 过程函数 */
function visibleMeasurements() {
    if (typeof geometryManager === 'undefined' || typeof geometryManager.getAllByOrder !== 'function') return [];
    return geometryManager.getAllByOrder().filter(item =>
        item && item.getType?.() === 'measurement' && item.getValid?.() && item.getVisible?.());
}

/** 某个测量对象是否在任一工具的选中栏里 过程函数 */
function isMeasurementSelected(id) {
    if (typeof geometryManager === 'undefined' || !geometryManager.choice) return false;
    return Object.values(geometryManager.choice).some(entries => {
        if (!entries) return false;
        return Object.values(entries).some(entry => entry && entry.quote === id);
    });
}

/**
 * 线对象（直线 / 射线 / 线段）是否覆盖某个点 过程函数
 * 直线只看共线；射线 / 线段还要求点落在它们的覆盖范围内。
 * checkVisibility=false 时只看几何范围：被隐藏的定义线依然定义角度。
 */
function metricLineCoversPoint(item, x, y, tolerance, checkVisibility = true) {
    if (!item || item.getType?.() !== 'line') return false;
    if (item.getValid?.() === false) return false;
    if (checkVisibility && item.getVisible?.() === false) return false;
    const coord = item.getCoordinate?.();
    if (!Array.isArray(coord) || coord.length < 2) return false;
    const px = coord[0][0], py = coord[0][1];
    const dx = coord[1][0] - px, dy = coord[1][1] - py;
    const length = Math.hypot(dx, dy);
    if (!(length > 1e-12)) return false;
    const limit = tolerance || 1e-6 * Math.max(1, Math.abs(px), Math.abs(py),
        Math.abs(coord[1][0]), Math.abs(coord[1][1]), Math.abs(x), Math.abs(y));
    // 点不在所在直线上：只是相交，不算覆盖
    const cross = Math.abs(dx * (y - py) - dy * (x - px)) / length;
    if (cross > limit) return false;
    const drawType = item.getDrawType?.() || 'line';
    if (drawType === 'line') return true;
    const dot = (x - px) * dx + (y - py) * dy;
    if (dot < -limit * length) return false;
    if (drawType === 'ray') return true;
    return dot <= length * length + limit * length;
}

/** 一段测量虚线是不是已经被已有的直线 / 射线 / 线段覆盖 过程函数 */
function metricDashCovered(x1, y1, x2, y2) {
    if (typeof geometryManager === 'undefined' || typeof geometryManager.getAllByOrder !== 'function') return false;
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const tolerance = 1e-6 * Math.max(1, Math.abs(x1), Math.abs(y1),
        Math.abs(x2), Math.abs(y2), Math.abs(mx), Math.abs(my));
    return geometryManager.getAllByOrder().some(item => metricLineCoversPoint(item, mx, my, tolerance));
}

/**
 * 两线角度的交点是否落在两条线的有效范围内 过程函数
 * 三点角度不适用：返回 true，沿用原来的覆盖判断
 */
function metricAngleIntersectionValid(item, shape) {
    if (!shape || shape.kind !== 'angle') return true;
    const figures = item.getFigures?.() || [];
    if (figures.length !== 2 || figures.some(figure => figure?.getType?.() !== 'line')) return true;
    return figures.every(line => {
        const coord = line.getCoordinate?.();
        if (!Array.isArray(coord) || coord.length < 2) return false;
        const tolerance = 1e-6 * Math.max(1, Math.abs(shape.center.x), Math.abs(shape.center.y),
            Math.abs(coord[0][0]), Math.abs(coord[0][1]), Math.abs(coord[1][0]), Math.abs(coord[1][1]));
        return metricLineCoversPoint(line, shape.center.x, shape.center.y, tolerance, false);
    });
}

/**
 * 交点落在线段 / 射线有效范围外时，返回这段虚线的起止点 过程函数
 * 角度方向朝向有效范围本体：交点 → 边界端点；朝向外面的空侧：边界端点 → 交点沿角度方向再伸出一段距离。
 * 直线没有范围外部分，三点角度也不走这里。
 */
function metricLineOutOfRangeDash(line, point, angleDir, extensionLength) {
    if (!line || line.getType?.() !== 'line' || !point) return null;
    const coord = line.getCoordinate?.();
    if (!Array.isArray(coord) || coord.length < 2) return null;
    const ax = coord[0][0], ay = coord[0][1];
    const dx = coord[1][0] - ax, dy = coord[1][1] - ay;
    const lengthSquared = dx * dx + dy * dy;
    if (!(lengthSquared > 1e-24)) return null;
    const drawType = line.getDrawType?.() || 'line';
    if (drawType === 'line') return null;
    // t 是把交点投到这条线参数化上的位置：线段有效区间 [0,1]，射线有效区间 [0,+∞)
    const t = ((point.x - ax) * dx + (point.y - ay) * dy) / lengthSquared;
    const epsilon = 1e-9;
    let boundary = null;
    if (drawType === 'ray') {
        if (t >= -epsilon) return null;
        boundary = [ax, ay];
    } else {
        if (t >= -epsilon && t <= 1 + epsilon) return null;
        boundary = t < 0 ? [ax, ay] : [coord[1][0], coord[1][1]];
    }
    // 角度方向对着有效范围本体：交点画到边界；否则那一侧是空的，从边界一路画到交点外 50px
    const towardBody = angleDir
        && angleDir.x * (boundary[0] - point.x) + angleDir.y * (boundary[1] - point.y) > 0;
    const inToBoundary = {start: [point.x, point.y], end: boundary};
    if (towardBody || !angleDir) return inToBoundary;
    const unit = notationUnit({x: 0, y: 0}, angleDir);
    if (!unit) return inToBoundary;
    return {start: boundary, end: [point.x + unit.x * extensionLength, point.y + unit.y * extensionLength]};
}

/** 画一段测量虚线：已有线覆盖且交点范围有效时跳过 过程函数 */
function strokeMetricDash(x1, y1, x2, y2, allowSkip = true) {
    if (allowSkip && metricDashCovered(x1, y1, x2, y2)) return;
    ct.beginPath();
    ct.moveTo(x1, y1);
    ct.lineTo(x2, y2);
    ct.stroke();
}

/**
 * 画一个测量对象的图形部分（虚线 / 角弧 / 填充）过程函数
 * 真实测量与工具光标预览共用同一套画法，只通过 strokeAlpha / widthScale / fillAlpha 区分观感
 * @param {Object} item 测量对象（或临时预览 Measurement）
 * @param {number} strokeAlpha 线 / 弧的不透明度
 * @param {number} [widthScale] 线宽倍数（选中时加粗）
 * @param {number} [fillAlpha] 面积填充不透明度（预览时更淡）
 */
function drawMeasurementShape(item, strokeAlpha, widthScale = 1, fillAlpha = null) {
    const shape = item.getMetricGeometry?.();
    if (!shape) return;
    const color = displayColor(item.getColor());
    ct.strokeStyle = color;
    ct.fillStyle = color;
    ct.lineWidth = (LINE_WIDTH_BASE * (item.getWidth() || 1)) / transform.scale * widthScale;
    // 角弧 / 直角符号用实线，长度与面积的连接线才用虚线
    ct.setLineDash(shape.kind === 'angle' ? [] : [4 / transform.scale, 4 / transform.scale]);
    // 细线半透明：与高级工具标注的观感一致，压在图形之下不抢视线；选中时提高不透明度
    ct.globalAlpha = strokeAlpha;
    if (shape.kind === 'length') {
        strokeMetricDash(shape.points[0][0], shape.points[0][1], shape.points[1][0], shape.points[1][1]);
    } else if (shape.kind === 'angle') {
        const level = Math.max(1, Math.min(5, item.getAngleRadiusLevel?.() || 2));
        const size = metricAngleRadius(level, shape.value) / transform.scale;
        // 90° 直接画直角符号（沿用角弧半径作为符号大小），其余角度仍画弧
        if (Math.abs(shape.value - 90) < 1e-6) {
            const from = notationUnit({x: 0, y: 0}, shape.from);
            const to = notationUnit({x: 0, y: 0}, shape.to);
            if (from && to) notationRightAngle(shape.center.x, shape.center.y, from, to, size);
        } else {
            notationAngleArc(shape.center.x, shape.center.y, shape.from, shape.to, size);
        }
        // 虚线口径：三点角度连到两边上的点；两线角度只画交点在有效范围外的那段延长线
        // 只有交点本身落在两条线的有效范围内时，才允许因为覆盖而省略虚线
        const intersectionValid = metricAngleIntersectionValid(item, shape);
        const figures = item.getFigures?.() || [];
        const twoLines = figures.length === 2
            && figures.every(figure => figure?.getType?.() === 'line');
        ct.setLineDash([4 / transform.scale, 4 / transform.scale]);
        if (twoLines) {
            figures.forEach((line, index) => {
                const direction = index === 0 ? shape.from : shape.to;
                const dash = metricLineOutOfRangeDash(line, shape.center, direction, 50 / transform.scale);
                if (dash) {
                    strokeMetricDash(dash.start[0], dash.start[1], dash.end[0], dash.end[1], intersectionValid);
                }
            });
        } else {
            strokeMetricDash(shape.center.x + shape.from.x, shape.center.y + shape.from.y,
                shape.center.x, shape.center.y, intersectionValid);
            strokeMetricDash(shape.center.x, shape.center.y,
                shape.center.x + shape.to.x, shape.center.y + shape.to.y, intersectionValid);
        }
    } else if (shape.kind === 'area') {
        const points = shape.points;
        // 填充仍是完整多边形；描边逐段判断，已被线覆盖的边不重复画
        ct.beginPath();
        ct.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) ct.lineTo(points[i][0], points[i][1]);
        ct.closePath();
        ct.globalAlpha = fillAlpha === null ? (item.getFillOpacity?.() ?? 0.1) : fillAlpha;
        ct.fill();
        ct.globalAlpha = strokeAlpha;
        for (let i = 0; i < points.length; i++) {
            const p = points[i], q = points[(i + 1) % points.length];
            strokeMetricDash(p[0], p[1], q[0], q[1]);
        }
    }
}

/** 测量对象的图形部分（虚线 / 角弧 / 填充），画在最底层 过程函数 */
function drawMeasurementLayer() {
    const items = visibleMeasurements();
    if (!items.length) return;
    ct.save();
    ct.lineCap = 'round';
    ct.lineJoin = 'round';
    items.forEach(item => {
        const selected = isMeasurementSelected(item.getId());
        // 细线半透明：与高级工具标注的观感一致，压在图形之下不抢视线；选中时提高不透明度
        drawMeasurementShape(item, selected ? 1 : 0.65, selected ? 2 : 1);
    });
    ct.setLineDash([]);
    ct.globalAlpha = 1;
    ct.restore();
}

/**
 * 测量工具的光标预览 过程函数：半透明图形 + 半透明数值，跟随光标
 * @param {{shape: 'metric', metric: Measurement, cursor: number[]|null}} state
 */
function drawMetricPreview(state) {
    const metric = state.metric;
    if (!metric) return;
    ct.save();
    ct.lineCap = 'round';
    ct.lineJoin = 'round';
    // 预览比真实测量更淡，明确是「还没落定」的草稿
    drawMeasurementShape(metric, 0.35, 1, (metric.getFillOpacity?.() ?? 0.1) * 0.5);
    ct.setLineDash([]);
    if (state.cursor) drawPreviewPoint(state.cursor);
    ct.restore();
    // 数值也画成半透明，和图形预览一个观感
    const layout = measurementLabelLayout(metric);
    if (!layout) return;
    ct.save();
    ct.setTransform(canvasRatio, 0, 0, canvasRatio, 0, 0);
    ct.globalAlpha = 0.5;
    ct.font = layout.font;
    ct.textAlign = layout.align;
    ct.textBaseline = 'middle';
    ct.fillStyle = displayColor(metric.getColor());
    ct.fillText(layout.text, layout.px, layout.py);
    ct.restore();
}

/**
 * 测量数字的文字布局（CSS 像素）：绘制与命中共用同一份数据，避免“看得见点不中”
 * @param {Object} item 测量对象
 * @param {boolean} [selected] 选中时用粗体，命中框随之变宽
 * @returns {{text: string, font: string, px: number, py: number, fontSize: number,
 *   width: number, align: string, left: number, top: number, right: number, bottom: number}|null}
 */
function measurementLabelLayout(item, selected = false) {
    if (!item || !item.getShowName?.()) return null;
    const shape = item.getMetricGeometry?.();
    if (!shape || !shape.label) return null;
    const decimals = item.getDecimals?.() ?? 2;
    const fontSize = item.getFontSize?.() || 15;
    const text = Number(shape.value).toFixed(decimals) + (shape.kind === 'angle' ? '°' : '');
    let anchorX = shape.label.x;
    let anchorY = shape.label.y;
    // 长度写在线的正方向左侧；角度写在角弧外侧，并随弧半径移动
    if (shape.labelDir) {
        const level = Math.max(1, Math.min(5, item.getAngleRadiusLevel?.() || 2));
        const offset = shape.kind === 'angle'
            ? (metricAngleRadius(level, shape.value) + 10) / transform.scale
            : 12 / transform.scale;
        anchorX += shape.labelDir.x * offset;
        anchorY += shape.labelDir.y * offset;
    }
    const px = transform.x + anchorX * transform.scale;
    const py = transform.y + anchorY * transform.scale;
    const font = `${selected ? 'bold ' : ''}${fontSize}px serif`;
    // measureText 只取决于 font，量完就恢复上下文，命中测试不会改动绘制状态
    ct.save();
    ct.font = font;
    const width = ct.measureText(text).width;
    ct.restore();
    // 角度数值左对齐：小数位变多时向右扩展，不会盖到顶点上
    const align = shape.kind === 'angle' ? 'left' : 'center';
    const left = align === 'left' ? px : px - width / 2;
    return {
        text, font, px, py, fontSize, width, align,
        left, top: py - fontSize / 2, right: left + width, bottom: py + fontSize / 2,
    };
}

/** 测量对象的数字部分，画在最顶层 过程函数 */
function drawMeasurementLabels() {
    const items = visibleMeasurements();
    if (!items.length) return;
    ct.save();
    ct.setTransform(canvasRatio, 0, 0, canvasRatio, 0, 0);
    ct.textBaseline = 'middle';
    items.forEach(item => {
        const selected = isMeasurementSelected(item.getId());
        const layout = measurementLabelLayout(item, selected);
        if (!layout) return;
        const color = displayColor(item.getColor());
        ct.font = layout.font;
        ct.textAlign = layout.align;
        if (selected) {
            // 选中描边用同色加粗，不形成反色白圈（面积填充上会像透明破洞）
            ct.strokeStyle = color;
            ct.lineWidth = 3;
            ct.lineJoin = 'round';
            ct.strokeText(layout.text, layout.px, layout.py);
        }
        ct.fillStyle = color;
        ct.fillText(layout.text, layout.px, layout.py);
    });
    ct.restore();
}

const NOTATION_COLOR = 'rgb(210, 210, 210)';
// 最细档：与样式面板「最细」一致（LINE_WIDTH_BASE × 0.5 = 1.5 屏幕像素）
const NOTATION_WIDTH = 0.5;

/** 标注层的屏幕像素 → 逻辑长度 过程函数 */
function notationPx(px) {
    return px / (transform.scale || 1);
}

/** 线段记号同款参数（半长 / 间距） 过程函数：本轮新记号统一用它 */
function notationMarkParams() {
    const thickness = Math.max(LINE_WIDTH_BASE * NOTATION_WIDTH, 1);
    const half = Math.max(5, thickness * 2) / (transform.scale || 1);
    return {half, gap: half * 1.2};
}

/** 单位向量 过程函数 */
function notationUnit(from, to) {
    const dx = (to[0] ?? to.x) - (from[0] ?? from.x);
    const dy = (to[1] ?? to.y) - (from[1] ?? from.y);
    const length = Math.hypot(dx, dy);
    if (!(length > 1e-12)) return null;
    return {x: dx / length, y: dy / length};
}

/** 点到直线（两点）的垂足 过程函数 */
function notationFoot(point, lineCoord) {
    const [x1, y1] = lineCoord[0];
    const [x2, y2] = lineCoord[1];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const square = dx * dx + dy * dy;
    if (!(square > 1e-20)) return null;
    const t = (((point[0] ?? point.x) - x1) * dx + ((point[1] ?? point.y) - y1) * dy) / square;
    return {x: x1 + dx * t, y: y1 + dy * t};
}

/** 画一条直线段 过程函数 */
function notationLine(x1, y1, x2, y2) {
    ct.beginPath();
    ct.moveTo(x1, y1);
    ct.lineTo(x2, y2);
    ct.stroke();
}

/** 画一条浅灰虚线 过程函数 */
function notationDashed(x1, y1, x2, y2) {
    ct.setLineDash([notationPx(4), notationPx(4)]);
    notationLine(x1, y1, x2, y2);
    ct.setLineDash([]);
}

/** 沿 (ux, uy) 方向在 (cx, cy) 画 count 个 | 记号 过程函数 */
function notationTicks(cx, cy, ux, uy, count) {
    if (!(count > 0)) return;
    const {half, gap} = notationMarkParams();
    const nx = -uy;
    const ny = ux;
    for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * gap;
        const x = cx + ux * offset;
        const y = cy + uy * offset;
        notationLine(x - nx * half, y - ny * half, x + nx * half, y + ny * half);
    }
}

/** 沿 (ux, uy) 方向在 (cx, cy) 画 count 个同向箭头 过程函数 */
function notationArrows(cx, cy, ux, uy, count) {
    if (!(count > 0)) return;
    const {half, gap} = notationMarkParams();
    const nx = -uy;
    const ny = ux;
    for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * gap;
        const x = cx + ux * offset;
        const y = cy + uy * offset;
        ct.beginPath();
        ct.moveTo(x - ux * half + nx * half, y - uy * half + ny * half);
        ct.lineTo(x + ux * half, y + uy * half);
        ct.lineTo(x - ux * half - nx * half, y - uy * half - ny * half);
        ct.stroke();
    }
}

/** 直角符号：沿两个正方向各走 size，连成 L 形 过程函数 */
function notationRightAngle(x, y, dir1, dir2, size) {
    if (!dir1 || !dir2) return;
    const ax = x + dir1.x * size;
    const ay = y + dir1.y * size;
    const bx = x + dir2.x * size;
    const by = y + dir2.y * size;
    ct.beginPath();
    ct.moveTo(ax, ay);
    ct.lineTo(ax + dir2.x * size, ay + dir2.y * size);
    ct.lineTo(bx, by);
    ct.stroke();
}

/** 两方向之间的小角弧（取 |角| ≤ π 的那一侧） 过程函数 */
function notationAngleArc(cx, cy, from, to, radius) {
    if (!from || !to) return;
    const a1 = Math.atan2(from.y, from.x);
    const a2 = Math.atan2(to.y, to.x);
    let delta = a2 - a1;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    ct.beginPath();
    ct.arc(cx, cy, radius, a1, a1 + delta, delta < 0);
    ct.stroke();
}

/** 取对象定义元素（线 / 圆用 figure，点类用 bases，这里统一兜底） 过程函数 */
function notationFigure(base) {
    if (Array.isArray(base.figure) && base.figure.length) return base.figure;
    if (Array.isArray(base.bases) && base.bases.length) return base.bases;
    return [];
}

/**
 * 记号分组的键：平行线按无向方向，圆规按半径，复制角按角大小。
 * 同一组共用同一个 1~3 循环编号，避免「同向平行线 / 等长半径 / 等大角」因为
 * 作图先后不同而拿到不同数量的箭头 / 竖线 / 角弧。
 */
const NOTATION_KEY_SCALE = 1e6;
const NOTATION_ANGLE_SCALE = 1e5;

/** 无向单位方向键：方向相反也算同一组 过程函数 */
function notationDirectionKey(dir) {
    if (!dir || !Number.isFinite(dir.x) || !Number.isFinite(dir.y)) return null;
    let x = dir.x;
    let y = dir.y;
    if (x < -1e-12 || (Math.abs(x) <= 1e-12 && y < 0)) { x = -x; y = -y; }
    return `d:${Math.round(x * NOTATION_KEY_SCALE)},${Math.round(y * NOTATION_KEY_SCALE)}`;
}

/** 数值分组键 过程函数 */
function notationNumberKey(prefix, value, scale = NOTATION_KEY_SCALE) {
    return Number.isFinite(value) ? `${prefix}:${Math.round(value * scale)}` : null;
}

/** 从线段两端算无向方向键 过程函数 */
function notationLineDirectionKey(coord) {
    if (!Array.isArray(coord) || coord.length < 2) return null;
    return notationDirectionKey(notationUnit(coord[0], coord[1]));
}

/** 圆规半径键：图元 [A,B,C] 中 AB 是半径 过程函数 */
function notationCompassKey(base) {
    const [point1, point2] = notationFigure(base);
    const a = point1?.getCoordinate?.();
    const b = point2?.getCoordinate?.();
    if (!a || !b) return null;
    return notationNumberKey('r', Math.hypot(b[0] - a[0], b[1] - a[1]));
}

/** 复制角角度键：源角 b 的两边 b→a / b→c，取 0~π 的较小角 过程函数 */
function notationCopyAngleKey(base) {
    const [a, vertex, c] = notationFigure(base);
    const va = vertex?.getCoordinate?.();
    const ca = a?.getCoordinate?.();
    const cc = c?.getCoordinate?.();
    if (!va || !ca || !cc) return null;
    const from = notationUnit(va, ca);
    const to = notationUnit(va, cc);
    if (!from || !to) return null;
    const dot = Math.max(-1, Math.min(1, from.x * to.x + from.y * to.y));
    return notationNumberKey('a', Math.acos(dot), NOTATION_ANGLE_SCALE);
}

/** 按分组取 1~3 循环的记号数 过程函数：同一组共用一个编号 过程函数 */
function notationGroupCount(counts, key) {
    const groupKey = key || 'unknown';
    // 编号按「不同组」的出现顺序轮换，不按组内成员递增：
    // 同向平行线 / 等长圆规 / 等大复制角属于同一组，必须拿到同一个记号数。
    if (!counts.has(groupKey)) counts.set(groupKey, (counts.size % 3) + 1);
    return counts.get(groupKey);
}

/** 平行线：两条线 0.5 处各标同向箭头，1-3 个循环 过程函数 */
function notationParallel(element, base, count) {
    const [, line] = notationFigure(base);
    if (!line || typeof line.getCoordinate !== 'function') return;
    const self = element.getCoordinate?.();
    const source = line.getCoordinate?.();
    if (!self || !source) return;
    const selfDir = notationUnit(self[0], self[1]);
    const sourceDir = notationUnit(source[0], source[1]);
    if (!selfDir || !sourceDir) return;
    // 被平行线的箭头与平行线取同向，视觉上成对
    if (sourceDir.x * selfDir.x + sourceDir.y * selfDir.y < 0) {
        sourceDir.x = -sourceDir.x;
        sourceDir.y = -sourceDir.y;
    }
    notationArrows((self[0][0] + self[1][0]) / 2, (self[0][1] + self[1][1]) / 2,
        selfDir.x, selfDir.y, count);
    notationArrows((source[0][0] + source[1][0]) / 2, (source[0][1] + source[1][1]) / 2,
        sourceDir.x, sourceDir.y, count);
}

/**
 * 线段适配：取父线在垂足处用于画直角符号的方向。
 * 线段的两端正方向总有一端指向线段外（如在线段末端 B 处作垂线，
 * 线的正方向 A→B 指着 B 的外侧），此时把方向翻到线段内侧，
 * 免得直角记号落在没有线段的一侧；直线 / 射线仍按原正方向
 */
function notationParentDirectionAt(line, foot) {
    const coord = line?.getCoordinate?.();
    if (!coord) return null;
    let dir = notationUnit(coord[0], coord[1]);
    if (!dir) return null;
    if (line.getDrawType?.() === 'lineSegment') {
        const dx = coord[1][0] - coord[0][0];
        const dy = coord[1][1] - coord[0][1];
        const square = dx * dx + dy * dy;
        if (square > 1e-20) {
            const t = ((foot.x - coord[0][0]) * dx + (foot.y - coord[0][1]) * dy) / square;
            if (t > 0.5) dir = {x: -dir.x, y: -dir.y};
        }
    }
    return dir;
}

/** 垂线：垂足处、两线正方向象限标直角符号 过程函数 */
function notationPerpendicular(element, base) {
    const [point, line] = notationFigure(base);
    if (!point || !line || typeof line.getCoordinate !== 'function') return;
    const target = point.getCoordinate?.();
    const source = line.getCoordinate?.();
    const self = element.getCoordinate?.();
    if (!target || !source || !self) return;
    const foot = notationFoot(target, source);
    if (!foot) return;
    notationRightAngle(foot.x, foot.y, notationUnit(self[0], self[1]),
        notationParentDirectionAt(line, foot), notationPx(15));
}

/** 中垂线：垂足直角符 + 两点 0.25/0.75 处 | 记号 + 两点间虚线 过程函数 */
function notationPerpendicularBisector(element, base) {
    const [point1, point2] = notationFigure(base);
    if (!point1 || !point2) return;
    const c1 = point1.getCoordinate?.();
    const c2 = point2.getCoordinate?.();
    const self = element.getCoordinate?.();
    if (!c1 || !c2 || !self) return;
    const along = notationUnit(c1, c2);
    notationRightAngle((c1[0] + c2[0]) / 2, (c1[1] + c2[1]) / 2, along,
        notationUnit(self[0], self[1]), notationPx(15));
    if (along) {
        for (const t of [0.25, 0.75]) {
            notationTicks(c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t,
                along.x, along.y, 1);
        }
    }
    notationDashed(c1[0], c1[1], c2[0], c2[1]);
}

/** 角平分线：顶点两侧各标一个角弧（大小错开）+ 两边虚线 过程函数 */
function notationAngleBisector(element, base) {
    const [point1, vertex, point3] = notationFigure(base);
    if (!point1 || !vertex || !point3) return;
    const v = vertex.getCoordinate?.();
    const a = point1.getCoordinate?.();
    const c = point3.getCoordinate?.();
    const self = element.getCoordinate?.();
    if (!v || !a || !c || !self) return;
    const ub = notationUnit(self[0], self[1]);
    notationAngleArc(v[0], v[1], notationUnit(v, a), ub, notationPx(17));
    notationAngleArc(v[0], v[1], ub, notationUnit(v, c), notationPx(20));
    notationDashed(v[0], v[1], a[0], a[1]);
    notationDashed(v[0], v[1], c[0], c[1]);
}

/** 圆规：AB 与「C 出发、与 AB 反向等长」的 CD 各标 | 记号 + 虚线 过程函数 */
function notationCompass(base, count) {
    const [point1, point2, center] = notationFigure(base);
    if (!point1 || !point2 || !center) return;
    const a = point1.getCoordinate?.();
    const b = point2.getCoordinate?.();
    const c = center.getCoordinate?.();
    if (!a || !b || !c) return;
    const ab = notationUnit(a, b);
    if (ab) {
        notationTicks((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ab.x, ab.y, count);
        notationDashed(a[0], a[1], b[0], b[1]);
    }
    // D = C - (B - A)：方向与 AB 相反、长度相等（只在计算中，不落成图形）
    const d = [c[0] - (b[0] - a[0]), c[1] - (b[1] - a[1])];
    const cd = notationUnit(c, d);
    if (cd) {
        notationTicks((c[0] + d[0]) / 2, (c[1] + d[1]) / 2, cd.x, cd.y, count);
        notationDashed(c[0], c[1], d[0], d[1]);
    }
}

/** 中点：两点 0.25/0.75 处 | 记号 + 两点间虚线（无直角符号） 过程函数 */
function notationMiddlePoint(base) {
    const [point1, point2] = notationFigure(base);
    if (!point1 || !point2) return;
    const c1 = point1.getCoordinate?.();
    const c2 = point2.getCoordinate?.();
    if (!c1 || !c2) return;
    const along = notationUnit(c1, c2);
    if (along) {
        for (const t of [0.25, 0.75]) {
            notationTicks(c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t,
                along.x, along.y, 1);
        }
    }
    notationDashed(c1[0], c1[1], c2[0], c2[1]);
}

/** 极点 / 极线：点与其在线上垂足之间画浅灰虚线 过程函数 */
function notationPolar(element, base) {
    let pointCoord = null;
    let lineCoord = null;
    if (base.type === 'polarLine') {
        const [point] = notationFigure(base);
        pointCoord = point?.getCoordinate?.();
        lineCoord = element.getCoordinate?.();       // 本对象就是极线
    } else {
        const [line] = notationFigure(base);
        pointCoord = element.getCoordinate?.();      // 本对象就是极点
        lineCoord = line?.getCoordinate?.();
    }
    if (!pointCoord || !lineCoord) return;
    const foot = notationFoot(pointCoord, lineCoord);
    if (!foot) return;
    notationDashed(pointCoord[0], pointCoord[1], foot.x, foot.y);
}

/** 定值角：顶点角弧 + 外侧写角度 过程函数 */
function notationFixAngle(element, base) {
    const [vertex, start] = notationFigure(base);
    if (!vertex || !start) return;
    const v = vertex.getCoordinate?.();
    const s = start.getCoordinate?.();
    if (!v || !s) return;
    const angle = Number(base.value) || 0;
    const a1 = Math.atan2(s[1] - v[1], s[0] - v[0]);
    // y 轴向下：视觉上的逆时针 = atan2 角减少
    const a2 = a1 - angle * Math.PI / 180;
    ct.beginPath();
    ct.arc(v[0], v[1], notationPx(18), a1, a2, true);
    ct.stroke();
    notationDashed(v[0], v[1], s[0], s[1]);
    // 角度文字写在外侧（角平分线方向再远一点）
    const mid = (a1 + a2) / 2;
    const textRadius = notationPx(32);
    ct.save();
    ct.font = `${notationPx(13)}px sans-serif`;
    ct.textAlign = 'center';
    ct.textBaseline = 'middle';
    ct.fillText(`${angle}°`, v[0] + Math.cos(mid) * textRadius, v[1] + Math.sin(mid) * textRadius);
    ct.restore();
}

/** 复制角：两个角顶点各标角弧（1-3 层循环）+ 缺连线处虚线 过程函数 */
function notationCopyAngle(element, base, count) {
    const [a, b, c, d, e] = notationFigure(base);
    if (!a || !b || !c || !d || !e) return;
    const ca = a.getCoordinate?.();
    const cb = b.getCoordinate?.();
    const cc = c.getCoordinate?.();
    const cd = d.getCoordinate?.();
    const ce = e.getCoordinate?.();
    const self = element.getCoordinate?.();
    if (!ca || !cb || !cc || !cd || !ce || !self) return;
    // 源角：顶点 b，两边 b→a、b→c
    const srcA = notationUnit(cb, ca);
    const srcC = notationUnit(cb, cc);
    // 目标角：顶点 e，始边 e→d，另一边 = 本射线方向
    const dstD = notationUnit(ce, cd);
    const dstR = notationUnit(self[0], self[1]);
    for (let i = 0; i < count; i++) {
        const radius = notationPx(18) + i * notationPx(4);
        notationAngleArc(cb[0], cb[1], srcA, srcC, radius);
        notationAngleArc(ce[0], ce[1], dstD, dstR, radius);
    }
    // 角上的点与顶点之间没有连线时补虚线（置底，连线会盖住）
    notationDashed(cb[0], cb[1], ca[0], ca[1]);
    notationDashed(cb[0], cb[1], cc[0], cc[1]);
    notationDashed(ce[0], ce[1], cd[0], cd[1]);
}

/** 高级工具标注层主入口 过程函数 */
function drawToolNotationLayer() {
    if (typeof geometryManager === 'undefined' || typeof geometryManager.getAllByOrder !== 'function') return;
    // 游玩模式的题面对象（给定 / 带标签给定 / 可移动点 / 所求显示 / 探索显示）
    // 都不是玩家作出的高级图形，不画标注
    const onPlayPage = typeof isResultObjectOfPage === 'function';
    const isDisplayLayer = id => onPlayPage && (isResultObjectOfPage(id)
        || (typeof geometryElementLists !== 'undefined' && (
            geometryElementLists.initial?.has(id)
            || geometryElementLists.named?.has(id)
            || geometryElementLists.movepoints?.has(id)
            || geometryElementLists.explore?.has(id)
        )));
    const items = geometryManager.getAllByOrder().filter(item =>
        item && item.getValid?.() && item.getVisible?.() && !item.getInternal?.()
        && !isDisplayLayer(item.getId()));
    if (!items.length) return;
    ct.save();
    ct.strokeStyle = NOTATION_COLOR;
    ct.fillStyle = NOTATION_COLOR;
    ct.lineWidth = (LINE_WIDTH_BASE * NOTATION_WIDTH) / (transform.scale || 1);
    ct.lineCap = 'round';
    ct.lineJoin = 'round';
    ct.setLineDash([]);
    // 同类记号按几何量分组后各自 1-3 循环：
    // 平行线按无向方向、圆规按半径、复制角按角大小。这样同向 / 等长 / 等角的
    // 一组图形拿到同一个记号数，不会因作图顺序不同而一边 2 个箭头、一边 3 个。
    const parallelCounts = new Map();
    const compassCounts = new Map();
    const copyAngleCounts = new Map();
    for (const item of items) {
        const base = item.getBase?.();
        if (!base) continue;
        // 父对象只要有一个被隐藏（预绘制隐藏或手动隐藏），整个记号都不画：
        // 记号标的是「这些定义点/线之间的关系」，少一个父对象关系就不完整
        const parents = notationFigure(base);
        if (!parents.length || parents.some(parent => !parent || !parent.getVisible?.())) continue;
        const type = item.getType?.();
        if (type === 'line' && base.type === 'parallel') {
            const selfCoord = item.getCoordinate?.();
            const key = notationLineDirectionKey(selfCoord)
                || notationLineDirectionKey(notationFigure(base)[1]?.getCoordinate?.());
            notationParallel(item, base, notationGroupCount(parallelCounts, key));
        } else if (type === 'line' && base.type === 'perpendicular') {
            notationPerpendicular(item, base);
        } else if (type === 'line' && base.type === 'perpendicularBisector') {
            notationPerpendicularBisector(item, base);
        } else if (type === 'line' && base.type === 'threePointAngleBisector') {
            notationAngleBisector(item, base);
        } else if (type === 'circle' && base.type === 'compass') {
            notationCompass(base, notationGroupCount(compassCounts, notationCompassKey(base)));
        } else if (type === 'point' && base.type === 'middlePoint') {
            notationMiddlePoint(base);
        } else if (type === 'line' && base.type === 'polarLine') {
            notationPolar(item, base);
        } else if (type === 'point' && base.type === 'polarPoint') {
            notationPolar(item, base);
        } else if (type === 'line' && base.type === 'fixAngle') {
            notationFixAngle(item, base);
        } else if (type === 'line' && base.type === 'copyAngle') {
            notationCopyAngle(item, base, notationGroupCount(copyAngleCounts, notationCopyAngleKey(base)));
        }
    }
    ct.restore();
}

function drawShapes() {
    const geometryElements = geometryManager.getAllByType(tool);
    const exceptPoints = geometryElements['exceptPoints'];
    const exceptPointsCache = geometryElements['exceptPointsCache'];
    const resultexceptPoints = geometryElements['resultexceptPoints'];
    const points = geometryElements['points'];
    const pointsCache = geometryElements['pointsCache'];
    const resultPoints = geometryElements['resultPoints'];
    const choice = geometryElements['choice'];
    // 样式刷的「样式来源」单列出来画（动态虚线），不按普通选中画
    const sourceElement = typeof geometryManager.getToolKey === 'function'
        ? geometryManager.getToolKey(tool, 'source') : null;
    const sourceId = sourceElement ? sourceElement.getId() : null;
    
    // 除了点的几何对象（线段在射线之上、射线在直线之上；弧在整圆之上）
    for (const element of sortCircleLayers(sortLineLayers(exceptPoints))) {
        if (element.getInternal?.()) continue;
        if (!element.getValid()) continue;
        if (!element.getVisible()) continue;
        
        if (element.getType() === 'line') drawInfiniteLine(element);
        if (element.getType() === 'circle') drawCircle(element);
        drawLabel(element);
    }
    // 除了点的目标几何对象
    for (const element of sortCircleLayers(sortLineLayers(resultexceptPoints))) {
        if (element.getInternal?.()) continue;
        if (!element.getValid()) continue;
        if (!element.getVisible()) continue;
        
        if (element.getType() === 'line') drawInfiniteLine(element);
        if (element.getType() === 'circle') drawCircle(element);
        drawLabel(element);
    }
    // 除了点的缓存几何对象
    for (const element of sortCircleLayers(exceptPointsCache)) {
        if (element.getInternal?.()) continue;
        if (!element.getValid()) continue;
        if (!element.getVisible()) continue;
        
        if (element.getType() === 'line') {
            drawInfiniteLine(element);
            drawChoiceInfiniteLine(element);
        }
        if (element.getType() === 'circle') {
            drawCircle(element);
            drawChoiceCircle(element);
        }
    }
    // 点（可移动点最后画：玩家在同一位置标出的点否则会盖住蓝色可移动点，移动模式下看不清）
    const movableIds = (typeof geometryElementLists !== 'undefined' && geometryElementLists.movepoints) || null;
    const orderedPoints = movableIds && typeof movableIds.has === 'function'
        ? [...points].sort((a, b) => Number(movableIds.has(a.getId())) - Number(movableIds.has(b.getId())))
        : points;
    for (const point of orderedPoints) {
        if (point.getInternal?.()) continue;
        if (!point.getValid()) continue;
        if (!point.getVisible()) continue;
        drawPoint(point);
        drawLabel(point);
    }
    // 目标点
    for (const point of resultPoints) {
        if (!point.getValid()) continue;
        if (!point.getVisible()) continue;
        drawPoint(point);
        drawLabel(point);
    }
    // 缓存点
    for (const point of pointsCache) {
        // 交点工具拖拽时不画「跟着光标的那个点」：它只吸附到最近的一个交点，
        // 而这一笔会一次标出这一对图形的全部交点。改由 drawToolPreview 画候选交点集合
        if (tool === 'intersection') continue;
        if (!point.getValid()) continue;
        if (!point.getVisible()) continue;
        drawPoint(point);
        drawChoicePoint(point);
    }
    // 选中对象（样式来源不在这批里画：它要的是动态虚线，见下）
    for (const element of choice) {
        if (!element.getValid()) continue;
        if (!element.getVisible()) continue;
        if (sourceId && element.getId() === sourceId) continue;

        if (element.getType() === "point") drawChoicePoint(element);
        if (element.getType() === 'line') drawChoiceInfiniteLine(element);
        if (element.getType() === 'circle') drawChoiceCircle(element);
    }
    // 样式刷的样式来源：同样的包围式选中，但画成流动的虚线，与之后被刷样式的选中区分开
    if (sourceElement && sourceElement.getValid?.() && sourceElement.getVisible?.()) {
        drawChoiceDashed(sourceElement);
    }
    ensureSourceHighlightAnimation(!!sourceElement);
}

/**
 * 绘制标签 过程函数
 * @param {Object} element 点、直线或圆对象
 */
function drawLabel(element) {
    if (!element.getShowName()) return;
    const coordinate = element.getCoordinate();
    if (!coordinate) return;
    // 标签位置 =「基准锚点」+「按 labelAngle 方向外移固定屏幕距离」：
    //   点   —— 点本身坐标
    //   线类 —— 两定义点（渲染两点）的中点坐标
    //   圆类 —— 整圆取圆上参数 π/4 的位置；非整圆（半圆 / 弧）取弧中点坐标
    // 角度：0° 正右方、顺时针为正（屏幕 y 轴向下），默认 -45° 即逆时针 45°（右上）。
    // 半径固定屏幕像素、不随缩放变化；居中对齐避免文字压在图形上
    const isPoint = typeof coordinate[0] === 'number';
    let x, y;
    if (isPoint) {
        [x, y] = coordinate;
    } else if (element.getType() === 'circle') {
        const center = {x: coordinate[0][0], y: coordinate[0][1]};
        const radiusPoint = {x: coordinate[1][0], y: coordinate[1][1]};
        const base = element.getBase?.();
        const isArc = base && ['semicircle', 'arc', 'arc3'].includes(base.type);
        let at;
        if (isArc && Array.isArray(base.figure)) {
            // 与画弧（drawArc）同一套起止角口径，取弧中点
            const start = (base.type === 'arc3'
                ? base.figure[0]?.getCoordinate?.()
                : base.figure[1]?.getCoordinate?.()) || coordinate[1];
            const end = base.type === 'semicircle'
                ? base.figure[0]?.getCoordinate?.()
                : base.figure[2]?.getCoordinate?.();
            if (start && end) {
                const from = Math.atan2(start[1] - center.y, start[0] - center.x);
                const endAngle = Math.atan2(end[1] - center.y, end[0] - center.x);
                let delta = base.type === 'semicircle' ? Math.PI : ToolsFunction.clockwiseDelta(from, endAngle);
                let counterClockwise = false;
                if (base.type === 'arc3') {
                    const through = base.figure[1]?.getCoordinate?.();
                    if (through) {
                        const throughAngle = Math.atan2(through[1] - center.y, through[0] - center.x);
                        if (ToolsFunction.clockwiseDelta(from, throughAngle) > delta) {
                            counterClockwise = true;
                            delta = 0;
                        }
                    }
                }
                // 弧中点：逆时针弧走的是 (2π - clockwiseDelta(from,endAngle))，
                // 顺时针弧走的是 delta
                const cw = ToolsFunction.clockwiseDelta(from, endAngle);
                const mid = counterClockwise ? from + (cw - 2 * Math.PI) / 2 : from + delta / 2;
                at = ToolsFunction.radianToCoordinate(center, radiusPoint, mid);
            }
        }
        if (!at) at = ToolsFunction.radianToCoordinate(center, radiusPoint, Math.PI / 4);
        [x, y] = [at.x, at.y];
    } else {
        x = (coordinate[0][0] + coordinate[1][0]) / 2;
        y = (coordinate[0][1] + coordinate[1][1]) / 2;
    }
    const angleDeg = typeof element.getDisplayLabelAngle === 'function' ? element.getDisplayLabelAngle() : -45;
    const rad = angleDeg * Math.PI / 180;
    const radius = 25;
    const offsetX = Math.cos(rad) * radius;
    const offsetY = Math.sin(rad) * radius;
    const centered = true;
    const color = displayColor(element.getColor());
    const backgroundColor = displayContrastColor(element.getColor());
    const px = transform.x + x * transform.scale + offsetX;
    const py = transform.y + y * transform.scale + offsetY;
    // 同一屏幕像素上重叠的标签只画一次：几万个点缩到全图时几乎全压在同一处，
    // 逐个描字不仅完全被盖住，还会打断 Canvas 对点填充的批处理
    if (labelScreenKeys) {
        const key = Math.round(px) + ',' + Math.round(py);
        if (labelScreenKeys.has(key)) return;
        labelScreenKeys.add(key);
    }
    // 标签按**屏幕坐标**画、字号固定 20px（先退回 CSS 像素坐标系）：
    // 浏览器画不出字形、只剩描边轮廓 —— 于是标签看着消失了、点的四周还留着一圈白边。
    // 比例与 drawContent 用同一份（canvasRatio），否则标签会与图形错位
    ct.save();
    ct.setTransform(canvasRatio, 0, 0, canvasRatio, 0, 0);
    ct.textAlign = centered ? 'center' : 'left';
    ct.textBaseline = centered ? 'middle' : 'alphabetic';
    const name = String(element.getName() || '');
    // m^n / m_n：主体（可多字符）按 20px 画，上 / 下标按 14px 贴在主体右上角 / 右下角。
    // 没有 ^ / _ 时整串照旧画；符号本身不写进画布
    const scripted = name.match(/^(.+?)([\^_])(.+)$/);
    if (!scripted) {
        ct.font = '20px serif';
        drawStrokedText(ct, name, px, py, color, backgroundColor, 3);
    } else {
        const [, base, mark, script] = scripted;
        ct.font = '20px serif';
        const baseWidth = ct.measureText(base).width;
        drawStrokedText(ct, base, px, py, color, backgroundColor, 3);
        ct.font = '14px serif';
        const scriptWidth = ct.measureText(script).width;
        const scriptX = centered
            ? px + baseWidth / 2 + scriptWidth / 2 + 1
            : px + baseWidth + 1;
        drawStrokedText(ct, script, scriptX,
            py + (mark === '^' ? -8 : 6), color, backgroundColor, 2);
    }
    ct.restore();
}

/**
 * 绘制点 过程函数
 * @param {Object} element 点对象
 */
function drawPoint(element) {
    const [x, y] = element.getCoordinate();
    const color = displayColor(element.getColor());
    const backgroundColor = pointInsideColor();
    // 点的大小：默认 1，可在样式面板中调整（外径基准见 POINT_RADIUS_BASE，白芯是它的一半）
    const width = displayWidthOf(element);
    const outRadius = POINT_RADIUS_BASE * width,
        inRadius = outRadius / 2;

    ct.fillStyle = color;
    ct.beginPath();
    ct.arc(x, y, outRadius / transform.scale, 0, Math.PI * 2);
    ct.fill();

    ct.fillStyle = backgroundColor;
    ct.beginPath();
    ct.arc(x, y, inRadius / transform.scale, 0, Math.PI * 2);
    ct.fill();
}

/**
 * 绘制选中点 过程函数
 * @param {Object} point
 */
function drawChoicePoint(point) {
    // 选中环跟着**这个点自己的大小**走（与 drawPoint 同一份：外径 = POINT_RADIUS_BASE × 粗细）：
    // 环贴在点的外沿再留一点余量，小点小环、大点大环。
    // 原来余量固定、粗细还按 max(width, 1) 夹住，档位 1-2 的点都套同一个大环，
    // 环离点很远，看着就像"没选中"
    const width = point.getWidth() || 1;
    const bigRadius = POINT_RADIUS_BASE * width + Math.max(2, 4 * width);
    const [x, y] = point.getCoordinate();
    const color = displayColor(point.getColor());

    ct.strokeStyle = color;
    ct.beginPath();
    ct.arc(x, y, bigRadius / transform.scale, 0, Math.PI * 2);
    ct.lineWidth = 2 * width / transform.scale;
    ct.stroke();
}

/**
 * 标记集合的键名 常量
 * 给定（给定 / 带标签给定）与所求（每一组解的所求判定 / 所求显示 + 探索显示）
 */
const MARKED_LINE_KEY = /^(initial|named|result\d*|resultShown\d*|explore)$/;

/**
 * 这条直线 / 射线是否属于「给定」或「所求」 过程函数
 * 属于的话整条都画实色：那是题面条件与目标，延长段不该淡掉
 * @param {string} id 对象 id
 * @returns {boolean}
 */
function isMarkedLineElement(id) {
    if (typeof geometryElementLists === 'undefined' || !geometryElementLists) return false;
    // 多解：只有当前那一组解的判定 / 显示才是画布上的目标。切到别的解后金色已经退掉，
    // 旧解的线要跟普通两点直线一样，延长段淡下去（游玩页没有多解切换，沿用全部名单）
    const activeGroup = typeof window.boardActiveResult === 'function' ? window.boardActiveResult() : null;
    for (const [key, value] of Object.entries(geometryElementLists)) {
        if (!MARKED_LINE_KEY.test(key)) continue;
        // 制题器 / 求解器退出探索显示标记模式后，explore 名单还在，但已经不是当前画布上的目标：
        // 延长段按普通两点直线 / 射线画成半透明（游玩页的 explore 仍是关卡目标，照旧实色）
        if (key === 'explore' && typeof window.boardExploreMarkSolid === 'function'
          && !window.boardExploreMarkSolid()) continue;
        if (activeGroup !== null) {
            const resultKey = /^result(?:Shown)?(\d*)$/.exec(key);
            if (resultKey && (resultKey[1] ? Number(resultKey[1]) : 1) !== activeGroup) continue;
        }
        if (value instanceof Set ? value.has(id) : Array.isArray(value) && value.includes(id)) return true;
    }
    return false;
}

/**
 * 绘制线段中央的记号 过程函数
 * 1/2/3 = 中竖线 1/2/3 道，4/5/6 = 箭头 1/2/3 道（箭头沿「起点 → 终点」方向）
 * 尺寸按屏幕像素算（画布整体按 transform.scale 缩放，所以世界坐标要先除掉缩放）
 * @param {Object} element 线段对象
 * @param {number} startX 起点 x
 * @param {number} startY 起点 y
 * @param {number} endX 终点 x
 * @param {number} endY 终点 y
 * @param {string} color 颜色
 * @param {number} lineWidth 线宽（世界坐标）
 */
function drawSegmentMark(element, startX, startY, endX, endY, color, lineWidth) {
    const mark = typeof element.getMark === 'function' ? element.getMark() : 0;
    if (!mark || mark < 1 || mark > 6) return;
    const dx = endX - startX;
    const dy = endY - startY;
    const length = Math.hypot(dx, dy);
    if (!(length > 1e-6)) return;
    const ux = dx / length;
    const uy = dy / length;
    // 垂直方向（顺时针转 90°），竖线沿它画
    const nx = -uy;
    const ny = ux;
    const midX = (startX + endX) / 2;
    const midY = (startY + endY) / 2;
    const isArrow = mark >= 4;
    const count = isArrow ? mark - 3 : mark;
    const scale = transform.scale || 1;
    // 屏幕厚度 = 线宽 × 缩放；记号大小与它成比例，但不小于 5 屏幕像素
    const thickness = Math.max(lineWidth * scale, 1);
    const half = Math.max(5, thickness * 2) / scale;
    // 多层记号之间的间距：原来 2.4 个半长，2/3 层时显得过宽，收一半
    const gap = half * 1.2;
    ct.save();
    ct.strokeStyle = color;
    ct.lineWidth = lineWidth;
    ct.lineCap = 'round';
    ct.setLineDash([]);
    for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) / 2) * gap;
        const cx = midX + ux * offset;
        const cy = midY + uy * offset;
        ct.beginPath();
        if (isArrow) {
            // 箭头：尖端沿线段方向，两笔从尖端往后叉开
            ct.moveTo(cx - ux * half + nx * half, cy - uy * half + ny * half);
            ct.lineTo(cx + ux * half, cy + uy * half);
            ct.lineTo(cx - ux * half - nx * half, cy - uy * half - ny * half);
        } else {
            ct.moveTo(cx - nx * half, cy - ny * half);
            ct.lineTo(cx + nx * half, cy + ny * half);
        }
        ct.stroke();
    }
    ct.restore();
}

/**
 * 游玩模式（非探索）的网格题：玩家所作直线的显示范围 过程函数
 *
 * 网格题的题面范围与求解内核一致，是 [0, m·unit] × [-n·unit, 0] 这块闭矩形。
 * 点击取点早就限制在这块范围里（见 toolPlayPage.js 的 isOutsideGrid 判断），但直线 / 射线
 * 本身会无限延伸，画出来就越过题面边界。这里只给「玩家自己作的」线加显示裁剪：
 * 题面给定、目标显示、网格自身的线照常整条画；探索画布也不受题目范围限制。
 * @param {Object} [element] 直线对象；工具预览传 null，按玩家所作处理
 * @returns {{x1: number, y1: number, x2: number, y2: number}|null} 需要裁剪的逻辑矩形
 */
function playGridLineClipRect(element) {
    if (!(typeof isPlayMode === 'function' && isPlayMode())) return null;
    if (typeof exploreFlag !== 'undefined' && exploreFlag) return null;
    const grid = typeof window.boardGmt?.grid === 'function' ? window.boardGmt.grid() : null;
    if (!grid || !(grid.unit > 0) || !(grid.m > 0) || !(grid.n > 0)) return null;
    const id = typeof element?.getId === 'function' ? element.getId() : null;
    if (id) {
        if (typeof window.isGridObjectId === 'function' && window.isGridObjectId(id)) return null;
        if (typeof isGivenObject === 'function' && isGivenObject(id)) return null;
        if (typeof isResultObjectOfPage === 'function' && isResultObjectOfPage(id)) return null;
    }
    return {x1: 0, y1: -grid.n * grid.unit, x2: grid.m * grid.unit, y2: 0};
}

/**
 * 绘制直线 过程函数
 * @param {Object} element 直线对象
 */
function drawInfiniteLine(element) {
    const coordList = element.getCoordinate();
    if (!coordList) return;
    const color = displayColor(element.getColor());
    const width = displayWidthOf(element);

    const [startX, startY] = coordList[0];
    const [endX, endY] = coordList[1];
    // 坐标不是有限值或长得离谱的线不画：无穷远点（EdgePoint）派生出来的图形可能落到很远处，
    // 交给裁剪算法会算出乱七八糟的结果（画布上糊一大片灰的）
    if (![startX, startY, endX, endY].every(Number.isFinite)) return;
    if (Math.hypot(endX - startX, endY - startY) > 1e7) return;
    // 游玩模式（非探索）的网格题：玩家所作直线的网格外部分只裁「显示」，
    // 不改对象坐标、吸附半径和点击判定；给定 / 目标 / 网格自身的线不裁
    const clipRect = playGridLineClipRect(element);
    if (clipRect) {
        ct.save();
        ct.beginPath();
        ct.rect(clipRect.x1, clipRect.y1, clipRect.x2 - clipRect.x1, clipRect.y2 - clipRect.y1);
        ct.clip();
    }
    const bag = [startX, startY, endX, endY, canvasWidth, canvasHeight];
    const {
        p1,
        p2
    } = ToolsFunction.getLineBounds(bag, transform);

    const drawType = element.getDrawType();
    const lineWidth = (LINE_WIDTH_BASE * width) / transform.scale;
    // 虚线：整个对象一段一段地断开画（延长段也一样）
    const dash = element.getDashed() ? dashPatternOf(width) : null;
    // 画一段（alpha < 1 时半透明）
    const stroke = (x1, y1, x2, y2, alpha) => {
        ct.globalAlpha = alpha;
        ct.beginPath();
        ct.moveTo(x1, y1);
        ct.lineTo(x2, y2);
        ct.strokeStyle = color;
        ct.lineWidth = lineWidth;
        const previousCap = ct.lineCap;
        if (dash) {
            ct.setLineDash(dash);
            ct.lineCap = 'round';
        }
        ct.stroke();
        // 划段只在自己这一段里有效，画完立刻还原，别带到后面别的图形上
        if (dash) {
            ct.setLineDash([]);
            ct.lineCap = previousCap;
        }
        ct.globalAlpha = 1;
    };
    // 屏幕上这两个裁剪点各自落在「第一个定义点 → 第二个定义点」连线上的位置：
    // 0 = 第一个定义点，1 = 第二个定义点，小于 0 / 大于 1 就是延长出去的那部分
    const square = (endX - startX) ** 2 + (endY - startY) ** 2;
    const positionOf = point => (((point.x - startX) * (endX - startX)) + ((point.y - startY) * (endY - startY))) / square;

    // 延长段的透明度：只对「两点定的直线 / 射线」半透明。
    // 垂线、平行线、中垂线、角平分线、定值角、切线这些构造出来的线，以及被标成
    // 给定 / 所求（各解的判定 / 显示 + 探索）的线，都整条画实色
    const plainTwoPoints = element.getBase?.()?.type === 'twoPoints';
    const extensionAlpha = plainTwoPoints && !isMarkedLineElement(element.getId()) ? 0.5 : 1;
    if (drawType === 'line') {
        // 两个定义点之间是实体
        stroke(startX, startY, endX, endY, 1);
        // 两头延长出去的部分半透明（屏幕里看不到的那一头不用画）
        const near = positionOf(p1) <= positionOf(p2) ? p1 : p2;
        const far = near === p1 ? p2 : p1;
        if (positionOf(near) < 0) stroke(near.x, near.y, startX, startY, extensionAlpha);
        if (positionOf(far) > 1) stroke(endX, endY, far.x, far.y, extensionAlpha);
    }else if (drawType === 'ray') {
        // 起点到第二个定义点是实体
        stroke(startX, startY, endX, endY, 1);
        // 第二个定义点往外的那一边半透明
        const far = positionOf(p1) >= positionOf(p2) ? p1 : p2;
        stroke(endX, endY, far.x, far.y, extensionAlpha);
    }else if (drawType === 'lineSegment') {
        stroke(startX, startY, endX, endY, 1);
        // 线段中央的记号（竖线 / 箭头），叠在线段本体之上
        drawSegmentMark(element, startX, startY, endX, endY, color, lineWidth);
    }
    if (clipRect) ct.restore();
}

/**
 * 绘制选中直线 过程函数
 * @param {Object} element 直线对象
 */
function drawChoiceInfiniteLine(element) {
    const coordList = element.getCoordinate();
    if (!coordList) return;
    const color = displayColor(element.getColor());
    // 选中高亮也按同一块网格范围裁，否则线本体被裁掉、选中双线还伸到题面外
    const clipRect = playGridLineClipRect(element);
    if (clipRect) {
        ct.save();
        ct.beginPath();
        ct.rect(clipRect.x1, clipRect.y1, clipRect.x2 - clipRect.x1, clipRect.y2 - clipRect.y1);
        ct.clip();
    }

    const [startX, startY] = coordList[0];
    const [endX, endY] = coordList[1];
    // 选中效果随图形大小走：两条选中线的间距与线宽都按这条线自己的粗细缩放（见 getChoiceLineBounds）
    const width = element.getWidth() || 1;
    const strokeWidth = 2 * width / transform.scale;
    const bag = [startX, startY, endX, endY, canvasWidth, canvasHeight, width];
    const {
        p1,
        p2,
        p3,
        p4,
        p5,
        p6,
        p7,
        p8,
    } = ToolsFunction.getChoiceLineBounds(bag, transform);

    const drawType = element.getDrawType();
    if (drawType === 'line') {
        ct.beginPath();
        ct.moveTo(p1.x, p1.y);
        ct.lineTo(p2.x, p2.y);
        ct.strokeStyle = color;
        ct.lineWidth = strokeWidth;
        ct.stroke();
        
        ct.beginPath();
        ct.moveTo(p3.x, p3.y);
        ct.lineTo(p4.x, p4.y);
        ct.strokeStyle = color;
        ct.lineWidth = strokeWidth;
        ct.stroke();
    }else if (drawType === 'ray') {
        ct.beginPath();
        if (startX < endX) {
            ct.moveTo(p5.x, p5.y);
        }else{
            ct.moveTo(p6.x, p6.y);
        }
        if (startX < endX) {
            ct.lineTo(p2.x, p2.y);
        }else{
            ct.lineTo(p1.x, p1.y);
        }
        ct.strokeStyle = color;
        ct.lineWidth = strokeWidth;
        ct.stroke();
        
        ct.beginPath();
        if (startX < endX) {
            ct.moveTo(p6.x, p6.y);
        }else{
            ct.moveTo(p5.x, p5.y);
        }
        if (startX < endX) {
            ct.lineTo(p4.x, p4.y);
        }else{
            ct.lineTo(p3.x, p3.y);
        }
        ct.strokeStyle = color;
        ct.lineWidth = strokeWidth;
        ct.stroke();
    }else if (drawType === 'lineSegment') {
        ct.beginPath();
        ct.moveTo(p5.x, p5.y);
        ct.lineTo(p7.x, p7.y);
        ct.strokeStyle = color;
        ct.lineWidth = strokeWidth;
        ct.stroke();
        
        ct.beginPath();
        ct.moveTo(p6.x, p6.y);
        ct.lineTo(p8.x, p8.y);
        ct.strokeStyle = color;
        ct.lineWidth = strokeWidth;
        ct.stroke();
    }
    if (clipRect) ct.restore();
}

/**
 * 绘制圆 过程函数
 * @param {Object} element 圆对象
 */
function drawCircle(element) {
    const coordList = element.getCoordinate();
    if (!coordList) return;
    const color = displayColor(element.getColor());
    const width = displayWidthOf(element);

    const [x1, y1] = coordList[0];
    const [x2, y2] = coordList[1];
    const dx = x1 - x2;
    const dy = y1 - y2;
    const distance = Math.hypot(dx, dy);

    const base = element.getBase?.();
    const arc = base && ['semicircle', 'arc', 'arc3'].includes(base.type);
    let from = 0;
    let to = 2 * Math.PI;
    let counterClockwise = false;
    if (arc && Array.isArray(base.figure)) {
        const start = (base.type === 'arc3'
            ? base.figure[0]?.getCoordinate?.()
            : base.figure[1]?.getCoordinate?.()) || coordList[1];
        const end = base.type === 'semicircle'
            ? base.figure[0]?.getCoordinate?.()
            : base.figure[2]?.getCoordinate?.();
        if (start && end) {
            from = Math.atan2(start[1] - y1, start[0] - x1);
            const endAngle = Math.atan2(end[1] - y1, end[0] - x1);
            let delta = base.type === 'semicircle' ? Math.PI : ToolsFunction.clockwiseDelta(from, endAngle);
            if (base.type === 'arc3') {
                const through = base.figure[1]?.getCoordinate?.();
                if (through) {
                    const throughAngle = Math.atan2(through[1] - y1, through[0] - x1);
                    if (ToolsFunction.clockwiseDelta(from, throughAngle) > delta) {
                        counterClockwise = true;
                        delta = 0;
                    }
                }
            }
            to = counterClockwise ? endAngle : from + delta;
        }
    }
    ct.beginPath();
    ct.strokeStyle = color;
    ct.arc(x1, y1, distance, from, to, counterClockwise)
    ct.lineWidth = (LINE_WIDTH_BASE * width) / transform.scale;
    // 虚线：划段 / 圆头线帽只在自己这里有效，画完立刻还原（圆的划段按周长取整，起点不会多出一段）
    const previousCap = ct.lineCap;
    if (element.getDashed()) {
        ct.setLineDash(circleDashPatternOf(distance, width));
        ct.lineCap = 'round';
    }
    ct.stroke();
    if (element.getDashed()) {
        ct.setLineDash([]);
        ct.lineCap = previousCap;
    }
}

/**
 * 绘制选中圆 过程函数
 * @param {Object} element 圆对象
 */
function drawChoiceCircle(element) {
    const coordList = element.getCoordinate();
    if (!coordList) return;
    const color = displayColor(element.getColor());

    const [x1, y1] = coordList[0];
    const [x2, y2] = coordList[1];
    const dx = x1 - x2;
    const dy = y1 - y2;
    const distance = Math.hypot(dx, dy);
    // 双环的间距与线宽都跟着圆的粗细走（细圆环窄、粗圆环宽），选中效果随图形大小变化
    const width = element.getWidth() || 1;
    const offset = 6 * width;
    const strokeWidth = 2 * width / transform.scale;

    const base = element.getBase?.();
    const arc = base && ['semicircle', 'arc', 'arc3'].includes(base.type);
    let from = 0;
    let to = 2 * Math.PI;
    let counterClockwise = false;
    if (arc && Array.isArray(base.figure)) {
        const start = (base.type === 'arc3'
            ? base.figure[0]?.getCoordinate?.()
            : base.figure[1]?.getCoordinate?.()) || coordList[1];
        const end = base.type === 'semicircle'
            ? base.figure[0]?.getCoordinate?.()
            : base.figure[2]?.getCoordinate?.();
        if (start && end) {
            from = Math.atan2(start[1] - y1, start[0] - x1);
            const endAngle = Math.atan2(end[1] - y1, end[0] - x1);
            let delta = base.type === 'semicircle' ? Math.PI : ToolsFunction.clockwiseDelta(from, endAngle);
            if (base.type === 'arc3') {
                const through = base.figure[1]?.getCoordinate?.();
                if (through) {
                    const throughAngle = Math.atan2(through[1] - y1, through[0] - x1);
                    if (ToolsFunction.clockwiseDelta(from, throughAngle) > delta) {
                        counterClockwise = true;
                        delta = 0;
                    }
                }
            }
            to = counterClockwise ? endAngle : from + delta;
        }
    }
    ct.beginPath();
    ct.strokeStyle = color;
    ct.arc(x1, y1, distance + offset / transform.scale, from, to, counterClockwise)
    ct.lineWidth = strokeWidth;
    ct.stroke();
    
    if (distance - offset / transform.scale < 0) return;
    ct.beginPath();
    ct.strokeStyle = color;
    ct.arc(x1, y1, distance - offset / transform.scale, from, to, counterClockwise)
    ct.lineWidth = strokeWidth;
    ct.stroke();
}

/**
 * 清空画布 过程函数
 * 清空几何对象管理器的内容
 */
function clearCanvas() {
    geometryManager.deleteAll();
    drawContent();
    lineToolStatus = 0;
    circleToolStatus = 0;
    intersectionToolStatus = 0;
    refreshToolFloating();
}

/**
 * 自调节对比颜色
 * @param {string} color 颜色字符串，格式为#123456
 * @returns {string} 对比色
 */
function autoBackgroundColor(color) {
    let count = 0;
    const opColor = color.slice(1);
    for (let i = 0; i < 6; i++) {
        if (i % 2 !== 0) continue;
        const index = hex.indexOf(opColor[i]);
        if (index > 12) count++;
    }
    if (count === 3) {
        return '#000000';
    }else{
        return '#ffffff';
    }
}

// 深浅模式切换时：背景与显示层映射都会变，作废静态底图缓存并整体重绘（含预览 / 光标 / 测量数字）；
// 浮动栏样式样例 / 元素一览缩略图里的点芯与白边也要跟着换
window.addEventListener('themechange', () => {
    staticLayerKey = '';
    drawContent();
    if (typeof refreshToolFloating === 'function') refreshToolFloating();
    if (typeof drawMetricStyle === 'function') drawMetricStyle();
    if (typeof loadGeometryElements === 'function') loadGeometryElements();
});
