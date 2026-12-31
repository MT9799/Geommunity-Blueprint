/**
 * 几何对象模块
 * @module geometry
 */

/**
 * 几何对象
 * @class
 */
/**
 * 测量角弧半径的 5 个档位（屏幕像素，对应样式面板里的 1–5 挡）
 * 想手动调档位大小就改这里；画布绘制与命中测试都读这一份
 */
const METRIC_ANGLE_RADII = [8, 11, 14, 18, 23];

/**
 * 角度对象某一档的有效弧半径（屏幕像素） 过程函数
 * 小角度的弧太短会选不中：0° 时比 180° 多出 2 倍，多出的倍数随角度逐渐减到 0。
 */
function metricAngleRadius(level, angleDegrees) {
    const index = Math.max(1, Math.min(5, Math.round(Number(level) || 1))) - 1;
    const base = METRIC_ANGLE_RADII[index] || METRIC_ANGLE_RADII[0];
    const angle = Math.max(0, Math.min(180, Number(angleDegrees) || 0));
    return base * (0.58578643762690495 + 1 / (angle / 90 + 0.41421356237309505));
}

class GeometryElement {
    /**
     * @param {string} id
     * this.superstructure = {id: Object}
     */
    constructor(id) {
        this.id = id;
        this.name = id;
        this.type;
        this.superstructure = new Object();
        this.visible = true;
        this.valid = true;
        this.color = "#191919";
        this.showName = false;
        // 标签位置角度（顺时针为正，0° 为正右方；默认 -45° 即逆时针 45°，对应 named 不带参数）
        this.labelAngle = -45;
        // 一旦调过标签角（哪怕调回 -45）就视为非默认：写进 styles 的 A°n 与 named 三段式
        this.labelAngleTouched = false;
        // 游玩 / 试玩进关卡一刻对 named 缺省角度算出的自动避让角（不进 styles / named 导出，
        // 随快照持久化以保证撤销 / 重做后仍固定；仅影响画布显示）
        this.labelAngleAuto = null;
        this.width = 1;
        // 虚线：只有直线与圆用得上（点在样式面板里没有这个开关），各模式默认关闭
        this.dashed = false;
        // 线段中央的记号：0 = 无；1/2/3 = 中竖线 1/2/3 道；4/5/6 = 箭头 1/2/3 道（见 canvas.js）
        this.mark = 0;
        this.internal = false;
        // 归属层：'result' 普通画布 / 'explore' 探索画布 / 'both' 关卡自带（两套共用同一实例）。
        // 留空 = 还没登记，由 addObject 按所在管理器补上（见 GeometryElementManager.layer）
        this.layer = null;
    }
    
    /**
     * 添加上层构造
     * @param {Object} geometryElement
     */
    addSuperstructure(geometryElement) {
        const id = geometryElement.getId();
        this.superstructure[id] = geometryElement;
    }
    
    /**
     * 删去上层构造
     * @param {string} id
     */
    deleteSuperstructure(id) {
        delete this.superstructure[id];
    }
    
    /**
     * 清空上层构造
     */
    clearSuperstructure() {
        this.superstructure = new Object();
    }
    
    /**
     * 返回上层构造
     * 返回Array()形式
     */
    getSuperstructure() {
        return Object.values(this.superstructure);
    }
    
    /**
     * 修改名称
     * @param {string} name
     */
    modifyName(name) {
        this.name = name;
    }
    
    /**
     * 修改ID
     * @param {string} id
     */
    modifyId(id) {
        this.id = id;
    }
    
    /**
     * 修改可视
     * @param {boolean} bool
     */
    modifyVisible(bool) {
        this.visible = bool;
        if (typeof geometryManager !== 'undefined' && geometryManager) geometryManager.invalidateNearCache?.();
    }
    
    /**
     * 修改有效性
     * @param {boolean} bool
     */
    modifyValid(bool) {
        this.valid = bool;
        if (typeof geometryManager !== 'undefined' && geometryManager) geometryManager.invalidateNearCache?.();
    }

    /**
     * 修改颜色
     * @param {string} color
     */
    modifyColor(color) {
        this.color = color;
    }

    /**
     * 修改显示标签
     * @param {boolean} bool
     */
    modifyShowName(bool) {
        this.showName = bool;
    }

    /**
     * 修改标签位置角度（顺时针为正，0° 正右方，默认 -45 即逆时针 45°）
     * @param {number} angle
     */
    modifyLabelAngle(angle) {
        this.labelAngle = Number.isFinite(Number(angle)) ? Number(angle) : -45;
        this.labelAngleTouched = true;
    }

    /** 标签角是否被调过（调过即视为非默认，哪怕当前值又回到 -45） */
    getLabelAngleTouched() {
        return !!this.labelAngleTouched;
    }

    /** 画布实际显示的标签角：自动避让角优先，否则用显式角度（默认 -45） */
    getDisplayLabelAngle() {
        return typeof this.labelAngleAuto === 'number' ? this.labelAngleAuto : this.getLabelAngle();
    }

    /** 设定进关卡时算出的自动避让角（不置 touched，不写 named） */
    modifyLabelAngleAuto(angle) {
        this.labelAngleAuto = Number.isFinite(Number(angle)) ? Number(angle) : null;
    }

    /**
     * 修改粗细（点的大小、线圆的粗细），默认 1
     * @param {number} width
     */
    modifyWidth(width) {
        this.width = width;
    }

    /**
     * 修改虚线（直线与圆），默认 false
     * @param {boolean} bool
     */
    modifyDashed(bool) {
        this.dashed = !!bool;
    }

    /**
     * 修改线段记号，默认 0（无）
     * @param {number} value 0–6
     */
    modifyMark(value) {
        const mark = Number(value) || 0;
        this.mark = mark >= 0 && mark <= 6 ? mark : 0;
    }

    modifyInternal(bool) {
        this.internal = !!bool;
    }

    getInternal() {
        return !!this.internal;
    }

    /**
     * 访问ID
     * @returns {string} ID
     */
    getId() {
        return this.id;
    }
        
    /**
     * 访问名称
     * @returns {string} 名称
     */
    getName() {
        return this.name;
    }
    
    /**
     * 访问类型
     * @returns {string} 类型
     */
    getType() {
        return this.type;
    }
    
    /**
     * 访问可视
     * @returns {boolean}
     */
    getVisible() {
        return this.visible;
    }
    
    /**
     * 访问有效性
     * @returns {boolean}
     */
    getValid() {
        return this.valid;
    }
    
    /**
     * 访问颜色
     * @returns {string}
     */
    getColor() {
        return this.color;
    }
    
    /**
     * 访问显示名称
     * @returns {boolean}
     */
    getShowName() {
        return this.showName;
    }

    /**
     * 访问标签位置角度（顺时针为正，默认 -45 即逆时针 45°）
     * @returns {number}
     */
    getLabelAngle() {
        return typeof this.labelAngle === 'number' ? this.labelAngle : -45;
    }

    /**
     * 访问粗细
     * @returns {number}
     */
    getWidth() {
        return this.width;
    }

    /**
     * 访问虚线
     * @returns {boolean}
     */
    getDashed() {
        return !!this.dashed;
    }

    /**
     * 访问线段记号
     * @returns {number} 0–6
     */
    getMark() {
        return Number(this.mark) || 0;
    }
}

/**
 * 点类
 * @class
 */
class Point extends GeometryElement {
    /**
     * @param {string} objectId
     * @param {number} x
     * @param {number} y
     * this.base {type = string, bases = Object[], value = number}
     */
    constructor(id, x, y) {
        super(id);
        this.x = x;
        this.y = y;
        this.type = "point";
        this.base = {type: 'none'};
    }
    
    /**
     * 修改坐标
     * @param {number} x
     * @param {number} y
     */
    modifyCoordinate(x, y) {
        this.x = x;
        this.y = y;
        if (typeof geometryManager !== 'undefined' && geometryManager) geometryManager.invalidateNearCache?.();
    }
    
    /**
     * 修改基底
     * @param {string} type 
     * @param {Object[]} geometryElements
     * @param {number} [value=0] 
     */
    modifyBase(type, geometryElements, value = 0, exclude = null, update = true) {
        // 基底换了就要换上层引用：新基底登记「本点依赖它」，旧基底撤掉登记。
        // 与 Line / Circle.modifyDefine 同一口径 —— 少了这步，拖动基底时本点不在更新链里，
        // 位置就不会实时刷新（各工具原先只能各自手写 addSuperstructure，漏一个就漏一处）
        // 载入时基底可能还没接上（appendStorage 里 this.get(id) 取不到就是 undefined），
        // 这类空位一律跳过 —— 旧代码只是不登记，不能在这里抛错
        if (Array.isArray(this.base.bases)) {
            for (const item of this.base.bases) item?.deleteSuperstructure?.(this.id);
        }
        this.base.type = type;
        this.base.bases = geometryElements;
        this.base.value = value;
        // 交点编号时要排除的已知点（gmt 里 Intersect[a,b,x,已知点] 的第四个参数）
        this.base.exclude = exclude || null;
        if (Array.isArray(geometryElements)) {
            for (const item of geometryElements) {
                // Arc 的自动终点写成 Linepoint[该 Arc,x]：只有**这个第三点**是自引用，
                // 不能把它登记到 Arc 的上层依赖里，否则 Arc ↔ 第三点循环。
                // 其它只是「落在这条弧上」的点（记录里的 E/F/G/M/N/O、点工具新建的弧上点）
                // 必须登记，否则拖动弧的定义点时它们不会跟着更新。
                const arcBase = item?.getType?.() === 'circle' ? item.getBase?.() : null;
                const selfArcReference = (type === 'online' || type === 'intersection')
                    && arcBase?.type === 'arc'
                    && arcBase.figure?.[2] === this;
                if (!selfArcReference) item?.addSuperstructure?.(this);
            }
        }
        
        // 某些工具在草稿结束时已经算好了坐标；延迟重算可避免 Arc
        // 的自引用端点在绑定最终基底时递归更新。
        if (update) this.updateCoordinate();
    }
    
    /**
     * 访问坐标
     * @returns {[x, y]} 坐标
     */
    getCoordinate() {
        return [this.x, this.y];
    }
    
    /**
     * 返回基底
     */
    getBase() {
        return this.base;
    }
    
    /**
     * 获取字典形式
     * @returns {key: value}
     */
    getDict() {
        const dict = {};
        dict.id = this.id;
        dict.name = this.name;
        dict.type = this.type;
        dict.showName = this.showName;
        dict.superstructureId = Object.keys(this.superstructure);
        dict.visible = this.visible;
        dict.valid = this.valid;
        dict.color = this.color;
        dict.width = this.width;
        dict.internal = this.internal;
        dict.layer = this.layer || 'result';
        // 标签角度：调过就写进存档（哪怕调回 -45 也视为非默认），撤销 / 重做要能恢复 touched 状态
        if (this.getLabelAngleTouched() || this.getLabelAngle() !== -45) {
            dict.labelAngle = this.getLabelAngle();
            dict.labelAngleTouched = true;
        }
        if (typeof this.labelAngleAuto === 'number') dict.labelAngleAuto = this.labelAngleAuto;
        dict.x = this.x;
        dict.y = this.y;
        dict.base = {type: this.base.type};
        if (this.base.type !== "none") {
            const basesId = [];
            this.base.bases.forEach((item) => basesId.push(item.getId()));
            dict.base.basesId = basesId;
            dict.base.value = this.base.value;
            // 交点编号时排除的已知点也要记下来，撤销/存读档后编号才不会错位
            if (this.base.exclude) dict.base.excludeId = this.base.exclude.getId();
            // 游玩中新建在隐藏预绘制定义点上的交点：保留这个身份，跨页往返不再拨位
            if (this.base.hiddenDefiningId) dict.base.hiddenDefiningId = this.base.hiddenDefiningId;
        }
        return dict;
    }
    
    /**
     * 清空基底
     */
    clearBase() {
        // 变回自由点：先把旧基底上的上层引用撤掉，免得拖动旧基底时还来更新这个已经独立的点
        if (Array.isArray(this.base.bases)) {
            for (const item of this.base.bases) item?.deleteSuperstructure?.(this.id);
        }
        this.base = {type: 'none'};
    }
    
    /**
     * 更新坐标
     */
    updateCoordinate() {
        const typeCoordinate = ToolsFunction.updatePointCoordinate(this.base, this);
        const type = typeCoordinate?.type;
        
        if (type === "keep") {
            return;
        }else if (type === "update") {
            [this.x, this.y] = typeCoordinate.coordinate;
        }else if (type === "invalid") {
            this.valid = false;
        }
    }
}

/**
 * 直线类
 * @class
 */
class Line extends GeometryElement {
    /**
     * @param {string} objectId
     * this.coordinate = [[x1, y1], [x2, y2]]
     * this.base = {type: string, figure: Object[], value: number = 0}
     * 
     * type: twoPoints, figure: [Point, Point]
     * type: parallel, figure: [Point, Line]
     * type: perpendicularBisector, figure: [Point, Point]
     */
    constructor(id) {
        super(id);
        this.coordinate;
        this.type = "line";
        this.base = {type: 'none'};
        this.drawType = 'line';
    }
    
    /**
     * 访问定义图形
     * @returns {Object[]}
     */
    getDefine() {
        return this.base.figure;
    }
    
    /**
     * 返回基底
     */
    getBase() {
        return this.base;
    }
    
    /**
     * 访问坐标
     * @returns {[[x1, y1], [x2, y2]]}
     */
    getCoordinate() {
        return this.coordinate;
    }

    /**
     * 访问绘制类型
     * @returns {'line' | 'ray' | 'lineSegment'} 
     */
    getDrawType() {
        return this.drawType;
    }
    
    /**
     * 获取字典形式
     * @returns {key: value}
     */
    getDict() {
        const dict = {};
        dict.id = this.id;
        dict.name = this.name;
        dict.type = this.type;
        dict.showName = this.showName;
        dict.superstructureId = Object.keys(this.superstructure);
        dict.visible = this.visible;
        dict.valid = this.valid;
        dict.color = this.color;
        dict.width = this.width;
        dict.dashed = this.dashed;
        // 记号只在有它的对象上写（线段），旧存档里没有这个字段 = 0
        if (this.mark) dict.mark = this.mark;
        dict.internal = this.internal;
        dict.layer = this.layer || 'result';
        // 标签角度：调过就写进存档（哪怕调回 -45 也视为非默认），撤销 / 重做要能恢复 touched 状态
        if (this.getLabelAngleTouched() || this.getLabelAngle() !== -45) {
            dict.labelAngle = this.getLabelAngle();
            dict.labelAngleTouched = true;
        }
        if (typeof this.labelAngleAuto === 'number') dict.labelAngleAuto = this.labelAngleAuto;
        dict.coordinate = this.coordinate;
        dict.base = {type: this.base.type};
        if (this.base.type !== "none") {
            const basesId = [];
            this.base.figure.forEach((item) => basesId.push(item.getId()));
            dict.base.basesId = basesId;
            dict.base.value = this.base.value;
        }
        dict.drawType = this.drawType;
        return dict;
    }
    
    /**
     * 修改定义图形
     * @param {string} type
     * @param {Object[]} figures
     * @param {number} [value=0] 
     */
    modifyDefine(type, figures, value = 0) {
        this.base.type = type;
        this.base.value = value;
        
        // 删除原基底的上层引用，添加新基底的上层引用
        // （载入时基底可能是 undefined，跳过这类空位，别在接基底的过程中抛错）
        if (this.base.figure) for (const item of this.base.figure) item?.deleteSuperstructure?.(this.id);
        this.base.figure = figures;
        for (const item of figures) item?.addSuperstructure?.(this);
        
        // 更新坐标
        this.updateCoordinate();
    }

    /**
     * 修改绘制类型
     * @param {'line' | 'ray' | 'lineSegment'} drawType
     */
    modifyDrawType(drawType) {
        this.drawType = drawType;
    }

    /**
     * 更新直线两点坐标
     */
    updateCoordinate() {
        this.coordinate = ToolsFunction.updateLineCoordinate(this.base);
    }
}

/**
 * 圆类
 * @class
 */
class Circle extends GeometryElement {
    /**
     * @param {string} objectId
     * this.coordinate = [[x1, y1], [x2, y2]] = [center, point]
     * this.base = {type: string, figure: Object[], value: number = 0}
     * 
     * type: twoPoints, figure: [Point, Point]
     * type: threePoints, figure: [Point, Point, Point]
     */
    constructor(id) {
        super(id);
        this.coordinate;
        this.type = "circle";
        this.base = {type: 'none'};
    }
    
    /**
     * 访问定义图形
     * @returns {Object[]}
     */
    getDefine() {
        return this.base.figure;
    }
    
    /**
     * 返回基底
     */
    getBase() {
        return this.base;
    }
    
    /**
     * 访问坐标
     * @returns {[[x1, y1], [x2, y2]]}
     */
    getCoordinate() {
        return this.coordinate;
    }
    
    /**
     * 获取字典形式
     * @returns {key: value}
     */
    getDict() {
        const dict = {};
        dict.id = this.id;
        dict.name = this.name;
        dict.type = this.type;
        dict.showName = this.showName;
        dict.superstructureId = Object.keys(this.superstructure);
        dict.visible = this.visible;
        dict.valid = this.valid;
        dict.color = this.color;
        dict.width = this.width;
        dict.dashed = this.dashed;
        dict.internal = this.internal;
        dict.layer = this.layer || 'result';
        // 标签角度：调过就写进存档（哪怕调回 -45 也视为非默认），撤销 / 重做要能恢复 touched 状态
        if (this.getLabelAngleTouched() || this.getLabelAngle() !== -45) {
            dict.labelAngle = this.getLabelAngle();
            dict.labelAngleTouched = true;
        }
        if (typeof this.labelAngleAuto === 'number') dict.labelAngleAuto = this.labelAngleAuto;
        dict.coordinate = this.coordinate;
        dict.base = {type: this.base.type};
        if (this.base.type !== "none") {
            const basesId = [];
            this.base.figure.forEach((item) => basesId.push(item.getId()));
            dict.base.basesId = basesId;
            dict.base.value = this.base.value;
        }
        return dict;
    }
    
    /**
     * 修改定义图形
     * @param {string} type
     * @param {Object[]} figures
     * @param {number} [value=0] 
     */
    modifyDefine(type, figures, value = 0) {
        this.base.type = type;
        this.base.value = value;
        
        // 删除原基底的上层引用，添加新基底的上层引用
        // （载入时基底可能是 undefined，跳过这类空位，别在接基底的过程中抛错）
        if (this.base.figure) for (const item of this.base.figure) item?.deleteSuperstructure?.(this.id);
        this.base.figure = figures;
        // Arc 的第三点可能是 Linepoint[该弧自身,x]。它参与弧段范围，
        // 但圆心和半径只由前两点决定；把它登记回 Arc 会形成 Arc ↔ C 循环。
        const dependencyFigures = type === 'arc' ? figures.slice(0, 2) : figures;
        for (const item of dependencyFigures) item?.addSuperstructure?.(this);
        
        // 更新坐标
        this.updateCoordinate();
    }
    
    /**
     * 更新圆两点坐标
     */
    updateCoordinate() {
        this.coordinate = ToolsFunction.updateCircleCoordinate(this.base);
    }
}

/**
 * 几何对象管理器类
 * @class
 */
/**
 * 当前模式默认的点线径 过程函数
 * 载入 gmt / 存档 / 记录时，那些没带粗细的对象按它上样式。原来各处写死 `1`
 * （= 档位 3「中」），与各模式已经改成的档位 2「较小」不一致 —— 载入出来的图形比新画的粗一档。
 * 以本页的 geometryStyle 为准（index.js / playPage.js 里就是 0.75），拿不到时退回档位 2
 * @param {string} type 'point' | 'line' | 'circle'
 * @returns {number}
 */
function defaultElementWidth(type) {
    const manager = typeof geometryManager !== 'undefined' && geometryManager ? geometryManager : null;
    const style = manager && manager.geometryStyle ? manager.geometryStyle[type] : null;
    if (style && typeof style.width === 'number') return style.width;
    return 0.75;
}

/**
 * 测量数值对象（长度 l / 角度 d / 面积 a）
 * 图形部分（虚线 / 角弧 / 填充）画在最底层，数字画在最顶层，见 canvas.js 的
 * drawMeasurementLayer / drawMeasurementLabels。不进 gmt，只在记录的 metrics= 行里存定义与样式。
 */
class Measurement extends GeometryElement {
    constructor(id, metricType, figures) {
        super(id);
        this.type = 'measurement';
        this.metricType = metricType || 'l';
        this.figures = Array.isArray(figures) ? figures.slice() : [];
        // 样式：标签默认开，角度半径默认最小挡
        this.fontSize = 15;
        this.decimals = 2;
        this.fillOpacity = 0.1;
        // 角弧半径默认第 3 挡（第 1 挡太小，字容易压到弧上）
        this.angleRadiusLevel = 3;
        this.color = '#008000';
        this.showName = true;
        // 默认第 1 档（0.5，最细）：角弧用实线、虚线段用虚线，都按这一档粗细
        this.width = 0.5;
        this.metricGeometry = null;
        this.updateCoordinate();
    }

    getBase() {
        return {type: 'metric', bases: this.figures, figure: this.figures, value: 0};
    }
    getMetricType() { return this.metricType; }
    modifyMetricType(value) { this.metricType = value; }
    getFigures() { return this.figures; }
    modifyFigures(list) { this.figures = Array.isArray(list) ? list.slice() : []; this.updateCoordinate(); }
    getFontSize() { return this.fontSize; }
    modifyFontSize(value) { this.fontSize = Math.max(6, Math.min(72, Number(value) || 15)); }
    getDecimals() { return this.decimals; }
    modifyDecimals(value) { this.decimals = Math.max(0, Math.min(15, Number(value) || 0)); }
    getFillOpacity() { return this.fillOpacity; }
    modifyFillOpacity(value) { this.fillOpacity = Math.max(0, Math.min(1, Number(value))); }
    getAngleRadiusLevel() { return this.angleRadiusLevel; }
    modifyAngleRadiusLevel(value) { this.angleRadiusLevel = Math.max(1, Math.min(5, Number(value) || 1)); }
    getMetricGeometry() { return this.metricGeometry; }

    /** 给命中测试 / 标签定位用的锚点 过程函数 */
    getCoordinate() {
        const shape = this.metricGeometry;
        if (!shape) return null;
        if (shape.label) return [shape.label.x, shape.label.y];
        if (shape.points && shape.points.length) return shape.points[0];
        return null;
    }

    /** 按当前定义图形重算数值与绘制数据；定义失效时自身也失效 过程函数 */
    updateCoordinate() {
        const figures = this.figures.filter(item => item && item.getValid?.() !== false);
        if (!figures.length || figures.length !== this.figures.length) {
            this.metricGeometry = null;
            this.modifyValid(false);
            return;
        }
        const pointOf = item => {
            if (item.getType?.() !== 'point') return null;
            const coord = item.getCoordinate?.();
            if (!Array.isArray(coord) || typeof coord[0] !== 'number' || typeof coord[1] !== 'number') return null;
            return {x: coord[0], y: coord[1]};
        };
        const lineOf = item => {
            if (item.getType?.() !== 'line') return null;
            const coord = item.getCoordinate?.();
            if (!Array.isArray(coord) || !Array.isArray(coord[0]) || !Array.isArray(coord[1])) return null;
            return [{x: coord[0][0], y: coord[0][1]}, {x: coord[1][0], y: coord[1][1]}];
        };
        // 两个方向向量的夹角，统一取 0–180 度
        const angleBetween = (a, b) => Math.atan2(Math.abs(a.x * b.y - a.y * b.x), a.x * b.x + a.y * b.y) * 180 / Math.PI;
        // 角平分线单位向量：数值写在弧的外侧（与定值角一致）
        const angleBisectorDir = (from, to) => {
            const l1 = Math.hypot(from.x, from.y) || 1;
            const l2 = Math.hypot(to.x, to.y) || 1;
            let x = from.x / l1 + to.x / l2;
            let y = from.y / l1 + to.y / l2;
            const len = Math.hypot(x, y);
            if (len < 1e-9) return {x: -from.y / l1, y: from.x / l1};
            return {x: x / len, y: y / len};
        };
        let shape = null;
        if (this.metricType === 'l') {
            let a = null, b = null;
            if (figures.length === 2) {
                a = pointOf(figures[0]); b = pointOf(figures[1]);
            } else if (figures.length === 1) {
                const line = lineOf(figures[0]);
                if (line) { a = line[0]; b = line[1]; }
            }
            if (a && b) {
                const dx = b.x - a.x, dy = b.y - a.y;
                const len = Math.hypot(dx, dy) || 1;
                shape = {kind: 'length', points: [[a.x, a.y], [b.x, b.y]],
                    label: {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2},
                    // 数值放在线的正方向左侧，与线标签同一口径
                    labelDir: {x: dy / len, y: -dx / len},
                    value: Math.hypot(dx, dy)};
            }
        } else if (this.metricType === 'd') {
            if (figures.length === 3) {
                const p1 = pointOf(figures[0]), vertex = pointOf(figures[1]), p2 = pointOf(figures[2]);
                if (p1 && vertex && p2) {
                    const from = {x: p1.x - vertex.x, y: p1.y - vertex.y};
                    const to = {x: p2.x - vertex.x, y: p2.y - vertex.y};
                    shape = {kind: 'angle', center: vertex, from, to,
                        label: {x: vertex.x, y: vertex.y},
                        labelDir: angleBisectorDir(from, to),
                        value: angleBetween(from, to)};
                }
            } else if (figures.length === 2) {
                const l1 = lineOf(figures[0]), l2 = lineOf(figures[1]);
                if (l1 && l2) {
                    const result = ToolsFunction.lineIntersection(l1[0], l1[1], l2[0], l2[1]);
                    if (result.flag) {
                        const from = {x: l1[1].x - l1[0].x, y: l1[1].y - l1[0].y};
                        const to = {x: l2[1].x - l2[0].x, y: l2[1].y - l2[0].y};
                        shape = {kind: 'angle', center: result.value, from, to,
                            label: {x: result.value.x, y: result.value.y},
                            labelDir: angleBisectorDir(from, to),
                            value: angleBetween(from, to)};
                    }
                }
            }
        } else if (this.metricType === 'a') {
            const points = figures.map(pointOf);
            if (points.length >= 3 && points.every(Boolean)) {
                let crossSum = 0, cx = 0, cy = 0;
                for (let i = 0; i < points.length; i++) {
                    const p = points[i], q = points[(i + 1) % points.length];
                    const cross = p.x * q.y - q.x * p.y;
                    crossSum += cross;
                    cx += (p.x + q.x) * cross;
                    cy += (p.y + q.y) * cross;
                }
                // 形心（面积加权）；退化时用顶点平均兜底，不让中心跑到无穷远
                const center = Math.abs(crossSum) > 1e-12
                    ? {x: cx / (3 * crossSum), y: cy / (3 * crossSum)}
                    : {x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
                       y: points.reduce((sum, p) => sum + p.y, 0) / points.length};
                shape = {kind: 'area', points: points.map(p => [p.x, p.y]), center, label: center,
                    value: Math.abs(crossSum) / 2};
            }
        }
        this.metricGeometry = shape;
        this.modifyValid(!!shape);
    }

    getDict() {
        return {
            id: this.id, name: this.name, type: this.type,
            metricType: this.metricType,
            fontSize: this.fontSize, decimals: this.decimals,
            fillOpacity: this.fillOpacity, angleRadiusLevel: this.angleRadiusLevel,
            showName: this.showName, visible: this.visible, valid: this.valid,
            color: this.color, width: this.width, dashed: this.dashed, mark: this.mark,
            internal: this.internal, layer: this.layer || 'result',
            base: {type: 'metric', basesId: this.figures.map(item => item.getId())},
        };
    }
}

class GeometryElementManager {
    #objects;
    /**
     * 数据格式
     * this.repository = {id: Object}
     * this.counter = {type: number}
     * this.choice = {tool: {key: {type: string, quote: string, create: Object}}}
     * this.transfrom = {x: number, y: number, scale: number}
     */
    constructor() {
        this.repository = new Object();
        // 对象身份集合，与 repository 同步维护：addObject 的「同一对象已存在」幂等判断
        // 原来用 Object.values(repository).includes(object)（每次 O(N)、整张图导入 O(N²)），
        // 用 Set 查一次就是 O(1)，判重口径完全一致（对象引用相等）
        this.#objects = new Set();
        // 命中测试 near() 的轻量缓存：几何 / 视图 / 工具变了就失效，
        // 同一次 pointermove 里多处（吸附、悬停、预览、标记）用相同参数查 near 只算一次
        this.nearVersion = 0;
        // 同一次 pointermove 会在 2~3 个坐标 × 2 种 gridReach 间交替查 near，单槽缓存会互相顶掉；
        // 保留最近几档排序候选即可让这些查询全部命中
        this._nearCache = new Map();
        this._orderMap = null;
        this._orderVersion = -1;
        this._typeBuckets = null;
        this.counter = {"total": 0};
        this.choice = new Object();
        // 上一次作图没有产生任何新图形：图形画布上已经有了（loadTool 里置位），
        // 或交点工具没标出交点（两图形不相交 / 候选全在范围外 / 相交处已经有点了，见 createIntersection）。
        // storage 监听取走它，跳过撤销历史与步数（L / E）
        this.duplicatedFlag = false;
        this.transform = {x: 0, y: 0, scale: 1};
        this.geometryStyle = {point: {colorChoice: "auto", color: "#191919"}, 
            line: {colorChoice: "auto", color: "#191919", dashed: false, mark: 0}, 
            circle: {colorChoice: "auto", color: "#191919", dashed: false}
        };
        this.geometryElementLists = {
            hidden: new Set(),
            initial: new Set(),
            named: new Set(),
            name: new Set(),
            movepoints: new Set(),
            result: new Set(),
            resultShown: new Set(),
            explore: new Set(),
        };
    }
    
    /**
     * 访问总计
     * @returns {number} 几何对象数量总计
     */
    getObjectTotal() {
        return this.counter["total"];
    }
    
    /**
     * 访问类型总计
     * @param {string} objectType 指定类型
     * @returns {number} 指定类型几何对象数量总计
     */
    getTypeCount(objectType) {
        return this.counter[objectType];
    }
    
    /**
     * 类型计数增加 私有方法
     * @param {string} objectType 指定类型
     */
    #counterAdd(objectType) {
        this.counter["total"]++;
        if (!this.counter.hasOwnProperty(objectType)) {
            this.counter[objectType] = 1;
        }else{
            this.counter[objectType]++;
        }
    }
    
    /**
     * 类型计数减少 私有方法
     * @param {string} objectType 指定类型
     */
    #counterDelete(objectType) {
        if (!this.counter.hasOwnProperty(objectType)) return;
        
        this.counter["total"] -= 1;
        const typeNum = this.counter[objectType];
        if (typeNum === 1) {
            Reflect.deleteProperty(this.counter, objectType);
        }else{
            this.counter[objectType] -= 1;
        }
    }
    
    /**
     * 从ID获取对象
     * @param {string} id
     * @returns {Object} 指定对象
     */
    get(id) {
        let object;
        object = this.repository[id];
        return object;
    }
    
    /**
     * 以类型返回所有对象
     * Object()
     * @param {string} currentTool 当前工具
     * @returns {{exceptPoints: Object[], exceptPointsCache: Object[], points: Object[], pointsCache: [], choice: Object[]}}
     */
    getAllByType(currentTool = "none") {
        const dict = new Object();
        const points = new Array();
        const exceptPoints = new Array();
        const resultPoints = new Array();
        const pointsCache = new Array();
        const exceptPointsCache = new Array();
        const resultexceptPoints = new Array();
        const choice = new Array();
        
        // 画在最上面的一层：所求判定 / 所求显示 / 探索显示的图形。
        // 关卡作出解后，这些金色图形要压在玩家自己画的图形之上，否则会被盖住看不清。
        // 原实现对每个对象循环 1..20 拼 key 再查表（每帧 × 对象数）；这里在开头把所有
        // 存在的 result* / resultShown* / explore 名单一次性汇总成一个 Set，每个对象 O(1) 命中。
        // 识别口径与原实现严格一致：key 为 result / result2..result20、resultShown / resultShown2..resultShown20、explore
        const resultLayerIds = new Set();
        for (const key in geometryElementLists) {
            if (key === 'explore' || key === 'result' || key === 'resultShown'
                || /^result\d+$/.test(key) || /^resultShown\d+$/.test(key)) {
                const set = geometryElementLists[key];
                if (set && typeof set.forEach === 'function') set.forEach(id => resultLayerIds.add(id));
            }
        }
        const isOnResultLayer = id => resultLayerIds.has(id);
        // 实有对象
        let list = Object.values(this.repository);
        list.forEach((element) => {
            const type = element.getType();
            // 测量对象由 canvas.js 的两个独立 pass 绘制（图形最底 / 数字最顶），不进普通绘制分组
            if (type === "measurement") return;
            if (type === "point") {
                const id = element.getId();
                if (isOnResultLayer(id)) {
                    resultPoints.push(element);
                }else{
                    points.push(element);
                }
            }else{
                const id = element.getId();
                if (isOnResultLayer(id)) {
                    resultexceptPoints.push(element);
                }else{
                    exceptPoints.push(element);
                }
            }
        });
        
        if (Object.keys(this.choice).includes(currentTool)) {
            const list = Object.values(this.choice[currentTool]);
            list.forEach((item) => {
                if (item.type === "create") {
                    const type = item.create.getType();
                    if (type === "point") {
                        pointsCache.push(item.create);
                    }else{
                        exceptPointsCache.push(item.create);
                    }
                }else{
                    const element = this.get(item.quote);
                    choice.push(element);
                }
            });
        }
        
        dict['exceptPoints'] = exceptPoints;
        dict['exceptPointsCache'] = exceptPointsCache;
        dict['points'] = points;
        dict['pointsCache'] = pointsCache;
        dict['resultPoints'] = resultPoints;
        dict['resultexceptPoints'] = resultexceptPoints;
        dict["choice"] = choice;
        
        return dict;
    }
    
    /**
     * 以顺序返回所有实在对象
     * Array()
     * @returns {Object[]}
     */
    getAllByOrder() {
        return Object.values(this.repository);
    }
    
    /**
     * 按当前配色方案给对象上样式色 过程函数
     * auto：线上点红、构造点灰；autoPlayMode：自由点（坐标点）深红、线上点红，构造点与线圆灰
     * 注意它依赖 base.type，所以反序列化时要等基础图元接好再调一次，否则点会被当成自由点全涂红
     * @param {Object} object
     */
    applyAutoStyle(object) {
        const type = object.getType();
        if (type === "point") {
            const choice = this.geometryStyle.point.colorChoice;
            const baseType = object.getBase?.().type;
            if (choice === "auto") {
                if (baseType === "online") {
                    object.modifyColor("#ff0000");
                }else if (baseType === "intersection" || baseType === "middlePoint" || baseType === "center" || baseType === "polarPoint") {
                    object.modifyColor("#808080");
                }
                // 默认显示标签，可在「配置点样式」中关闭
                object.modifyShowName(this.geometryStyle.point.showName !== false);
            }else if (choice === "autoPlayMode") {
                // 非自由画板模式（关卡游玩 / 求解）下，完全由坐标定义的自由点用深红，
                // 线上点（online）仍用纯红；构造点（交点 / 中点 / 圆心）灰
                if (baseType === "none") {
                    object.modifyColor("#b30000");
                }else if (baseType === "online") {
                    object.modifyColor("#ff0000");
                }else if (baseType === "intersection" || baseType === "middlePoint" || baseType === "center" || baseType === "polarPoint") {
                    object.modifyColor("#808080");
                }
            }
        }else if (type === "line") {
            if (this.geometryStyle.line.colorChoice === "autoPlayMode") object.modifyColor("#808080");
        }else if (type === "circle") {
            if (this.geometryStyle.circle.colorChoice === "autoPlayMode") object.modifyColor("#808080");
        }
    }

    /**
     * 添加对象
     * @param {Object} object
     */
    addObject(object) {
        // 对象信息
        let id = object.getId();
        const type = object.getType();
        // 同一个对象已经在仓库里：重复 addObject 直接跳过（幂等）。
        // 复用为弧第三点等场景会对同一个点二次 addObject，若顺着下面的 id 查重走，
        // 会把对象改名再插入一份 —— 仓库里出现同 id 的两份，快照也跟着重复，
        // 撤销恢复时第二份又被改名，凭空多出一个点。
        if (this.#objects.has(object)) return;

        // 新对象的归属层默认跟随当前管理器；关卡自带的对象随后由 syncElementLayers 改成 'both'
        if (!object.layer) object.layer = this.layer || 'result';

        // id查重（不同对象占了同一个 id 才改名）：repository 是普通对象，hasOwnProperty 即 O(1)
        if (Object.prototype.hasOwnProperty.call(this.repository, id)) {
            // 存在重复id，需要变更（按它自己的类型接着往下取名：线段就是 S 开头那种）
            id = type === "point" ? this.getId("point")
                : this.getId(type, "none", object.getDrawType ? object.getDrawType() : null);
            object.modifyId(id);
            object.modifyName(id);
        }
        
        // 改变样式
        this.applyAutoStyle(object);
        
        // 添加对象
        this.repository[id] = object;
        this.#objects.add(object);
        this.#invalidateNearCache();
        // 增加计数器
        this.#counterAdd(type);
        // 后置修补依赖链：对象在**工具缓存**里造出来时就已经登记过一次（模板里紧跟 createPoint 的那两句），
        // 而那时它的名字可能还是临时的 —— createPoint 取名只看得到仓库（createPoint 调 getId 时没带工具名），
        // 同一个「半成品」里第二次取点会拿到与第一次相同的名字，于是按 id 为键的 superstructure
        // 会把前一个对象的登记**覆盖**掉；名字随后在 addObject 的查重里才改成正式的（E、F…）。
        // 表现就是「拖动时某个派生点卡住不动，撤回一次（按快照重建依赖链）后又好了」。
        // 这里用**最终 id** 再登记一次：既补回被覆盖的那条，也保证键与对象一致（幂等，重复登记无害）
        const base = typeof object.getBase === 'function' ? object.getBase() : null;
        if (base) {
            const figures = base.type === 'arc' && Array.isArray(base.figure)
                ? base.figure.slice(0, 2)
                : base.figure;
            [base.bases, figures].filter(Array.isArray).flat().forEach(parent => {
                const selfArcReference = (base.type === 'online' || base.type === 'intersection')
                    && parent?.getType?.() === 'circle'
                    && parent.getBase?.()?.type === 'arc';
                if (selfArcReference) return;
                if (parent && typeof parent.addSuperstructure === 'function') parent.addSuperstructure(object);
            });
        }
    }
    
    /**
     * 删除对象
     * @param {string} objectId 指定ID
     */
    deleteObject(objectId) {
        // 网格当作一整块、不能删：要撤掉网格请用「撤销」（那是生成网格那一步）。
        // 生成 / 改大小时由 board-tools 临时放行（window.gridAllowDelete）
        if (!window.gridAllowDelete && typeof window.isGridObjectId === 'function' && window.isGridObjectId(objectId)) return;
        let deleteList = new Array();
        let visitedList = new Array();
        deleteList.unshift(objectId);
        visitedList.push(objectId);

        while (deleteList.length) {
            // 取
            const currentElementId = deleteList.pop();
            const currentElement = this.get(currentElementId);
            if (!currentElement) continue;
            const objectType = currentElement.getType();

            // 生成
            const superstructures = currentElement.getSuperstructure();
            for (const element of superstructures) {
                const id = element.getId();
                if (!visitedList.includes(id)) {
                    visitedList.push(id);
                    deleteList.unshift(id);
                }
            }

            // 删除
            delete this.repository[currentElementId];
            this.#objects.delete(currentElement);
            this.#invalidateNearCache();
            // 删除缓存
            for (const tool of Object.keys(this.choice)) {
                this.deleteToolQuote(tool, currentElementId);
            }
            // 删除其基底的上层引用
            // 一律把基底表里能取到的都撤一遍：点的基底不止「线上点 / 交点」两种
            //（中点 / 圆心 / 无穷远点 / 极点也登记过，见 Point.modifyBase），
            // 而且残缺快照里基底可能是 undefined —— 那种一律跳过，别在删除过程中抛错
            if (objectType === "point") {
                const bases = currentElement.getBase().bases || [];
                bases.forEach(item => item?.deleteSuperstructure?.(currentElementId));
            }else if (objectType === "line" || objectType === "circle") {
                const defines = currentElement.getDefine();
                (defines || []).forEach((item) => item?.deleteSuperstructure?.(currentElementId));
            }else if (objectType === "measurement") {
                // 测量对象在 addObject 里按 base.figure 登记到了定义图形的上层表，
                // 删除时也要撤掉，否则定义点上残留指向已删测量对象的死引用
                const figures = currentElement.getFigures?.() || [];
                figures.forEach((item) => item?.deleteSuperstructure?.(currentElementId));
            }
            // 减少计数器
            this.#counterDelete(objectType);
        }
    }
    
    /**
     * 查询存在性
     * @param {string} id 指定ID
     * @return {boolean}
     */
    ifIdIn(id) {
        return Object.prototype.hasOwnProperty.call(this.repository, id);
    }
    
    /**
     * 查询缓存存在性
     * @param {string} tool
     * @param {string} id
     * @return {boolean}
     */
    ifIdInCache(tool, id) {
        // 检查存在性
        if (!Object.keys(this.choice).includes(tool)) return false;
        
        for (const item of Object.values(this.choice[tool])) {
            if (item.type === "quote") {
                if (item.quote === id) return true;
            }else{
                const itemId = item.create.getId();
                if (itemId === id) return true;
            }
        }
        
        return false;
    }
    
    /**
     * 删除所有对象
     */
    deleteAll() {
        this.repository = new Object();
        this.#objects = new Set();
        this.#invalidateNearCache();
        this.counter = {"total": 0};
        this.choice = new Object();
    }
    
    /**
     * 清空指定工具的所有缓存对象
     * @param {string} tool
     */
    deleteTool(tool) {
        // 检查存在性
        if (!Object.keys(this.choice).includes(tool)) return;
        delete this.choice[tool];
    }

    /**
     * 查询工具缓存存在性
     * @param {string} tool
     * @returns {boolean}
     */
    ifToolInCache(tool) {
        return Object.keys(this.choice).includes(tool);
    }
    
    /**
     * 查询工具键缓存存在性
     * @param {string} tool
     * @param {string} key
     * @returns {boolean}
     */
    ifToolKeyInCache(tool, key) {
        if (Object.keys(this.choice).includes(tool)) {
            return Object.keys(this.choice[tool]).includes(key);
        }else{
            return false;
        }
        
    }
    
    /**
     * 添加缓存对象
     * 可以存已有对象的ID，用于工具选择已有点，避免对象不一致
     * @param {string} tool
     * @param {string} key
     * @param {string} type
     * @param {any} value 
     */
    addToolObject(tool, key, type, value) {
        // 如果没有创建缓存空间，就创一个
        if (!Object.keys(this.choice).includes(tool)) {
            this.choice[tool] = new Object;
        }

        // 添加缓存
        if (type === 'quote') {
            const tmp = {type: 'quote', quote: value, create: null};
            this.choice[tool][key] = tmp;
        }else if (type === 'create'){
            const point = this.createPoint(value[0], value[1]);
            if (this.ifIdInCache(tool, point.getId())) {
                const id = this.getId("point", tool);
                point.modifyId(id);
                point.modifyName(id);
            }
            const tmp = {type: 'create', quote: null, create: point};
            this.choice[tool][key] = tmp;
        }else if (type === 'append'){
            if (this.ifIdInCache(tool, value.getId())) {
                let id;
                id = value.getType() === "point" ? this.getId("point", tool)
                    : this.getId(value.getType(), tool, value.getDrawType ? value.getDrawType() : null);
                value.modifyId(id);
                value.modifyName(id);
            }
            // 顺手点出来的点（自由点 / 线上的点）在这一刻就按自动配色上色：
            // 工厂建点时先涂了灰，原本要等构造完成、进仓库时 addObject 才重新上色 ——
            // 那样「点下去是灰的、画完才变红」，与鼠标刚落下的直觉不符（交点等构造点仍是灰，不受影响）
            if (value.getType() === "point") this.applyAutoStyle(value);
            const tmp = {type: 'create', quote: null, create: value};
            this.choice[tool][key] = tmp;
        }
    }

    /**
     * 修改可变缓存对象
     * @param {string} tool
     * @param {string} key
     * @param {string} type
     * @param {any} value 
     */
    modifyToolObject(tool, key, type, value) {
        // 如果没有创建缓存空间，就创一个
        if (!Object.keys(this.choice).includes(tool)) {
            this.choice[tool] = new Object;
        }

        // 修改
        if (type === 'quote') {
            this.choice[tool][key]["type"] = "quote";
            this.choice[tool][key]["quote"] = value;
        }else if (type === 'create'){
            if (this.choice[tool][key].create) {
                const point = this.choice[tool][key]['create'];
                point.modifyCoordinate(value[0], value[1]);
            }else{
                // 没有就创建
                const point = this.createPoint(value[0], value[1]);
                if (this.ifIdInCache(tool, point.getId())) {
                    const id = this.getId("point", tool);
                    point.modifyId(id);
                    point.modifyName(id);
                }
                this.choice[tool][key].create = point;
            }
            this.choice[tool][key].type = "create";
        }
    }
    
    /**
     * 返回指定工具的指定对象
     * @param {string} tool
     * @param {string} key
     * @return {Object | null}
     */
    getToolKey(tool, key) {
        // 检查存在性
        if (!Object.keys(this.choice).includes(tool)) return null;
        if (!Object.keys(this.choice[tool]).includes(key)) return null;
        
        // 转换实体对象
        let object;
        if (this.choice[tool][key]["type"] === "quote") {
            object = this.get(this.choice[tool][key]["quote"]);
        }else if (this.choice[tool][key]["type"] === "create") {
            object = this.choice[tool][key]["create"];
        }else{
            return null;
        }
        return object;
    }
    
    /**
     * 删除对象引用
     * @param {string} tool
     * @param {string} id
     */
    deleteToolQuote(tool, id) {
        // 检查存在性
        if (!Object.keys(this.choice).includes(tool)) return;

        // 删除
        let key;
        for (const [index, item] of Object.entries(this.choice[tool])) {
            if (item.type === "quote") {
                if (item.quote === id) {
                    key = index;
                    break;
                }
            }
        }
        if (key) delete this.choice[tool][key];
    }
    
    /**
     * 删除对象指定键
     * @param {string} tool
     * @param {string} key
     */
    deleteToolKey(tool, key) {
        // 检查存在性
        if (!Object.keys(this.choice).includes(tool)) return;
        if (!Object.keys(this.choice[tool]).includes(key)) return;
        // 删除
        delete this.choice[tool][key];
    }
    
    /**
     * 画布上是否已经有同一个图形 过程函数
     * 判定只看图形本身、不看它是怎么作出来的：过 a 上一点作 a 的平行线，作出的还是 a；
     * 以 A 为圆心、AB 为半径作的圆，也等于画布上已经有的那个圆。
     * 只比线与圆（点的重复交给「引用已有点」那套），只看可见、有效的图形
     * @param {Object} element
     * @returns {Object|null} 画布上那个同一个图形
     */
    findSameElement(element) {
        if (!element || typeof element.getType !== 'function') return null;
        // 弧段以整圆作为 GMT / 几何基础回退，但它本身不是整圆。
        // 因此不能拿弧段（或工具生成的内部辅助圆）与画布上的整圆做相同图形判定，
        // 否则会阻止在已有圆上创建圆弧。
        if (element.getInternal?.()) return null;
        const baseType = element.getBase?.()?.type;
        if (['semicircle', 'arc', 'arc3'].includes(baseType)) return null;
        const type = element.getType();
        if (type !== 'line' && type !== 'circle' && type !== 'point') return null;
        if (typeof element.updateCoordinate === 'function') element.updateCoordinate();
        // 点：与画布上**同位置**的可见有效点算重复（中点 / 圆心 / 极点这类输出点是点时，
        // loadTool 的预检靠这一条把「图形已经有了」的整笔作图作废）。
        // 用精确坐标比较（与 pointEquative 同口径），吸附范围内有点不算重复。
        if (type === 'point') {
            const coord = element.getCoordinate?.();
            if (!Array.isArray(coord) || !Number.isFinite(coord[0]) || !Number.isFinite(coord[1])) return null;
            return this.pointAtCoordinate(coord[0], coord[1]);
        }
        for (const other of Object.values(this.repository)) {
            if (!other || other === element) continue;
            if (other.getType() !== type) continue;
            if (!other.getValid() || !other.getVisible()) continue;
            // 已有的「弧（半圆 / 三点弧）」不能当成整圆来比：它虽是 Circle 实例，但底层是弧，
            // 否则在已有弧上再作整圆会被误判为「同一个圆」而作不出（与上面针对 element 的排除同一口径）
            if (other.getInternal?.()) continue;
            const otherBaseType = other.getBase?.()?.type;
            if (['semicircle', 'arc', 'arc3'].includes(otherBaseType)) continue;
            if (type === 'line') {
                if (ToolsFunction.sameLineElement(element, other)) return other;
            }else if (ToolsFunction.sameCircleElement(element, other)) {
                return other;
            }
        }
        return null;
    }

    /**
     * 画布上位于该坐标的可见有效点 过程函数
     * 精确比较（与 pointEquative 的 1e-10 同口径）：只有真正重合才算，吸附范围内的近点不算。
     * 隐藏点 / 内部点 / 失效点都不算 —— 它们不是「玩家已经作出的图形」。
     * @param {number} x
     * @param {number} y
     * @returns {Object|null} 那个点对象
     */
    pointAtCoordinate(x, y) {
        for (const item of Object.values(this.repository)) {
            if (!item || item.getType() !== 'point') continue;
            if (!item.getValid() || !item.getVisible()) continue;
            if (item.getInternal?.()) continue;
            const coord = item.getCoordinate?.();
            if (!Array.isArray(coord) || !Number.isFinite(coord[0]) || !Number.isFinite(coord[1])) continue;
            if (Math.abs(coord[0] - x) <= 1e-10 && Math.abs(coord[1] - y) <= 1e-10) return item;
        }
        return null;
    }

    /**
     * 取走「上一次作图没有产生新图形」的标记 过程函数
     * 两种来源：落图形前先问一遍画布上有没有同一个图形（有就把这次作图整个作废）；
     * 或交点工具选完两个图形后没标出任何交点。
     * storage 监听靠这个标记跳过撤销历史与步数（L/E）计数
     * @returns {boolean}
     */
    takeDuplicatedFlag() {
        const flag = this.duplicatedFlag === true;
        this.duplicatedFlag = false;
        return flag;
    }

    /**
     * 保存指定工具的所有缓存对象
     * @param {string} tool
     */
    loadTool(tool) {
        // 检查存在性
        if (!Object.keys(this.choice).includes(tool)) return;
        
        const elements = Object.values(this.choice[tool]);
        // 预检：这次要作出的图形画布上已经有了 → 整次作图作废（半成品点也不落）
        if (elements.some(element => element.type === 'create' && this.findSameElement(element.create))) {
            this.duplicatedFlag = true;
            this.deleteTool(tool);
            return;
        }
        
        // 保存
        for (const element of elements) {
            // 缓存对象为ID形式，说明是引用已存在的对象，跳过
            if (element.type === 'create') {
                // 「谁依赖谁」由 Point.modifyBase / Line·Circle.modifyDefine 自己登记，这里只把对象收进仓库
                this.addObject(element.create);
            }
        }
        
        // 删除
        this.deleteTool(tool);
    }
    
    /**
     * 删除所有缓存对象
     */
    deleteAllCache() {
        this.choice = new Object();
    }
    
    /**
     * 光标附近最近的交点
     * 做法与「取最近的 2 个图形再求交」不同：先把光标附近的线与圆全部取出来两两求交，
     * 再挑离光标最近的那个候选。后者会因为「最近的 2 个图形」不一定是光标下相交的那一对，
     * 而取到它们在很远处的交点（光标下明明有交点却标不出来），前者不会。
     * @param {number} x
     * @param {number} y
     * @param {number} [tolerance] 允许的距离（画布坐标，默认与 near 的吸附范围一致）
     * @returns {{x: number, y: number, element1: Object, element2: Object, index: number, distance: number}|null}
     */
    nearestIntersection(x, y, tolerance) {
        const limit = tolerance || 10 / this.transform.scale;
        // 附近的线与圆（near 只在吸附范围内返回，最多取 12 个，够覆盖实际叠图）。
        // 这里按原范围认网格线：格线与格线的交点是格点，网格题里要照 10px 吸附（gridReach: 1），
        // 不受 near 对网格收紧的那一半影响
        const ids = this.near([x, y], ["line", "circle"], 12, [], {gridReach: 1});
        let best = null;
        for (let i = 0; i < ids.length; i++) {
            for (let j = i + 1; j < ids.length; j++) {
                const element1 = this.get(ids[i]);
                const element2 = this.get(ids[j]);
                if (!element1 || !element2) continue;
                ToolsFunction.intersectionCandidates(element1, element2).forEach(candidate => {
                    // 线段 / 射线之外的交点不算
                    if (!ToolsFunction.pointInElementRange(candidate.x, candidate.y, element1)) return;
                    if (!ToolsFunction.pointInElementRange(candidate.x, candidate.y, element2)) return;
                    const distance = Math.hypot(candidate.x - x, candidate.y - y);
                    if (distance > limit) return;
                    if (!best || distance < best.distance) {
                        best = {
                            x: candidate.x,
                            y: candidate.y,
                            element1: element1,
                            element2: element2,
                            index: candidate.index,
                            distance: distance,
                        };
                    }
                });
            }
        }
        return best;
    }

    /**
     * 根据坐标返回附近对象
     * @param {[number, number]} coord xy坐标
     * @param {string[]} types 类型表单
     * @param {number} maxQuote 最大取数
     * @param {string[]} ignore 以id忽略表单
     * @param {{gridReach?: number}} [options] gridReach：网格对象的吸附范围倍数（默认 0.5）
     * @return {string[]} id表单
     */
    /** 命中测试缓存失效：任何增删 / 坐标 / 显隐 / 有效性变化都要调它 */
    #invalidateNearCache() {
        this.nearVersion++;
        this._nearCache.clear();
        this._orderMap = null;
        this._typeBuckets = null;
    }
    invalidateNearCache() { this.#invalidateNearCache(); }

    near(coord, types, maxQuote = 1, ignore = [], options = {}) {
        // 同一坐标下，一次 pointermove 里的多次查询只换了 types / maxQuote / ignore；
        // 排序键（group / distance / segmentLength / rank / order）都是元素自身属性、与 types 无关，
        // 所以只需对全类型算一份排序候选，之后按参数过滤派生，结果与逐次全扫严格一致。
        const gridReachOf = typeof options.gridReach === 'number' ? options.gridReach : 0.5;
        const movepointsSig = typeof tool !== 'undefined' && tool === 'move'
            && typeof geometryElementLists !== 'undefined' && geometryElementLists.movepoints
            ? [...geometryElementLists.movepoints].join(',') : '';
        // 坐标按 ~0.15 屏幕像素量化后再做缓存键：同一次 pointermove 中多处查询的
        // 逻辑坐标只差几分之一像素（吸附/取整带来的浮点尾差），按精确浮点作键会每次都漏掉缓存、
        // 各全扫一遍几万个对象；0.15px 远小于 10px 的吸附容差，命中结果没有可见差别
        const qStep = (10 / this.transform.scale) / 64;
        const qx = Math.round(coord[0] / qStep);
        const qy = Math.round(coord[1] / qStep);
        const nearKey = [qx, qy, gridReachOf, this.transform.scale,
            this.nearVersion, typeof tool !== 'undefined' ? tool : '', movepointsSig].join('\x1f');
        const cached = this._nearCache.get(nearKey);
        if (cached) {
            const derived = [];
            for (let i = 0; i < cached.length && derived.length < maxQuote; i++) {
                const item = cached[i];
                if (!types.includes(item.type) || ignore.includes(item.id)) continue;
                derived.push(item.id);
            }
            return derived;
        }
        const minDistance = 10 / this.transform.scale;
        // 网格是背景、又是一大片铺满画布的图形：它的吸附范围比普通图形收紧一半 ——
        // 离格线还差十几像素的点击不该被格线抢走（按原范围认格点交点时由调用方传 gridReach: 1）
        const gridReach = typeof options.gridReach === 'number' ? options.gridReach : 0.5;
        const isGridElement = element => typeof window.isGridObjectId === 'function'
            && window.isGridObjectId(element.getId());
        // 移动模式下 movepoints 整体置顶；非点 movepoints（可拖的垂线 / 圆规圆等）还要
        // 把它真正拖动时依赖的自由点也置顶，否则点到那条线上的手柄时会被线自己抢走（xep14）
        const movableIds = typeof tool !== 'undefined' && tool === 'move'
            && typeof geometryElementLists !== 'undefined' && geometryElementLists.movepoints
            ? [...geometryElementLists.movepoints] : [];
        const movableOnTopIds = new Set(movableIds);
        if (typeof window.moveToolDraggablePointsOf === 'function') {
            movableIds.forEach(id => {
                const element = this.get(id);
                window.moveToolDraggablePointsOf(element)
                    .forEach(point => movableOnTopIds.add(point.getId()));
            });
        }
        const container = new Array();
        const [x, y] = coord;
        const all = Object.values(this.repository);
        // 作图顺序表与按类型分桶只随几何/视图变化重建，
        // 同一次事件里十来次 near 查询不再各扫一遍全部几万个对象并各 filter 三四次
        if (!this._orderMap || this._orderVersion !== this.nearVersion) {
            this._orderMap = new Map(all.map((element, index) => [element, index]));
            const buckets = {point: [], line: [], circle: [], measurement: []};
            for (let i = 0; i < all.length; i++) {
                const type = all[i].getType();
                if (buckets[type]) buckets[type].push(all[i]);
            }
            this._typeBuckets = buckets;
            this._orderVersion = this.nearVersion;
        }
        const order = this._orderMap;
        const buckets = this._typeBuckets;
        /**
         * 选哪个（所有工具共用这一套口径）：
         *   ① **点先于其他图形**：点又小又常常正压在直线 / 圆上（点到线的距离更小），
         *      纯按距离比的话点永远选不中（标记不上、拖不动、擦不掉）；
         *   ② 组内**离光标近的优先**（原来每一档按作图倒序扫、先命中的返回，于是压着圆也可能被
         *      旁边那条线抢走）；
         *   ③ 一样近（含浮点噪声）时才比档位 —— 点里先给能拖动的自由点，线里 线段 → 射线 → 直线，
         *      最后圆；再一样才比作图倒序（后画的先被选到）。
         *   网格是背景：整组排在用户自己画的图形之后（附近确实没有用户图形时才轮到它，照旧可点可改）
         */
        const collect = (elementList, groupOf, rankOf, measure) => {
            elementList.forEach(element => {
                if (element.getInternal?.()) return;
                if (!element.getValid()) return;
                if (!element.getVisible()) return;
                const type = element.getType();
                const id = element.getId();
                const reach = isGridElement(element) ? minDistance * gridReach : minDistance;
                const distance = measure(element, reach);
                if (distance === null || distance === undefined) return;
                // 移动模式下可移动点（及非点可拖图形的底层自由点）置顶：
                // 它们常和玩家在同一位置标出的点 / 交点重合，按「离光标近 + 档位」比会被抢走
                const movableOnTop = movableOnTopIds.has(id);
                const lineCoord = type === 'line' ? element.getCoordinate?.() : null;
                const segmentLength = element.getDrawType?.() === 'lineSegment'
                    && Array.isArray(lineCoord) && Array.isArray(lineCoord[0]) && Array.isArray(lineCoord[1])
                    ? Math.hypot(lineCoord[1][0] - lineCoord[0][0], lineCoord[1][1] - lineCoord[0][1])
                    : null;
                container.push({
                    id: id,
                    type: type,
                    group: movableOnTop ? -1 : (isGridElement(element) ? 2 : groupOf(element)),
                    distance: distance,
                    rank: rankOf(element),
                    segmentLength: segmentLength,
                    order: order.get(element) || 0,
                });
            });
        };
        // 档位只在「一样近」时用：图形上的点（线上 / 圆上 / 中点、圆心等构造点）→ 自由点 → 交点；
        // 同一档仍按作图顺序（后画的先）排，见下面的 order 比较
        const pointRank = element => {
            const type = element.getBase()?.type;
            return type === 'intersection' ? 2 : type === 'none' ? 1 : 0;
        };
        const lineRank = element => {
            const drawType = element.getDrawType();
            return drawType === 'lineSegment' ? 2 : drawType === 'ray' ? 3 : 4;
        };
        // 一律收集全类型（与 types 无关）以便这份排序候选能被同坐标的后续查询复用
        collect(buckets.point, () => 0, pointRank,
            (element, reach) => nearPoint(x, y, element, reach));
        collect(buckets.line, () => 1, lineRank,
            (element, reach) => nearLine(x, y, element, reach));
        // 弧（半圆 / 三点弧）档位比整圆高：与整圆重合、点击距离一样时优先选到弧，方便选中 / 标记
        const circleRank = element => {
            const bt = element.getBase?.()?.type;
            return ['semicircle', 'arc', 'arc3'].includes(bt) ? 4 : 5;
        };
        collect(buckets.circle, () => 1, circleRank,
            (element, reach) => nearCircle(x, y, element, reach));
        // 面积对象内部 distance=0（射线法命中），移动模式下会抢在点 / 线 / 圆前面被选中；
        // 让它排到所有其它对象之后（含网格 2），移动时先选到真正要拖的图形
        const measureGroup = () => (typeof tool !== 'undefined' && tool === 'move' ? 3 : 1);
        collect(buckets.measurement, measureGroup, () => 5,
            (element, reach) => nearMeasurement(x, y, element, reach));
        // 「一样近」按浮点噪声也认：交点上压着的点与那条线，距离算出来可能是 1e-13 与 0 ——
        // 不给一点容差的话，档位（点先于线）就永远轮不到，压在点上也照样选中下面的线
        const sameDistance = (one, two) => Math.abs(one.distance - two.distance) < 1e-6;
        // 同一条线上叠了几条重合线段时，先选最短的那条：原来按作图倒序，
        // 先画的长线段会被后画的短线段永久盖住，短的反而永远选不到
        const segmentOrder = (one, two) => {
            const a = Number.isFinite(one.segmentLength) ? one.segmentLength : Infinity;
            const b = Number.isFinite(two.segmentLength) ? two.segmentLength : Infinity;
            return a === b ? 0 : a - b;
        };
        container.sort((one, two) => one.group - two.group
            || (sameDistance(one, two) ? 0 : one.distance - two.distance)
            || segmentOrder(one, two)
            || one.rank - two.rank
            || two.order - one.order);
        if (this._nearCache.size >= 8) this._nearCache.delete(this._nearCache.keys().next().value);
        this._nearCache.set(nearKey, container);
        const derived = [];
        for (let i = 0; i < container.length && derived.length < maxQuote; i++) {
            const item = container[i];
            if (!types.includes(item.type) || ignore.includes(item.id)) continue;
            derived.push(item.id);
        }
        return derived;
        
        
        // 三个 nearXxx 返回**命中距离**（命中不到返回 null）：near 按距离排序，得拿到这个数。
        // 大图下一次查询要扫几万个对象，这里走纯数值计算，不在循环里分配临时对象/数组
        function nearPoint(x, y, element, minDistance) {
            // 坐标还没算出来（基底残缺 / 无效对象）时就当没命中：一个坏对象不该让整次 near 抛错
            const coord = element.getCoordinate?.();
            if (!Array.isArray(coord) || typeof coord[0] !== 'number' || typeof coord[1] !== 'number') return null;
            const distance = Math.hypot(x - coord[0], y - coord[1]);
            return distance < minDistance ? distance : null;
        }
        function nearLine(x, y, element, minDistance) {
            const coordList = element.getCoordinate?.();
            // 同上：直线坐标缺失（定义点还没算出来等）时跳过，避免 coordList[0] 抛 TypeError
            if (!Array.isArray(coordList) || !Array.isArray(coordList[0]) || !Array.isArray(coordList[1])) return null;
            const pointX1 = coordList[0][0], pointY1 = coordList[0][1];
            const pointX2 = coordList[1][0], pointY2 = coordList[1][1];
            if (typeof pointX1 !== 'number' || typeof pointY1 !== 'number'
                || typeof pointX2 !== 'number' || typeof pointY2 !== 'number') return null;
            const dx = pointX2 - pointX1;
            const dy = pointY2 - pointY1;
            const lengthSquared = dx * dx + dy * dy;
            // 与 ToolsFunction.pointToLineDistance 同一口径（重合点 / 数值非法时不命中）
            if (!(Math.abs(lengthSquared) >= 1e-10)) return null;
            const distance = Math.abs(dx * (pointY1 - y) - dy * (pointX1 - x)) / Math.sqrt(lengthSquared);
            if (!(distance >= 0) || distance >= minDistance) return null;

            // 线段 / 射线只在自己那一段上算命中：点在延长线上时留给同一条直线去命中，
            // 否则点直线（线段之外的部分）会被线段 / 射线抢走
            const drawType = element.getDrawType();
            if (drawType === 'lineSegment' || drawType === 'ray') {
                if (lengthSquared > 1e-10) {
                    // 命中点在 p1→p2 方向上的投影比例，端点多留一点容差，贴着端点也能选中
                    const t = ((x - pointX1) * dx + (y - pointY1) * dy) / lengthSquared;
                    const slack = minDistance / Math.sqrt(lengthSquared);
                    const outside = drawType === 'lineSegment' ? (t < -slack || t > 1 + slack) : t < -slack;
                    if (outside) return null;
                }
            }
            return distance;
        }
        function nearMeasurement(x, y, element, minDistance) {
            const shape = element.getMetricGeometry?.();
            if (!shape) return null;
            const point = {x, y};
            let best = null;
            const track = distance => {
                if (distance === null || distance === undefined) return;
                if (best === null || distance < best) best = distance;
            };
            const segmentDistance = (a, b) => {
                const dx = b.x - a.x, dy = b.y - a.y;
                const square = dx * dx + dy * dy;
                if (square > 1e-20) {
                    const t = ((x - a.x) * dx + (y - a.y) * dy) / square;
                    // 投影落在线段外时只认端点距离：否则边的延长线上也会命中面积
                    if (t < 0 || t > 1) return Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - b.x, y - b.y));
                }
                const result = ToolsFunction.pointToLineDistance(a, b, point);
                return result.flag ? result.value
                    : Math.min(Math.hypot(x - a.x, y - a.y), Math.hypot(x - b.x, y - b.y));
            };
            if (shape.kind === 'length') {
                const a = {x: shape.points[0][0], y: shape.points[0][1]};
                const b = {x: shape.points[1][0], y: shape.points[1][1]};
                track(segmentDistance(a, b));
                track(Math.hypot(x - shape.label.x, y - shape.label.y));
            } else if (shape.kind === 'angle') {
                // 顶点附近与角弧上都能选中（原来只测顶点，点在弧上选不中）
                const centerDistance = Math.hypot(x - shape.center.x, y - shape.center.y);
                track(centerDistance);
                const level = Math.max(1, Math.min(5, element.getAngleRadiusLevel?.() || 2));
                const radius = metricAngleRadius(level, shape.value) / (transform.scale || 1);
                // 只有真正画出来的那段弧才命中，不能整个等半径圆都能选中
                if (centerDistance > 1e-9 && shape.from && shape.to) {
                    const a1 = Math.atan2(shape.from.y, shape.from.x);
                    const a2 = Math.atan2(shape.to.y, shape.to.x);
                    let delta = a2 - a1;
                    while (delta > Math.PI) delta -= Math.PI * 2;
                    while (delta < -Math.PI) delta += Math.PI * 2;
                    let offset = Math.atan2(y - shape.center.y, x - shape.center.x) - a1;
                    while (offset > Math.PI) offset -= Math.PI * 2;
                    while (offset < -Math.PI) offset += Math.PI * 2;
                    // 容差按弧长换算回角度，端点附近也留一点余量
                    const slack = Math.min(Math.PI, minDistance / Math.max(radius, 1e-9));
                    const onArc = delta >= 0
                        ? offset >= -slack && offset <= delta + slack
                        : offset <= slack && offset >= delta - slack;
                    if (onArc) track(Math.abs(centerDistance - radius));
                }
            } else if (shape.kind === 'area') {
                const vertices = shape.points.map(p => ({x: p[0], y: p[1]}));
                vertices.forEach((a, index) => {
                    const b = vertices[(index + 1) % vertices.length];
                    track(segmentDistance(a, b));
                    track(Math.hypot(x - shape.center.x, y - shape.center.y));
                });
                // 多边形内部也算命中（射线法）
                let inside = false;
                for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
                    const a = vertices[i], b = vertices[j];
                    if ((a.y > y) !== (b.y > y)
                        && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
                }
                if (inside) track(0);
            }
            // 数字本身也要能点中：与绘制共用 canvas.js 的文字布局，
            // 落在文字矩形（留 6px 手抖余量）里时按 0 距离命中，
            // 否则长度数字贴着定义线、角度数字离顶点很远，都会被旁边的图形抢走
            if (typeof measurementLabelLayout === 'function') {
                const selected = typeof isMeasurementSelected === 'function'
                    && isMeasurementSelected(element.getId());
                const layout = measurementLabelLayout(element, selected);
                if (layout) {
                    const sx = transform.x + x * transform.scale;
                    const sy = transform.y + y * transform.scale;
                    const gapX = Math.max(layout.left - sx, 0, sx - layout.right);
                    const gapY = Math.max(layout.top - sy, 0, sy - layout.bottom);
                    const gap = Math.hypot(gapX, gapY);
                    if (gap <= 6) track(gap / (transform.scale || 1));
                }
            }
            return best !== null && best < minDistance ? best : null;
        }
        function nearCircle(x, y, element, minDistance) {
            const coordList = element.getCoordinate?.();
            // 退化 / 无效圆（坐标缺失）当没命中
            if (!Array.isArray(coordList) || !Array.isArray(coordList[0]) || !Array.isArray(coordList[1])) return null;
            const [centerX, centerY] = coordList[0];
            const [pointX, pointY] = coordList[1];
            
            const radius = Math.hypot((centerX - pointX), (centerY - pointY));
            const distance = Math.hypot((centerX - x), (centerY - y));
            // 到**圆周**的距离：在圆里 / 圆外都算
            const offset = Math.abs(distance - radius);
            if (!ToolsFunction.pointInElementRange(centerX + (x - centerX) * radius / Math.max(distance, 1e-20),
                centerY + (y - centerY) * radius / Math.max(distance, 1e-20), element)) return null;
            return offset < minDistance ? offset : null;
        }
    }
    
    /**
     * ID生成器
     * 名字按 gmt 的写法来：点 A..Z / A1..Z1…，直线与射线 s1、s2…，线段 S1、S2…，圆 c1、c2…；
     * 已经占着的名字（画布上的、工具缓存里这次刚作出的）一律跳过去（见 ToolsFunction.nextIdOf）
     * @param {"point" | "line" | "circle" | "other"} type other 是老写法，按直线处理
     * @param {string} tool
     * @param {"line" | "ray" | "lineSegment"} [drawType] 直线的绘制类型（线段要 S 开头的名字）
     * @return {string} ID
     */
    getId(type, tool = "none", drawType = null) {
        // 已经占着的名字：画布上的对象 + **所有**工具缓存里这次刚作出的 —— 只查「本工具」不够：
        // createPoint / createLine 这些工厂是从半成品里取名的（取点时还不知道属于哪个工具），
        // 于是同一个作图里第二次取点会拿到与第一次相同的名字，名字要等 addObject 查重时才改正，
        // 而按 id 为键的依赖链（superstructure）在改正之前就登记好了 —— 表现就是
        // 「拖动时某个派生点卡住不动，撤回一次（按快照重建）后又好了」（见 addObject 里的后置修补）
        // 只构造一个 O(1) 的 has 视图，不重建整张仓库的 Set（导入 / 大作图时每次取 ID 都 O(N) 会累积成 O(N²)）
        const choiceIds = new Set();
        Object.values(this.choice).forEach(entries => {
            Object.values(entries || {}).forEach(item => {
                if (item && item.type === "create" && item.create) choiceIds.add(item.create.getId());
            });
        });
        const taken = {
            has: name => choiceIds.has(name)
                || Object.prototype.hasOwnProperty.call(this.repository, name),
        };
        let kind = "line";
        if (type === "point") kind = "point";
        else if (type === "circle") kind = "circle";
        else if (type === "measurement") kind = "metric";
        else if (drawType === "lineSegment") kind = "segment";
        return ToolsFunction.nextIdOf(kind, taken) || (type === "point" ? "A" : "s1");
    }
    
    /**
     * 点对象工厂
     * @param {number} x
     * @param {number} y
     * @return {Object} 返回点对象
     */
    createPoint(x, y) {
        const id = this.getId("point");
        const pointObject = new Point(id, x, y);
        const style = this.geometryStyle.point;
        if (style.colorChoice === "color") {
            pointObject.modifyColor(style.color);
        }else if (style.colorChoice === "autoPlayMode") {
            pointObject.modifyColor("#808080");
        }
        pointObject.modifyWidth(style.width || defaultElementWidth('point'));
        if (style.showName) pointObject.modifyShowName(true);
        if (typeof style.labelAngle === 'number') pointObject.labelAngle = style.labelAngle;
        return pointObject;
    }
    
    /**
     * 直线对象工厂
     * @param {string} type
     * @param {Object[]} define
     * @param {number} [value=0] 
     * @return {Object} 返回直线对象
     */
    createLine(type, define, value = 0, drawType = null) {
        const id = this.getId("line", "none", drawType);
        const lineObject = new Line(id);
        lineObject.modifyDefine(type, define, value);
        const lineStyle = this.geometryStyle.line;
        if (lineStyle.colorChoice === "color") {
            lineObject.modifyColor(lineStyle.color);
        }else if (lineStyle.colorChoice === "autoPlayMode") {
            lineObject.modifyColor("#808080");
        }
        if (typeof lineStyle.labelAngle === 'number') lineObject.labelAngle = lineStyle.labelAngle;
        return lineObject;
    }
    
    /**
     * 圆对象工厂
     * @param {string} type
     * @param {Object[]} define
     * @param {number} [value=0] 
     * @return {Object} 返回圆对象
     */
    createCircle(type, define, value = 0) {
        const id = this.getId("circle");
        const circleObject = new Circle(id);
        circleObject.modifyDefine(type, define, value);
        const circleStyle = this.geometryStyle.circle;
        if (circleStyle.colorChoice === "color") {
            circleObject.modifyColor(circleStyle.color);
        }else if (circleStyle.colorChoice === "autoPlayMode") {
            circleObject.modifyColor("#808080");
        }
        if (typeof circleStyle.labelAngle === 'number') circleObject.labelAngle = circleStyle.labelAngle;
        return circleObject;
    }

    /**
     * 创建几何元素对接工具
     * @param {string} type 几何元素类型，有'point', 'line', 'circle'
     * @param {string} tool
     * @param {string} key
     */
    createGeometryElementInputTool(type, tool, key, drawType = null) {
        if (type === "point") {
            const id = this.getId("point", tool);
            const pointObject = new Point(id, 0, 0);
            const style = this.geometryStyle.point;
            if (style.colorChoice === "color") {
                pointObject.modifyColor(style.color);
            }else if (style.colorChoice === "autoPlayMode") {
                pointObject.modifyColor("#808080");
            }
            pointObject.modifyWidth(style.width || defaultElementWidth(type));
            if (style.showName) pointObject.modifyShowName(true);
            if (typeof style.labelAngle === 'number') pointObject.labelAngle = style.labelAngle;
            this.addToolObject(tool, key, "append", pointObject);
        }else if (type === "line") {
            // 线段的名字是 S1、S2…，直线 / 射线是 s1、s2…：要看这一笔画的是哪一种
            const id = this.getId("line", tool, drawType);
            const lineObject = new Line(id);
            if (drawType) lineObject.modifyDrawType(drawType);
            const style = this.geometryStyle.line;
            if (style.colorChoice === "color") {
                lineObject.modifyColor(style.color);
            }else if (style.colorChoice === "autoPlayMode") {
                lineObject.modifyColor("#808080");
            }
            lineObject.modifyWidth(style.width || defaultElementWidth(type));
            lineObject.modifyDashed(!!style.dashed);
            // 记号只属于线段（直线 / 射线没有中央记号）
            lineObject.modifyMark(drawType === 'lineSegment' ? (style.mark || 0) : 0);
            if (style.showName) lineObject.modifyShowName(true);
            if (typeof style.labelAngle === 'number') lineObject.labelAngle = style.labelAngle;
            this.addToolObject(tool, key, "append", lineObject);
        }else if (type === "circle") {
            const id = this.getId("circle", tool);
            const circleObject = new Circle(id);
            const style = this.geometryStyle.circle;
            if (style.colorChoice === "color") {
                circleObject.modifyColor(style.color);
            }else if (style.colorChoice === "autoPlayMode") {
                circleObject.modifyColor("#808080");
            }
            circleObject.modifyWidth(style.width || defaultElementWidth(type));
            circleObject.modifyDashed(!!style.dashed);
            if (style.showName) circleObject.modifyShowName(true);
            if (typeof style.labelAngle === 'number') circleObject.labelAngle = style.labelAngle;
            this.addToolObject(tool, key, "append", circleObject);
        }
    }
    
    /**
     * 遍历更新上层建筑
     * @param {Object} element 几何对象 - 可以是点、线、圆
     */
    #updateSuperstructureChain(element) {
        this.invalidateNearCache();
        const queue = new Array();
        const visitedId = new Set(); // 添加对象时验证
        const rangeId = new Set();
        const processedId = new Set();
        const deferredCount = new Map();
        
        // 确定遍历范围，性能优化
        queue.unshift(element);
        while (queue.length) {
            // 取
            const currentElement = queue.pop();
            // 生成
            const superstructures = currentElement.getSuperstructure();
            superstructures.forEach((item) => {
                const id = item.getId();
                if (!rangeId.has(id)) {
                    queue.unshift(item);
                    rangeId.add(id);
                }
            });
        }
        
        // 跳过当前对象的修改
        const superstructures = element.getSuperstructure();
        superstructures.forEach((item) => {
            queue.unshift(item);
            visitedId.add(item.getId());
        });
        while (queue.length) {
            // 取
            const currentElement = queue.pop();
            const currentElementId = currentElement.getId();
            // 修改当前对象
            const type = currentElement.getType();
            if (type === "point") {
                const base = currentElement.getBase();
                // 延迟更新：基底在本次范围内、却还没重算完的点先让位（与线 / 圆同一套守卫）。
                // 交点、线上点、中点、圆心、无穷远点、极点的基底都可能是链条上游，
                // 不排队就会拿旧坐标算出新位置
                if (base.type !== 'none' && Array.isArray(base.bases)) {
                    const basePending = base.bases.some(item => {
                        const id = item && typeof item.getId === 'function' ? item.getId() : null;
                        return !!id && rangeId.has(id) && !processedId.has(id);
                    });
                    if (basePending) {
                        queue.unshift(currentElement);
                        continue;
                    }
                }
                // 更新点坐标和有效性
                if (base.type === 'none') {
                    // 自由点：坐标由调用方（拖动 / 详情面板）直接改写，这里不用管
                }else if (base.type === 'intersection') {
                    const [base1, base2] = base.bases;
                    // 更新
                    let valid1 = false, valid2 = false;
                    
                    const validCoord = ToolsFunction.updateIntersectionCoordinate(base, currentElement);
                    valid1 = validCoord.valid;
                    if (valid1) {
                        const [x, y] = validCoord.coordinate;
                        currentElement.modifyCoordinate(x, y)
                    }
                    if (base1.getValid() && base2.getValid()) valid2 = true;
                    
                    if (valid1 && valid2) {
                        currentElement.modifyValid(true);
                    }else{
                        currentElement.modifyValid(false);
                    }
                }else{
                    // 其余基底（线上点 / 中点 / 圆心 / 无穷远点 / 极点…）统一走 updatePointCoordinate：
                    // 它本来就认全部点基底，不必在这里逐个类型抄一遍 —— 原先只列了四种，
                    // 无穷远点与极点进了链也不重算，于是「一部分图形不随动点更新」
                    const result = ToolsFunction.updatePointCoordinate(base);
                    if (result) {
                        // 基底有一个失效（或算不出来）就整个失效，坐标保留原位，基底恢复后自动回来
                        const basesValid = (base.bases || []).every(item => item.getValid());
                        if (result.type === 'update' && basesValid) {
                            currentElement.modifyCoordinate(result.coordinate[0], result.coordinate[1]);
                            currentElement.modifyValid(true);
                        }else{
                            currentElement.modifyValid(false);
                        }
                    }
                }
            }else if (type === "line" || type === "circle") {
                const define = currentElement.getDefine();
                const defines = currentElement.getBase?.().type === 'arc'
                    ? define.slice(0, 2)
                    : define;
                // 延迟更新
                let delay = false;
                for (const item of defines) {
                    if (!rangeId.has(item.getId())) continue;
                    if (!processedId.has(item.getId())) {
                        delay = true;
                        break;
                    }
                }
                if (delay) {
                    const attempts = (deferredCount.get(currentElementId) || 0) + 1;
                    deferredCount.set(currentElementId, attempts);
                    // A malformed or cyclic dependency must not freeze dragging.
                    // Once every object in the reachable range has been deferred,
                    // process with the latest available coordinates instead.
                    if (attempts <= rangeId.size) {
                        queue.unshift(currentElement);
                        continue;
                    }
                }
                
                // 更新
                let valid = true;
                for (const item of defines) {
                    if (!item.getValid()) {
                        valid = false;
                        break;
                    }
                }
                if (valid) {
                    currentElement.updateCoordinate();
                    // 定义点都有效，但这一条本身可能算不出来（过圆内点作切线、两平行线求交点等）：
                    // updateCoordinate 会把坐标置空。坐标为空还标成有效的话，图形既不画出来、
                    // 判定却仍然按「等价」通过（所求消失后给定里的所求显示还停在金色）
                    const coord = currentElement.getCoordinate?.();
                    const hasCoordinate = Array.isArray(coord) && coord.length >= 2
                        && Array.isArray(coord[0]) && Array.isArray(coord[1])
                        && Number.isFinite(coord[0][0]) && Number.isFinite(coord[0][1])
                        && Number.isFinite(coord[1][0]) && Number.isFinite(coord[1][1]);
                    currentElement.modifyValid(hasCoordinate);
                    // Arc 的终点 C 用 Linepoint[Arc,x] 或 Intersect[Arc,...] 保存参数，
                    // 但不登记 Arc 的反向依赖，否则会形成循环。Arc 更新后在这里主动刷新 C。
                    if (hasCoordinate && currentElement.getBase?.().type === 'arc') {
                        const endpoint = currentElement.getBase().figure?.[2];
                        const endpointBase = endpoint?.getBase?.();
                        if ((endpointBase?.type === 'online' || endpointBase?.type === 'intersection')
                            && endpointBase.bases?.[0] === currentElement) {
                            const result = ToolsFunction.updatePointCoordinate(endpointBase, endpoint);
                            if (result?.type === 'update') {
                                endpoint.modifyCoordinate(result.coordinate[0], result.coordinate[1]);
                                endpoint.modifyValid(true);
                                // Arc 为避免自引用不会把 C 登记为 Arc 的反向依赖，
                                // 但 C 仍可能是后续图形的基底；C 变化后要继续传播到这些图形。
                                this.#updateSuperstructureChain(endpoint);
                            }else if (result?.type === 'invalid') {
                                endpoint.modifyValid(false);
                                this.#updateSuperstructureChain(endpoint);
                            }
                        }
                    }
                }else{
                    currentElement.modifyValid(false);
                }
            }
            // 生成
            const superstructures = currentElement.getSuperstructure();
            superstructures.forEach((item) => {
                const id = item.getId();
                if (!visitedId.has(id)) {
                    queue.unshift(item);
                    visitedId.add(id);
                }
            });
            processedId.add(currentElementId);
        }
        // 测量对象不在普通依赖链里（base 是 metric，不是 point / line / circle），
        // 这里统一重算一次：否则拖动图形后数值和虚线都停在原处
        Object.values(this.repository).forEach(item => {
            if (item && item.getType?.() === 'measurement') item.updateCoordinate?.();
        });
    }
    
    /**
     * 外部重算某个对象坐标后，把依赖它的上层建筑一起刷新 过程函数
     * 载入记录时补 hiddenDefiningId 会直接改交点坐标，走不到 modifyPointCoordinate，
     * 依赖这个交点的线 / 圆若不在这里跟着重算，就会停在拨位前的旧位置。
     * @param {Object} element 几何对象
     */
    refreshSuperstructure(element) {
        if (!element || typeof element.getType !== 'function') return;
        this.#updateSuperstructureChain(element);
    }

    /**
     * 修改点坐标
     * @param {string} id
     * @param {number} x
     * @param {number} y
     */
    modifyPointCoordinate(id, x, y) {
        const point = this.get(id);
        if (point.getType() !== "point") return;
        
        if (point.getBase().type === 'none') {
            point.modifyCoordinate(x, y);
            this.#updateSuperstructureChain(point);
        }else if (point.getBase().type === 'online') {
            const [element] = point.getBase().bases;
            let modifyX = x,
                modifyY = y;
            if (element.getType() === "line") {
                const [point1Coord, point2Coord] = element.getCoordinate();
                const p1 = {x: point1Coord[0], y: point1Coord[1]};
                const p2 = {x: point2Coord[0], y: point2Coord[1]};
                const p3 = {x, y};
                
                // 坐标用「不夹紧的比例」（scalePoint 就是按比例取点的；nearPointOnLine 会把比例夹到
                // [0,1]，角平分线上的点常在这一小段之外，夹紧后就拖不动了），
                // 存进基底的参数用 onlineValueOf 换算成 gmt 约定（角平分线每 100 单位一个参数）。
                // 两者不能混用：拿换算后的参数去 scalePoint，点会直接落到错误位置
                const stepX = p2.x - p1.x;
                const stepY = p2.y - p1.y;
                const stepLengthSquared = stepX * stepX + stepY * stepY;
                if (stepLengthSquared < 1e-20) return;
                const proportion = ((p3.x - p1.x) * stepX + (p3.y - p1.y) * stepY) / stepLengthSquared;
                // 线段 / 射线上的线上点按原版口径夹紧参数，移动模式拖动时只能在范围内移动
                // （见 clampLinepointValue；角平分线 / 垂线等仍用不夹紧比例，否则拖不动）
                const clamped = ToolsFunction.clampLinepointValue(element, proportion);
                const coord = ToolsFunction.scalePoint(p1, p2, clamped);
                modifyX = coord.x;
                modifyY = coord.y;
                // 射线 / 线段夹紧后比例就是 gmt 参数；其它线型（角平分线 / 垂线等）仍按各自口径反解
                const stored = clamped !== proportion ? clamped : ToolsFunction.onlineValueOf(element, p1, p2, p3);
                point.modifyBase("online", [element], stored);
            }else if (element.getType() === "circle") {
                const [point1Coord, point2Coord] = element.getCoordinate();
                const p1 = {x: point1Coord[0], y: point1Coord[1]};
                const p2 = {x: point2Coord[0], y: point2Coord[1]};
                const p3 = {x, y};
                
                const value = ToolsFunction.nearPointOnCircle(p1, p3);
                const coord = ToolsFunction.radianToCoordinate(p1, p2, value);
                modifyX = coord.x;
                modifyY = coord.y;
                point.modifyBase("online", [element], value);
            }
            point.modifyCoordinate(modifyX, modifyY);
            this.#updateSuperstructureChain(point);
        }
    }
    
    /**
     * 存储
     * 就存在工具缓存里 —— 于是保存记录 / 记一步历史这类读操作会把选中的对象悄悄清掉
     * （典型现象：选中图形后在「调整对象样式」面板里改一下，选中就没了）。
     * 载入 / 清空画布那条路会走 deleteAll()，那里仍然会把缓存一起清掉
     * @returns {dict[]}
     */
    toStorage() {
        const copy = [];
        for (const value of Object.values(this.repository)) {
            copy.push(value.getDict());
        }
        return copy;
    }
    
    /**
     * 加载存储
     * @param {dict[]} elements
     */
    loadStorage(elements) {
        this.deleteAll();
        this.appendStorage(elements);
    }

    /**
     * 追加一批元素（不清空画布） 过程函数
     * 与 loadStorage 走同一套三步：反序列化 → 接基底 → 上样式色；
     * 区别只在不清空画布、样式色也只刷这次加进来的那批（见生成网格）
     * @param {dict[]} elements
     */
    appendStorage(elements) {
        // 归属层默认值：存档里没带 layer 的老数据落到当前管理器这一层
        const managerLayer = this.layer || 'result';
        // 1.反序列化为元素
        for (const item of elements) {
            const element = deserialization(item);
            this.addObject(element);
        }

        // 2.添加元素间连接
        // 快照本身残缺时（基底的 id 在仓库里找不到 —— 旧版本把网格按对象逐步记档、切出来的
        // 半套网格就是这样），这类对象接不上定义，接下去只会读出 undefined 的坐标
        // （悬停命中 / 求交会一路抛错），所以连同依赖它们的对象一起清掉，让画布停在能用的那部分
        const brokenIds = [];
        for (const item of elements) {
            const bases = item.base;
            const basesType = bases.type;

            if (basesType === 'none') continue;
            const id = item.id;
            const currentElement = this.get(id);
            const currentElementType = item.type;
            const objectList = [];
            bases.basesId.forEach((id) => {
                objectList.push(this.get(id));
            });
            if (objectList.some(element => !element)) {
                brokenIds.push(id);
                continue;
            }
            if (currentElementType === 'point') {
                // 第四个参数指定的「已知交点」也一并还原，编号时用它排掉重合的那个
                // （依赖登记在 modifyBase 里做，见 Point.modifyBase）
                currentElement.modifyBase(basesType, objectList, bases.value, bases.excludeId ? this.get(bases.excludeId) : null);
                if (bases.hiddenDefiningId && this.get(bases.hiddenDefiningId)) {
                    currentElement.base.hiddenDefiningId = bases.hiddenDefiningId;
                    currentElement.updateCoordinate();
                }
            }else if (currentElementType === 'line' || currentElementType === 'circle') {
                currentElement.modifyDefine(basesType, objectList, bases.value);
            }else if (currentElementType === 'measurement') {
                // 测量对象的定义图形也是按 id 接回来的，接好再重算数值
                currentElement.modifyFigures(objectList);
            }
        }

        // 2.5 清掉基底残缺的对象（连同由它们作出来的对象）
        if (brokenIds.length) {
            const allowDelete = window.gridAllowDelete;
            // 网格平时不可删（见删除守卫），这里是在清残缺对象，临时放行
            window.gridAllowDelete = true;
            brokenIds.forEach(id => { if (this.get(id)) this.deleteObject(id); });
            window.gridAllowDelete = allowDelete;
        }

        // 2.6 线 / 圆的有效性要跟着定义图形走。前面的 modifyDefine 只接线和算坐标，
        // 没有把「定义点本身无效」传播下来：ewp150 的 F/I/J/K 是刻意的失效交点，
        // 但由它们作出来的 S5~S12 仍带着存档里的 valid=true，探索 / 制题器会把
        // 这些线段画到 (0,0)，看着像失效图形又冒出来了。这里按与拖动更新同一口径
        // （定义对象全有效 + 坐标有限）统一重算，不管存档里当初写的是什么。
        elements.forEach(item => {
            const element = this.get(item.id);
            if (!element) return;
            const type = element.getType?.();
            if (type !== 'line' && type !== 'circle') return;
            const defines = element.getDefine?.() || [];
            const definesValid = defines.every(def => def && typeof def.getValid === 'function'
                ? def.getValid() : true);
            const coord = element.getCoordinate?.();
            const hasCoordinate = Array.isArray(coord) && coord.length >= 2
                && Array.isArray(coord[0]) && Array.isArray(coord[1])
                && Number.isFinite(coord[0][0]) && Number.isFinite(coord[0][1])
                && Number.isFinite(coord[1][0]) && Number.isFinite(coord[1][1]);
            if (!definesValid || !hasCoordinate) element.modifyValid(false);
        });

        // 3.基础图元接好之后再上一次样式色：addObject 时 base 还没接上，
        // 点会被当成自由点统统涂红（交点 / 中点 / 圆心本来该是灰的）。
        // appendStorage 只刷这次加进来的那批，画布上原有的对象不动
        elements.forEach(item => {
            const element = this.get(item.id);
            if (element) this.applyAutoStyle(element);
        });

        function deserialization(elementDict) {
            const type = elementDict.type;
            const id = elementDict.id;
            const name = elementDict.name;
            const visible = elementDict.visible;
            const valid = elementDict.valid;
            const color = elementDict.color;
            const showName = elementDict.showName;
            const width = elementDict.width;
            
            let element;
            if (type === 'point') {
                const x = elementDict.x;
                const y = elementDict.y;
                element = new Point(id, x, y);
            }else if (type === 'line') {
                element = new Line(id);
                element.modifyDrawType(elementDict.drawType);
            }else if (type === 'circle') {
                element = new Circle(id);
            }else if (type === 'measurement') {
                element = new Measurement(id, elementDict.metricType, []);
                element.modifyFontSize(elementDict.fontSize);
                element.modifyDecimals(typeof elementDict.decimals === 'number' ? elementDict.decimals : 2);
                element.modifyFillOpacity(typeof elementDict.fillOpacity === 'number' ? elementDict.fillOpacity : 0.1);
                element.modifyAngleRadiusLevel(elementDict.angleRadiusLevel);
            }
            // 归属层随存档走（老存档没有就按管理器默认）
            element.layer = elementDict.layer || managerLayer;

            element.modifyName(name);
            element.modifyVisible(visible);
            element.modifyValid(valid);
            element.modifyShowName(showName);
            if (typeof elementDict.labelAngle === 'number') {
                element.labelAngle = elementDict.labelAngle;
                // 存档里带 labelAngle（含调回 -45 的情况）就代表调过，恢复 touched 状态
                element.labelAngleTouched = elementDict.labelAngleTouched !== false;
            }
            if (typeof elementDict.labelAngleAuto === 'number') element.labelAngleAuto = elementDict.labelAngleAuto;
            element.modifyColor(color);
            // 存档 / gmt / 记录里没带粗细的（gmt 本来就不写）用当前模式的默认，不再是写死的 1
            element.modifyWidth(typeof width === 'number' ? width : defaultElementWidth(type));
            element.modifyDashed(!!elementDict.dashed);
            // 线段记号（旧存档没有这个字段就按无记号）
            element.modifyMark(elementDict.mark || 0);
            element.modifyInternal(!!elementDict.internal || String(id).startsWith('med'));
            return element;
        }
    }
}

/**
 * 应用元素一览详情里某个输入框的改动 过程函数
 * 名称 / x / y / 基底值 / 颜色都在这里改；调用方只管重绘与记一步历史
 * @param {Object} target 触发 change 的输入框（id 形如 item-<元素id>-<字段>-input）
 * @returns {string|null} 记录历史用的类型（'name' | 'move' | 'style'）；没改动 / 非法输入返回 null
 */
function applyGeometryItemInput(target) {
    const matched = target?.id?.match(/^item-(.+)-(name|x|y|base-value|color)-input$/);
    if (!matched) return null;
    const [, id, field] = matched;
    const element = geometryManager.get(id);
    if (!element) return null;

    // 颜色
    if (field === 'color') {
        element.modifyColor(target.value);
        return 'style';
    }

    // 名称：重名的话给重名那个加 1 / 2 / 3…（见 renameGeometryElement）
    if (field === 'name') {
        const name = String(target.value || '').trim();
        if (!name || name === element.getName()) {
            target.value = element.getName();
            return null;
        }
        renameGeometryElement(id, name);
        return 'name';
    }

    // 坐标：只有自由点能移动；线上点会被投影回线上（见 modifyPointCoordinate）
    if (field === 'x' || field === 'y') {
        const coord = element.getCoordinate();
        const value = Number(target.value);
        if (element.getType() !== 'point' || !Array.isArray(coord) || !Number.isFinite(value)) {
            if (Array.isArray(coord)) target.value = field === 'x' ? coord[0] : coord[1];
            return null;
        }
        geometryManager.modifyPointCoordinate(id,
            field === 'x' ? value : coord[0],
            field === 'y' ? value : coord[1]);
        const now = element.getCoordinate();
        target.value = field === 'x' ? now[0] : now[1];
        return 'move';
    }

    // 基底值：线上点的参数 / 交点取第几个（自由点、中点、圆心没有可改的值）
    const base = typeof element.getBase === 'function' ? element.getBase() : null;
    const value = Number(target.value);
    const changeable = base && element.getType() === 'point'
        && base.type !== 'none' && base.type !== 'middlePoint' && base.type !== 'center';
    if (!changeable || !Number.isFinite(value)) {
        if (base) target.value = base.value;
        return null;
    }
    element.modifyBase(base.type, base.bases, value, base.exclude);
    // 改完再借已知坐标走一次「移动点」：让上层建筑跟着重算
    const coord = element.getCoordinate();
    if (Array.isArray(coord) && typeof coord[0] === 'number') {
        geometryManager.modifyPointCoordinate(id, coord[0], coord[1]);
    }
    return 'move';
}

/**
 * 显示用的数字 过程函数
 * @param {number} value
 * @returns {string}
 */
function displayNumber(value) {
    if (!Number.isFinite(value)) return '—';
    return String(value);
}

/**
 * 直线的斜率文字 过程函数（竖直线的斜率写成 ∞）
 */
function lineSlopeText(coord) {
    // 退化对象（基点失效 / 基底还没接上）没有坐标：显示成「—」，别把一览与详情整块打断
    if (!coord) return '—';
    const [p1, p2] = coord;
    if (Math.abs(p2[0] - p1[0]) < 1e-9) return '∞（竖直）';
    return displayNumber((p2[1] - p1[1]) / (p2[0] - p1[0]));
}

/**
 * 直线的截距文字 过程函数（竖直线的 y 轴截距不存在）
 */
function lineInterceptText(coord) {
    if (!coord) return '—';
    const [p1, p2] = coord;
    if (Math.abs(p2[0] - p1[0]) < 1e-9) return '—';
    const k = (p2[1] - p1[1]) / (p2[0] - p1[0]);
    return displayNumber(p1[1] - k * p1[0]);
}

/**
 * 圆的圆心文字 过程函数
 */
function circleCenterText(coord) {
    if (!coord) return '—';
    return `(${displayNumber(coord[0][0])}, ${displayNumber(coord[0][1])})`;
}

/**
 * 圆的半径文字 过程函数
 */
function circleRadiusText(coord) {
    if (!coord) return '—';
    return displayNumber(Math.hypot(coord[1][0] - coord[0][0], coord[1][1] - coord[0][1]));
}

/**
 * 给图形改名 过程函数
 * 名称与别的图形重名时，那些重名的图形依次加上 1、2、3… 后缀（1 也被占了就试 2，以此类推）
 * @param {string} id 被改名的图形
 * @param {string} name 新名称（调用方保证已去空格且非空）
 * @returns {boolean} 是否真的改了名
 */
function renameGeometryElement(id, name) {
    const element = geometryManager.get(id);
    if (!element || !name) return false;
    element.modifyName(name);
    const taken = new Set([name]);
    geometryManager.getAllByOrder().forEach(item => {
        if (item.getId() === id || item.getName() !== name) return;
        let index = 1, candidate = name + index;
        while (taken.has(candidate)) {
            index++;
            candidate = name + index;
        }
        taken.add(candidate);
        item.modifyName(candidate);
    });
    return true;
}