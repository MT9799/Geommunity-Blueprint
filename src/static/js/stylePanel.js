/* stylePanel.js */
/**
 * 滑块开关 过程函数
 * 弹层与元素一览里的「标签 / 虚线 / 隐藏」三个开关都用这一份
 * @param {boolean} active 开（右侧圆点亮）
 * @param {string} ariaLabel 无障碍名字
 * @param {string} title 悬停提示
 * @param {Function} onClick 点一下
 * @returns {Object} 按钮元素
 */
function createStyleSwitch(active, ariaLabel, title, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'style-popup-switch';
    button.setAttribute('role', 'switch');
    button.setAttribute('aria-checked', String(!!active));
    button.setAttribute('aria-label', ariaLabel);
    if (title) button.title = title;
    if (active) button.classList.add('active');
    const knob = document.createElement('span');
    knob.className = 'style-popup-switch-knob';
    button.appendChild(knob);
    button.addEventListener('click', onClick);
    return button;
}

/**
 * 样式面板取词 过程函数
 * i18n.js 未载入时退回中文，保证单独引用本文件也不至于显示键名
 * @param {string} key i18n 键
 * @param {string} fallback 中文兜底
 * @returns {string}
 */
const styleText = (key, fallback) => (typeof t === 'function' ? t(key) : fallback);

/**
 * 开关行里再追加一个「标题 + 控件」 过程函数
 * 「标签」与「虚线」并排在一行时用：第二个标题与第一个同宽，两个控件各占剩下的
 * @param {Object} row 开关行
 * @param {string} title 标题文字
 * @param {Object} control 控件（开关 / 只读文字）
 */
function appendStyleControl(row, title, control) {
    const label = document.createElement('span');
    label.className = 'style-popup-title';
    label.textContent = title;
    row.appendChild(label);
    row.appendChild(control);
}

/**
 * 点的标签位置角度滑动条 过程函数
 * 范围 -180..180，顺时针为正（0° 正右方），默认 -45°（逆时针 45°，即 named 不带参数）。
 * 往右拉顺时针增大、往左拉逆时针增大；实时拖动回调 onChange(angle, live)
 * @param {number} angle 当前角度
 * @param {Function} onChange (angle, live) => void
 * @returns {Object} 一行 DOM（标题 + 滑动条 + 数值）
 */
function createLabelAngleSlider(angle, onChange) {
    const row = document.createElement('div');
    row.className = 'style-popup-row';
    const title = document.createElement('span');
    title.className = 'style-popup-title';
    title.textContent = styleText('board.styleLabelAngle', '标签角');
    row.appendChild(title);

    // 自定义拖动（1px = 1°，可精确到 1°）：原生 range 在约 180px 宽轨道上映射 360°
    // 会按 2°/像素跳变，拖动时只能 2° 2° 变化。这里用 pointer 位移按 1px/度累加。
    const slider = document.createElement('div');
    slider.className = 'style-label-angle-slider';
    slider.tabIndex = 0;
    slider.setAttribute('role', 'slider');
    slider.setAttribute('aria-label', styleText('board.styleLabelAngle', '标签角'));
    slider.setAttribute('aria-valuemin', '-180');
    slider.setAttribute('aria-valuemax', '180');
    const track = document.createElement('div');
    track.className = 'style-angle-track';
    const fill = document.createElement('div');
    fill.className = 'style-angle-fill';
    const zero = document.createElement('div');
    zero.className = 'style-angle-zero';
    zero.style.left = '50%';
    const knob = document.createElement('div');
    knob.className = 'style-angle-knob';
    track.append(fill, zero, knob);
    slider.appendChild(track);

    const value = document.createElement('span');
    value.className = 'style-inline-value style-label-angle-value';
    row.appendChild(slider);
    row.appendChild(value);

    let current = Math.round(angle);
    const render = () => {
        const pct = (current + 180) / 360 * 100;
        fill.style.left = `${Math.min(50, pct)}%`;
        fill.style.width = `${Math.abs(pct - 50)}%`;
        knob.style.left = `${pct}%`;
        value.textContent = `${current}°`;
        slider.setAttribute('aria-valuenow', String(current));
    };
    const set = (a, live) => {
        const next = Math.max(-180, Math.min(180, Math.round(a)));
        if (next === current) return;
        current = next;
        render();
        onChange(current, live);
    };
    render();

    let dragging = false, startX = 0, startVal = 0;
    slider.addEventListener('pointerdown', event => {
        dragging = true;
        // 点击轨道任意位置先跳到对应角度，再以该角度为起点做 1° 精调拖动
        const rect = track.getBoundingClientRect();
        if (rect.width > 0) {
            const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
            set(Math.round(ratio * 360 - 180), true);
        }
        startX = event.clientX;
        startVal = current;
        slider.setPointerCapture(event.pointerId);
        event.preventDefault();
    });
    slider.addEventListener('pointermove', event => {
        if (!dragging) return;
        // 1 像素 = 1 度，精确到 1°
        set(startVal + (event.clientX - startX), true);
    });
    const finish = () => {
        if (!dragging) return;
        dragging = false;
        onChange(current, false);
    };
    slider.addEventListener('pointerup', finish);
    slider.addEventListener('pointercancel', finish);
    slider.addEventListener('keydown', event => {
        const step = event.shiftKey ? 10 : 1;
        if (event.key === 'ArrowRight' || event.key === 'ArrowUp') { set(current + step, true); onChange(current, false); event.preventDefault(); }
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') { set(current - step, true); onChange(current, false); event.preventDefault(); }
        else if (event.key === 'Home') { set(-180, true); onChange(current, false); event.preventDefault(); }
        else if (event.key === 'End') { set(180, true); onChange(current, false); event.preventDefault(); }
    });
    return row;
}

/** 记号的无障碍/悬停文字（示意图本身用 SVG 画，避免不同设备字体差异） */
const MARK_LABELS = ['——', '—|—', '—||—', '—|||—', '—>—', '—>>—', '—>>>—'];

/**
 * 记号的 SVG 示意图 过程函数
 * 一条水平线 + 中央竖线（1–3 道）或箭头（1–3 道）
 * @param {number} mark 0–6
 * @returns {Object} svg 元素
 */
function markSvgElement(mark) {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 44 16');
    svg.setAttribute('width', '44');
    svg.setAttribute('height', '16');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('style-mark-icon');
    const add = (tag, attrs) => {
        const node = document.createElementNS(NS, tag);
        Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
        node.setAttribute('stroke', 'currentColor');
        node.setAttribute('stroke-width', '1.5');
        node.setAttribute('stroke-linecap', 'round');
        svg.appendChild(node);
        return node;
    };
    add('line', {x1: '2', y1: '8', x2: '42', y2: '8'});
    if (mark >= 1 && mark <= 3) {
        for (let i = 0; i < mark; i++) {
            const x = 22 + (i - (mark - 1) / 2) * 5;
            add('line', {x1: x, y1: '3.5', x2: x, y2: '12.5'});
        }
    } else if (mark >= 4) {
        const count = mark - 3;
        for (let i = 0; i < count; i++) {
            const cx = 22 + (i - (count - 1) / 2) * 6;
            add('polyline', {points: `${cx - 3},4.5 ${cx + 2},8 ${cx - 3},11.5`, fill: 'none', 'stroke-linejoin': 'round'});
        }
    }
    return svg;
}

/**
 * 线段记号下拉选择栏 过程函数
 * 无记号（——）+ 6 种：—|— / —||— / —|||— / —>— / —>>— / —>>>—
 * 按钮与选项都用 SVG 示意图，避免不同设备字体渲染不一致
 * @param {number} current 当前记号 0–6
 * @param {Function} onChange 选中某一项
 * @returns {Object} 容器元素
 */
function createMarkSelect(current, onChange, options = {}) {
    const box = document.createElement('div');
    box.className = 'style-mark-select';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'style-mark-button';
    button.setAttribute('aria-label', typeof t === 'function' ? t('board.styleMark') : '记号');
    const menu = document.createElement('div');
    menu.className = 'style-mark-menu' + (options.openUp ? ' open-up' : '');
    menu.hidden = true;
    const close = () => { menu.hidden = true; box.classList.remove('open'); };
    // 元素一览详情的 .item-container 有 overflow-y:auto（max-height:40vh），绝对定位的下拉会被
    // 它的边界裁切。打开时改用 position:fixed 按按钮位置定位（无 transform 祖先，相对视口），
    // 就能完整显示到容器外面；菜单仍在 box 内，详情重绘时随 holder 一起清理，不会残留
    const positionFixedMenu = () => {
        if (!options.openUp) return;
        menu.style.position = 'fixed';
        menu.style.top = 'auto';
        menu.style.bottom = 'auto';
        menu.style.left = 'auto';
        // fixed 下 CSS 的 min-width:100% 会相对视口算，把菜单撑成整屏宽；按按钮宽度固定
        const btnRect = button.getBoundingClientRect();
        menu.style.minWidth = `${Math.round(btnRect.width)}px`;
        menu.style.width = `${Math.round(btnRect.width)}px`;
        const menuRect = menu.getBoundingClientRect();
        const gap = 4, margin = 8;
        // 优先向上展开；上方放不下就向下；再不行就贴视口内
        let top = btnRect.top - gap - menuRect.height;
        if (top < margin) top = btnRect.bottom + gap;
        if (top + menuRect.height > window.innerHeight - margin) {
            top = Math.max(margin, window.innerHeight - margin - menuRect.height);
        }
        let left = btnRect.left;
        if (left + menuRect.width > window.innerWidth - margin) left = window.innerWidth - margin - menuRect.width;
        menu.style.top = `${Math.round(top)}px`;
        menu.style.left = `${Math.round(left)}px`;
    };
    const setIcon = value => {
        button.innerHTML = '';
        button.appendChild(markSvgElement(value));
        button.title = MARK_LABELS[value] || MARK_LABELS[0];
    };
    for (let value = 0; value <= 6; value++) {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'style-mark-item';
        item.title = MARK_LABELS[value];
        item.setAttribute('aria-label', MARK_LABELS[value]);
        if (Number(current) === value) item.classList.add('active');
        item.appendChild(markSvgElement(value));
        item.addEventListener('click', event => {
            event.stopPropagation();
            close();
            onChange(value);
        });
        menu.appendChild(item);
    }
    button.addEventListener('click', event => {
        event.stopPropagation();
        menu.hidden = !menu.hidden;
        box.classList.toggle('open', !menu.hidden);
        if (!menu.hidden) positionFixedMenu();
    });
    box.appendChild(button);
    box.appendChild(menu);
    setIcon(Number(current) || 0);
    return box;
}

/**
 * 样式面板：颜色 / 粗细（点的大小） / 标签显示 / 虚线（线圆）
 * 画板（board.html 用 tool.js）与关卡游玩（level.html 用 toolPlayPage.js）共用，
 * 因此这里只依赖两边都有的全局量：
 * tool、geometryManager、geometryStyle、drawStyle()、refreshToolFloating()、drawContent()
 */

// 粗细档位：点的大小与线、圆的粗细，默认值 1 为「中」。
// 「大」与「中」之间、「中」与「小」之间各再加一挡（共 5 挡），用挡位条选（见 addWidthBar）
const styleWidths = [
    {value: 0.5, nameKey: 'board.widthThin', name: '细', pointKey: 'board.pointSizeSmall', pointName: '小'},
    {value: 0.75, nameKey: 'board.widthSlim', name: '较细', pointKey: 'board.pointSizeSmaller', pointName: '较小'},
    {value: 1, nameKey: 'board.widthMedium', name: '中', pointKey: 'board.pointSizeMedium', pointName: '中'},
    {value: 1.25, nameKey: 'board.widthBold', name: '较粗', pointKey: 'board.pointSizeLarger', pointName: '较大'},
    {value: 1.5, nameKey: 'board.widthThick', name: '粗', pointKey: 'board.pointSizeLarge', pointName: '大'},
];
/** 档位名 过程函数（按值找名字，找不到就用原值） */
const styleWidthNameOf = (value, isPoint) => {
    const hit = styleWidths.find(item => Math.abs(value - item.value) < 0.01);
    if (!hit) return String(value);
    return isPoint ? styleText(hit.pointKey, hit.pointName) : styleText(hit.nameKey, hit.name);
};

/**
 * 粗细 / 大小的挡位条 过程函数（画布样式弹层与「调整已选中对象的样式」两处共用）
 * 一排等宽挡位（小 → 大），当前档高亮；每一档上的圆点按该档的粗细画，一眼能看出选的是哪一档
 * @param {HTMLElement} row 所在行
 * @param {number} current 当前值
 * @param {boolean} isPoint true = 点（用「大小」那一套档名）
 * @param {Function} onPick 选中某档
 * @return {HTMLElement} 挡位条
 */
const addWidthBar = (row, current, isPoint, onPick) => {
    const bar = document.createElement('div');
    bar.className = 'style-width-bar';
    styleWidths.forEach(item => {
        const seg = document.createElement('button');
        seg.type = 'button';
        seg.className = 'style-width-seg';
        seg.style.setProperty('--seg-width', item.value);
        seg.title = styleWidthNameOf(item.value, isPoint);
        if (Math.abs(current - item.value) < 0.01) seg.classList.add('active');
        seg.addEventListener('click', () => onPick(item.value));
        bar.appendChild(seg);
    });
    row.appendChild(bar);
    return bar;
};

/**
 * 已选中的几何对象（移动工具的选中栏）
 * @returns {Object | null}
 */
function getSelectedElement() {
    return geometryManager.getToolKey('move', 'choice');
}

/**
 * 系统取色 过程函数
 * 每次都用一个新的 input[type=color]：浏览器对同一个取色 input 重复 click 往往不再弹出取色器；
 * 而取色过程中又不能把它从文档里移除（否则 change 事件会丢失），所以在取色结束（change / cancel）后才移除
 * @param {string} current 当前颜色
 * @param {Function} callback 拖动取色时的即时回调
 * @param {Function} [commit] 取色确定后的回调（用于记入撤销/重做历史）
 */
function pickStyleColor(current, callback, commit) {
    // 创建临时的input元素
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.value = current;
    
    // 颜色变化
    const finish = () => colorInput.remove();
    colorInput.oninput = event => callback(event.target.value);
    colorInput.onchange = event => { callback(event.target.value); if (commit) commit(); finish(); };
    colorInput.oncancel = finish;
    
    // 触发颜色选择器
    colorInput.click();
    
    // 可选：用完立即移除
    setTimeout(() => {
        colorInput.remove();
    }, 100);

    /*
    document.querySelectorAll('.style-color-input').forEach(item => item.remove());
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.className = 'style-color-input';
    colorInput.value = current;
    const finish = () => colorInput.remove();
    // input 让拖动取色时即时生效，change 兜底
    colorInput.oninput = event => callback(event.target.value);
    colorInput.onchange = event => { callback(event.target.value); if (commit) commit(); finish(); };
    colorInput.oncancel = finish;
    // 取色器在弹层之外，它自身的 click 不能冒泡，否则会被「点击别处收起弹层」的逻辑误判
    colorInput.onclick = event => event.stopPropagation();
    document.body.appendChild(colorInput);
    // 优先用原生取色器接口：移动端对「移出视口、透明」的元素，程序化 click() 往往不弹取色器，
    // 必须靠 showPicker()（仍要在这次用户手势的调用栈里），不支持时才退回 click()
    if (typeof colorInput.showPicker === 'function') {
        try {
            colorInput.showPicker();
        }catch (error) {
            colorInput.click();
        }
    }else{
        colorInput.click();
    }
        */
}

/**
 * 绘制预设的本地持久化：统一走 stats.js 的 geombpStylePresets，
 * 首页设定预设页与画板配置弹层共用同一份默认值、校验和缓存键。
 */
function savedStylePresetKeys(type) {
    return typeof geombpStylePresets !== 'undefined' ? geombpStylePresets.savedKeys(type) : [];
}

function restoreStylePresets(defaults, types) {
    return typeof geombpStylePresets !== 'undefined' ? geombpStylePresets.restore(defaults, types) : defaults;
}

function saveStylePresets(style, types) {
    if (typeof geombpStylePresets !== 'undefined') geombpStylePresets.write(style, types);
}

function resetStylePreset(type) {
    if (typeof geombpStylePresets === 'undefined' || typeof geometryStyle === 'undefined') return;
    geombpStylePresets.reset(geometryStyle, type);
}

/**
 * 通知存储层记一步历史 过程函数
 * @param {string} type 操作类型（供步数统计等使用）
 */
function notifyStorageChange(type) {
    // 触发存储事件
    const event = new CustomEvent("storage", {
        detail: {
            type: type,
        },
    });
    window.dispatchEvent(event);
}

/**
 * 关闭样式弹层 过程函数
 */
function closeStylePopups() {
    document.querySelectorAll('.style-popup').forEach(item => { item.classList.remove('open'); item.remove(); });
}

/**
 * 收回「调整对象样式」弹层 过程函数
 * 选中被清掉时用：弹层里的闭包还指着刚才那个对象（撤销重建对象之后就指向废弃对象了）
 */
function closeObjectStylePopup() {
    document.querySelectorAll('.style-popup.open[data-key="object"]').forEach(item => { item.classList.remove('open'); item.remove(); });
}

/**
 * 样式弹层 过程函数
 * 颜色 / 粗细（点的大小） / 标签显示 / 虚线（线圆），既可用于后续绘制的图形，也可用于已选中的对象
 * @param {Object} options
 *   - anchor 弹层的定位按钮
 *   - key 弹层标识，同一按钮再次点击时收起
 *   - isPoint 点样式（“大小”而非“粗细”，没有「虚线」这一行）
 *   - get() 读取当前样式 {color, width, showName, dashed}
 *   - apply(patch) 应用样式变更
 */
function openStylePopup(options) {
    const {anchor, key, isPoint, get, apply, resetDefault} = options;
    const opened = document.querySelector('.style-popup.open');
    closeStylePopups();
    if (opened && opened.dataset.key === key) {
        // 同一个按钮再点一下就是收起
        return;
    }

    const popup = document.createElement('div');
    popup.className = 'board-popup style-popup';
    popup.dataset.key = key;
    // 弹层内部的点击不允许冒泡：选项点击会重建弹层内容（原按钮已脱离文档），
    // 否则全局「点击别处收起弹层」的逻辑会误判为外部点击而立即收起
    popup.addEventListener('click', event => event.stopPropagation());

    const addRow = title => {
        const row = document.createElement('div');
        row.className = 'style-popup-row';
        const label = document.createElement('span');
        label.className = 'style-popup-title';
        label.textContent = title;
        row.appendChild(label);
        popup.appendChild(row);
        return row;
    };
    const addOption = (row, name, active, action) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'style-popup-option';
        button.textContent = name;
        if (active) button.classList.add('active');
        button.addEventListener('click', action);
        row.appendChild(button);
    };


    // 按当前样式重绘弹层内容
    const draw = () => {
        const style = get();
        const width = style.width || 1;
        popup.innerHTML = '';

        // 颜色（拖动取色时即时生效但不记历史，取色确定后才记一步）
        const colorRow = addRow(styleText('board.styleColor', '颜色'));
        // 预设弹层显示的是实际绘制颜色：autoPlayMode 时点为深红、线圆为灰。
        // 对象样式弹层没有 sampleType，仍显示对象自己的样式色。
        const displayStyle = options.sampleType && typeof geombpStylePresets !== 'undefined'
            ? geombpStylePresets.sampleStyleOf(options.sampleType, style) : style;
        const displayColor = displayStyle.color || style.color;
        const colorButton = document.createElement('button');
        colorButton.type = 'button';
        colorButton.className = 'style-popup-color';
        colorButton.style.backgroundColor = displayColor;
        colorButton.setAttribute('aria-label', styleText('board.stylePickColor', '选择颜色'));
        colorButton.addEventListener('click', () => {
            let picked = displayColor;
            const applyColor = live => { apply({color: picked, colorChoice: 'color'}, live); draw(); };
            pickStyleColor(displayColor, color => { picked = color; applyColor(true); }, () => applyColor(false));
        });
        colorRow.appendChild(colorButton);

        // 粗细 / 大小（挡位条）
        const widthRow = addRow(isPoint ? styleText('board.styleSize', '大小') : styleText('board.styleWidth', '粗细'));
        addWidthBar(widthRow, width, isPoint, value => { apply({width: value}); draw(); });

        // 一行最多放 2 个开关：
        //   点：标签 隐藏 / 标签角
        //   线 / 圆：标签 虚线 / 隐藏（记号） / 标签角
        //   网格（hideLabel）：只留虚线；线段工具预设（无 showHide）：记号单独一行
        const dashedTip = styleText('board.styleDashed', '虚线');
        const hideTip = styleText('board.styleHide', '隐藏');
        const labelSwitch = () => createStyleSwitch(!!style.showName, styleText('board.styleShowLabel', '显示标签'),
            style.showName ? styleText('board.styleShowLabel', '显示标签') : styleText('board.styleHideLabel', '不显示标签'),
            () => { apply({showName: !style.showName}); draw(); });
        const dashedSwitch = () => {
            const dashed = style.dashed === true;
            return createStyleSwitch(dashed, dashedTip,
                dashed ? styleText('board.styleDashedOnTip', '虚线，点一下变回实线') : styleText('board.styleDashedOffTip', '实线，点一下变虚线'),
                () => { apply({dashed: !dashed}); draw(); });
        };
        const hideSwitch = () => {
            const hidden = style.visible === false;
            return createStyleSwitch(hidden, styleText('board.styleHideObject', '隐藏对象'),
                hidden ? styleText('board.styleRestoreObjectTip', '已隐藏，点一下恢复显示') : styleText('board.styleHideThisObjectTip', '点一下隐藏这个对象'),
                () => { apply({visible: !hidden}); draw(); });
        };

        // 第一行：点 =「标签 + 隐藏」；线 / 圆 =「标签 + 虚线」（网格只留虚线）
        const row1 = addRow(options.hideLabel ? dashedTip : styleText('board.styleLabel', '标签'));
        row1.classList.add('style-popup-row-pair');
        if (!options.hideLabel) row1.appendChild(labelSwitch());
        if (isPoint) {
            if (options.showHide) appendStyleControl(row1, hideTip, hideSwitch());
        } else if (!options.hideDashed) {
            appendStyleControl(row1, dashedTip, dashedSwitch());
        }

        // 第二行（线 / 圆）：「隐藏 +（记号）」
        if (options.showHide) {
            if (typeof options.extraRows === 'function') options.extraRows(popup, addRow, apply, draw);
            if (!isPoint) {
                const row2 = addRow(hideTip);
                row2.classList.add('style-popup-row-pair');
                row2.appendChild(hideSwitch());
                if (options.showMark) {
                    appendStyleControl(row2, styleText('board.styleMark', '记号'), createMarkSelect(style.mark || 0,
                        value => { apply({mark: value}); draw(); }));
                }
            }
        }else if (options.showMark) {
            // 没有隐藏开关时（线段工具的预设）单独一行放记号下拉
            const markRow = addRow(styleText('board.styleMark', '记号'));
            markRow.appendChild(createMarkSelect(style.mark || 0, value => { apply({mark: value}); draw(); }));
        }

        // 点 / 线 / 圆的标签位置角度滑动条独占一行（0° 正右方、顺时针为正、默认 -45°）
        const showLabelAngle = typeof options.showLabelAngle === 'boolean'
            ? options.showLabelAngle
            : (isPoint || ['line', 'circle'].includes(options.sampleType));
        if (showLabelAngle && !options.hideLabel) {
            popup.appendChild(createLabelAngleSlider(
                typeof style.labelAngle === 'number' ? style.labelAngle : -45,
                (angle, live) => { apply({labelAngle: angle}, live); if (!live) draw(); }
            ));
        }

        // 预设弹层才给「恢复默认」；调整已选中对象的弹层没有这个概念
        if (resetDefault) {
            // 单独起一行，不加空标题，按钮左边缘与弹层内容对齐
            const row = document.createElement('div');
            row.className = 'style-popup-row';
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'style-popup-option style-popup-reset';
            button.textContent = styleText('board.styleRestoreDefault', '恢复默认');
            button.addEventListener('click', () => { resetDefault(); draw(); });
            row.appendChild(button);
            popup.appendChild(row);
        }
    };
    draw();

    document.body.appendChild(popup);
    popup.style.visibility = 'hidden';
    popup.classList.add('open');
    const rect = anchor.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    popup.style.left = `${Math.max(8, Math.min(rect.left, Math.max(8, window.innerWidth - box.width - 8)))}px`;
    // 打开在按钮上方；上方放不下（按钮贴顶）才退回下方
    const above = rect.top - box.height - 8;
    popup.style.top = `${above >= 8 ? above : Math.min(rect.bottom + 8, Math.max(8, window.innerHeight - box.height - 8))}px`;
    popup.style.visibility = 'visible';
    // 返回重画函数：调用方（「调整对象样式」）存起来，别处改了同一批对象的样式后刷新弹层
    return draw;
}

/**
 * 配置后续绘制的图形样式 过程函数
 * @param {string} type 'point' | 'line' | 'circle'
 * @param {Object} [anchor] 弹层定位按钮
 */
function openStyleConfigPopup(type, anchor) {
    const button = anchor || document.getElementById(`button-${tool}-${type}Style`);
    if (!button) return;
    // 制题器 / 求解器会强制套用模式配色与点标签默认，首页预设也不在这些模式生效；
    // 这两个模式的点 / 线 / 圆预设只改当前 geometryStyle，不读写本地缓存。
    const specialMode = typeof document !== 'undefined'
        && (document.body?.classList.contains('mode-maker') || document.body?.classList.contains('mode-solver'));
    const options = {
        anchor: button,
        key: `config-${type}`,
        isPoint: type === 'point',
        sampleType: type,
        // 只有线段工具才有「记号」（直线 / 射线没有中央记号）
        showMark: type === 'line' && tool === 'lineSegment',
        get: () => geometryStyle[type],
        apply: patch => {
            Object.assign(geometryStyle[type], patch);
            if (!specialMode) saveStylePresets(geometryStyle);
            drawStyle(type);
            drawContent();
        },
    };
    if (!specialMode) {
        options.resetDefault = () => {
            resetStylePreset(type);
            drawStyle(type);
            drawContent();
            if (typeof boardToast === 'function') boardToast(styleText('board.styleRestored', '已恢复默认'));
        };
    }
    openStylePopup(options);
}

/** 「调整对象样式」弹层当前所对着的选中集合签名（换选对象时据此把弹层收起） */
let objectStyleSelectionKey = null;
// 「调整对象样式」弹层的重画函数（openStylePopup 返回的 draw）：别处改完同一批对象的
// 样式后（例如移动工具的右键菜单），用它把弹层里的色块 / 档位 / 开关刷新成最新值
let objectStyleRedraw = null;
/** 撤销 / 重做 / 清空画布等换了一批图形：把「调整对象样式」弹层收掉 */
window.resetObjectStylePopup = () => {
    closeObjectStylePopup();
};

/** 当前移动选中集合的签名 过程函数（多选按 id 排序拼起来） */
function currentSelectionKey() {
    const selected = typeof tools !== 'undefined' && tools.move && typeof tools.move.selectedElements === 'function'
        ? tools.move.selectedElements() : [];
    return selected.map(item => item.getId()).sort().join('|');
}

/**
 * 对象自己的样式（不是标记显示色） 过程函数
 * 给定 / 可移动点 / 所求在画布上是黑 / 蓝 / 金，那是写死的标记显示色；
 * 样式调整里的颜色框要显示图形自己的样式色（见 boardGmt.ownStyleOf / markedStyles）
 * @param {Object} element
 * @returns {{color: string, showName: boolean}|null} 没被标记时返回 null
 */
function ownStyleOfElement(element) {
    const id = element && typeof element.getId === 'function' ? element.getId() : null;
    if (!id || typeof window.boardGmt?.ownStyleOf !== 'function') return null;
    return window.boardGmt.ownStyleOf(id);
}

/**
 * 调整已选中对象的样式 过程函数
 * @param {Object} [anchor] 弹层定位按钮
 */
function openObjectStylePopup(anchor) {
    const button = anchor || document.getElementById(`button-${tool}-objectStyle`);
    const element = getSelectedElement();
    if (!button || !element) return;
    // 网格当作一整块：一次改动应用到所有格线；它不能隐藏、也不能改标签显示
    const isGrid = typeof window.isGridObjectId === 'function' && window.isGridObjectId(element.getId());
    // 目标集合＝**选中栏里的全部对象**（移动工具支持多选：choice、choice2…，见 MoveTool.selectedElements），
    // 一次调样式就一起改。原来非网格时只返回 [element]，多选后只有第一个跟着变。
    // 按 id 现取一遍：撤销 / 重做会把图形整批重建，手里那个旧对象已经脱离画板
    const targetsOf = () => {
        if (isGrid && typeof geometryElementLists !== 'undefined' && geometryElementLists.grid) {
            return [...geometryElementLists.grid].filter(id => /^gS[XY]\d+$/.test(id))
                .map(id => geometryManager.get(id)).filter(Boolean);
        }
        const selected = typeof tools !== 'undefined' && tools.move && typeof tools.move.selectedElements === 'function'
            ? tools.move.selectedElements() : [];
        const list = selected.map(item => geometryManager.get(item.getId())).filter(Boolean);
        return list.length ? list : [geometryManager.get(element.getId()) || element];
    };
    // 选中的全是线段时才给「记号」（直线 / 射线 / 圆没有中央记号）
    const allSegments = !isGrid && targetsOf().every(item => item.getType?.() === 'line'
        && item.getDrawType?.() === 'lineSegment');
    // 选中的全是测量对象时：隐藏虚线开关（它的线型固定为细虚线），
    // 并追加字号 / 位数 / 透明度或角弧半径这几个专属调节项
    const allMetrics = !isGrid && targetsOf().every(item => item.getType?.() === 'measurement');
    // 测量对象走专用弹层：行布局与通用样式弹层不同（标签+隐藏同行、字号+位数同行、
    // 角弧半径是档位条、面积有透明度滑条），也不该出现虚线开关
    if (allMetrics) {
        objectStyleRedraw = openMetricStylePopup(button, {
            key: 'object',
            get: () => {
                const target = targetsOf()[0];
                const own = ownStyleOfElement(target);
                return {
                    color: own ? own.color : target.getColor(),
                    width: target.getWidth(),
                    fontSize: target.getFontSize(),
                    decimals: target.getDecimals(),
                    fillOpacity: target.getFillOpacity?.(),
                    angleRadiusLevel: target.getAngleRadiusLevel?.(),
                    showName: own ? own.showName : target.getShowName(),
                    visible: target.getVisible(),
                    metricType: target.getMetricType(),
                };
            },
            apply: (patch, live) => {
                targetsOf().forEach(item => {
                    if (patch.color !== undefined) item.modifyColor(patch.color);
                    if (patch.width !== undefined) item.modifyWidth(patch.width);
                    if (patch.fontSize !== undefined) item.modifyFontSize(patch.fontSize);
                    if (patch.decimals !== undefined) item.modifyDecimals(patch.decimals);
                    if (patch.fillOpacity !== undefined) item.modifyFillOpacity(patch.fillOpacity);
                    if (patch.angleRadiusLevel !== undefined) item.modifyAngleRadiusLevel(patch.angleRadiusLevel);
                    if (patch.showName !== undefined) item.modifyShowName(patch.showName);
                    if (patch.visible !== undefined) setElementVisible(item, patch.visible);
                });
                refreshToolFloating();
                drawContent();
                if (!live) notifyStorageChange('style');
            },
            showHide: true,
        });
        objectStyleSelectionKey = currentSelectionKey();
        return;
    }
    objectStyleRedraw = openStylePopup({
        anchor: button,
        key: 'object',
        // 全是点时才是「点」的界面（混选时按线 / 圆那套，能调虚线与标签）
        isPoint: targetsOf().every(item => item.getType() === 'point'),
        // 这个弹层多一个「隐藏」开关（非游玩模式才能隐藏对象）—— 网格不给
        showHide: !isGrid,
        // 选中线段时在「隐藏」右侧多一个「记号」下拉
        showMark: allSegments,
        hideLabel: isGrid,
        // 点 / 线 / 圆都可调标签角（测量对象、网格不给）
        showLabelAngle: !isGrid && targetsOf().every(item => ['point', 'line', 'circle'].includes(item.getType())),
        // 被标记的对象要显示它自己的样式色 / 标签状态，而不是黑 / 蓝 / 金这套标记显示色
        get: () => {
            const own = ownStyleOfElement(element);
            return {
                color: own ? own.color : element.getColor(),
                width: element.getWidth(),
                showName: own ? own.showName : element.getShowName(),
                visible: element.getVisible(),
                dashed: element.getDashed(),
                mark: element.getMark ? element.getMark() : 0,
                labelAngle: typeof element.getLabelAngle === 'function' ? element.getLabelAngle() : -45,
            };
        },
        apply: (patch, live) => {
            targetsOf().forEach(item => {
                if (patch.color) item.modifyColor(patch.color);
                if (patch.width) item.modifyWidth(patch.width);
                if (patch.dashed !== undefined) item.modifyDashed(patch.dashed);
                if (patch.labelAngle !== undefined && typeof item.modifyLabelAngle === 'function') item.modifyLabelAngle(patch.labelAngle);
                if (!isGrid && patch.mark !== undefined) item.modifyMark(patch.mark);
                if (!isGrid && patch.showName !== undefined) item.modifyShowName(patch.showName);
                if (!isGrid && patch.visible !== undefined) setElementVisible(item, patch.visible);
                if (patch.fontSize !== undefined && typeof item.modifyFontSize === 'function') item.modifyFontSize(patch.fontSize);
                if (patch.decimals !== undefined && typeof item.modifyDecimals === 'function') item.modifyDecimals(patch.decimals);
                if (patch.fillOpacityPercent !== undefined && typeof item.modifyFillOpacity === 'function') {
                    item.modifyFillOpacity(patch.fillOpacityPercent / 100);
                }
                if (patch.angleRadiusLevel !== undefined && typeof item.modifyAngleRadiusLevel === 'function') {
                    item.modifyAngleRadiusLevel(patch.angleRadiusLevel);
                }
            });
            // 网格样式只认 gmt 里的 #gridstyle= 那一行（记录里不写 styles）：改完追平它。
            // 改色时把选中的颜色直接传过去 —— 回头读对象的颜色会读成标记显示色（见 syncGridStyle）
            if (isGrid && !live && window.boardGmt?.syncGridStyle) window.boardGmt.syncGridStyle(patch.color);
            refreshToolFloating();
            drawContent();
            // 记入撤销/重做历史（取色拖动中的中间状态不记）
            if (!live) notifyStorageChange('style');
        },
    });
    // 记下这份弹层对着的是哪一组选中：换选对象时（见 setObjectStyleAble）据此把弹层收起来
    objectStyleSelectionKey = currentSelectionKey();
}
/**
 * 刷新正开着的「调整对象样式」弹层 过程函数
 * 移动工具的右键菜单改完样式后调用：弹层内容是打开时画的一次性快照，
 * 不重画就会一直显示旧的颜色 / 粗细 / 开关状态
 */
window.refreshOpenObjectStylePopup = () => {
    if (!objectStyleRedraw) return;
    if (!document.querySelector('.style-popup.open[data-key="object"]')) {
        objectStyleRedraw = null;
        return;
    }
    objectStyleRedraw();
};

/**
 * 显示 / 隐藏一个对象 过程函数
 * 同时把「元素一览 → 隐藏」那个集合同步好：撤销、导出 gmt、存读档都认这个集合
 * @param {Object} element
 * @param {boolean} visible
 */
function setElementVisible(element, visible) {
    if (!element) return;
    element.modifyVisible(!!visible);
    if (typeof geometryElementLists !== 'undefined' && geometryElementLists.hidden) {
        if (visible) geometryElementLists.hidden.delete(element.getId());
        else geometryElementLists.hidden.add(element.getId());
    }
}

/**
 * 把「调整对象样式」控件直接铺在给定容器里 过程函数
 * 控件与 style-popup 完全同一套（颜色 / 粗细 / 标签 / 隐藏对象）
 * @param {Object} container 容器元素
 * @param {Object} element 目标几何对象
 * @param {Function} [onChange] 改动完成后的回调（记历史、重绘）；拖动取色的中间状态不回调
 * @param {boolean} [readOnly] 只读展示（游玩界面用）：只显示色块与文字，不能改
 * @returns {Function} 重画一次
 */
/**
 * 测量对象的专用样式控件：颜色 / 粗细 / 字号 / 小数位 / 透明度或角度半径 / 标签 / 隐藏
 * 图形画在最底、数字画在最顶，样式字段存在 Measurement 对象自身（见 geometry.js）
 */
/** app 风格的窄数字输入框 过程函数 */
function createInlineNumber(value, min, max, onCommit) {
    const input = document.createElement('input');
    input.type = 'number';
    input.min = min;
    input.max = max;
    input.step = 1;
    input.value = value;
    input.className = 'style-inline-number';
    input.addEventListener('change', () => onCommit(Number(input.value)));
    return input;
}

/** 1..max 的档位选择条（角弧半径与粗细同一观感） 过程函数 */
function addLevelBar(row, current, max, onPick) {
    const bar = document.createElement('div');
    // style-level-bar：档位值就是 1..max，圆点大小按它递增（不吃粗细条那套上限）
    bar.className = 'style-width-bar style-level-bar';
    for (let level = 1; level <= max; level++) {
        const seg = document.createElement('button');
        seg.type = 'button';
        seg.className = 'style-width-seg';
        seg.style.setProperty('--seg-width', level);
        seg.title = String(level);
        if (Math.round(current) === level) seg.classList.add('active');
        seg.addEventListener('click', () => onPick(level));
        bar.appendChild(seg);
    }
    row.appendChild(bar);
    return bar;
}

/**
 * 测量对象的样式行（元素一览内嵌 / 移动工具弹层共用） 过程函数
 * 布局：颜色 → 粗细 →（角度）角弧半径 → 标签 + 隐藏同一行 → 字号 + 位数同一行
 *      →（面积）透明度滑动条
 * @param {Object} container 容器
 * @param {Object} style 当前样式值
 * @param {Object} handlers 各项改动回调
 * @param {Object} [options] {showHide}
 */
function buildMetricStyleRows(container, style, handlers, options = {}) {
    const addRow = (title, pair) => {
        const row = document.createElement('div');
        row.className = pair ? 'style-popup-row style-popup-row-pair' : 'style-popup-row';
        const label = document.createElement('span');
        label.className = 'style-popup-title';
        label.textContent = title;
        row.appendChild(label);
        container.appendChild(row);
        return row;
    };
    const showRadius = style.metricType === 'd' || style.metricType === 'all';
    const showOpacity = style.metricType === 'a' || style.metricType === 'all';

    // 颜色
    const colorRow = addRow(styleText('board.styleColor', '颜色'));
    const colorButton = document.createElement('button');
    colorButton.type = 'button';
    colorButton.className = 'style-popup-color';
    colorButton.style.backgroundColor = style.color;
    colorButton.setAttribute('aria-label', styleText('board.stylePickColor', '选择颜色'));
    colorButton.addEventListener('click', () => handlers.color(colorButton));
    colorRow.appendChild(colorButton);

    // 粗细
    addWidthBar(addRow(styleText('board.styleWidth', '粗细')), style.width || 1, false,
        value => handlers.width(value));

    // 角弧半径：紧跟粗细下面，档位条而不是数字
    if (showRadius) {
        addLevelBar(addRow(styleText('board.styleMetricRadius', '角弧半径')), style.angleRadiusLevel || 3, 5,
            value => handlers.angleRadius(value));
    }

    // 标签 + 隐藏 同一行
    const switchRow = addRow(styleText('board.styleLabel', '标签'), true);
    switchRow.appendChild(createStyleSwitch(!!style.showName,
        styleText('board.styleShowLabel', '显示标签'),
        style.showName ? styleText('board.styleShowLabel', '显示标签') : styleText('board.styleHideLabel', '不显示标签'),
        () => handlers.showName(!style.showName)));
    if (options.showHide !== false) {
        const hidden = style.visible === false;
        appendStyleControl(switchRow, styleText('board.styleHide', '隐藏'),
            createStyleSwitch(hidden, styleText('board.styleHideObject', '隐藏对象'),
                hidden ? styleText('board.styleRestoreObjectTip', '已隐藏，点一下恢复显示')
                    : styleText('board.styleHideThisObjectTip', '点一下隐藏这个对象'),
                () => handlers.visible(hidden)));
    }

    // 字号 + 位数 同一行
    const numberRow = addRow(styleText('board.styleMetricFontSize', '字号'), true);
    numberRow.appendChild(createInlineNumber(style.fontSize, 6, 72, value => handlers.fontSize(value)));
    appendStyleControl(numberRow, styleText('board.styleMetricDecimals', '位数'),
        createInlineNumber(style.decimals, 0, 15, value => handlers.decimals(value)));

    // 面积：透明度滑动条单独一行
    if (showOpacity) {
        const opacityRow = addRow(styleText('board.styleMetricOpacity', '透明度'));
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = 0;
        slider.max = 100;
        slider.value = Math.round((style.fillOpacity ?? 0.1) * 100);
        slider.className = 'style-metric-slider';
        // 拖动中只预览不记快照，松开（change）才记一步，避免大幅调节要连续撤回
        slider.addEventListener('input', () => handlers.opacity(Number(slider.value) / 100, true));
        slider.addEventListener('change', () => handlers.opacity(Number(slider.value) / 100, false));
        opacityRow.appendChild(slider);
    }
}

/** 关闭所有样式弹层 过程函数 */
function closeAllStylePopups() {
    document.querySelectorAll('.style-popup.open').forEach(node => node.remove());
}

/**
 * 测量对象的样式弹层（移动工具的「调整对象样式」/ 预设样式共用） 过程函数
 * @param {Object} anchor 定位按钮
 * @param {Object} options {key, get, apply, showHide}
 * @returns {Function} 重画函数
 */
function openMetricStylePopup(anchor, options) {
    closeAllStylePopups();
    const popup = document.createElement('div');
    popup.className = 'board-popup style-popup open';
    popup.dataset.key = options.key || 'metricObject';
    popup.addEventListener('click', event => event.stopPropagation());
    document.body.appendChild(popup);
    const draw = () => {
        const style = options.get();
        popup.innerHTML = '';
        buildMetricStyleRows(popup, style, {
            color: (button, live) => {
                let picked = style.color;
                const commit = () => { options.apply({color: picked}, false); draw(); };
                pickStyleColor(style.color,
                    value => { picked = value; button.style.backgroundColor = value; options.apply({color: value}, true); },
                    commit);
            },
            width: value => { options.apply({width: value}, false); draw(); },
            angleRadius: value => { options.apply({angleRadiusLevel: value}, false); draw(); },
            fontSize: value => { options.apply({fontSize: value}, false); draw(); },
            decimals: value => { options.apply({decimals: value}, false); draw(); },
            opacity: (value, live) => { options.apply({fillOpacity: value}, live); if (!live) draw(); },
            showName: value => { options.apply({showName: value}, false); draw(); },
            visible: value => { options.apply({visible: value}, false); draw(); },
        }, {showHide: options.showHide !== false});
        if (options.resetDefault) {
            const row = document.createElement('div');
            row.className = 'style-popup-row';
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'style-popup-option style-popup-reset';
            button.textContent = styleText('board.styleRestoreDefault', '恢复默认');
            button.addEventListener('click', () => { options.resetDefault(); draw(); });
            row.appendChild(button);
            popup.appendChild(row);
        }
    };
    draw();
    popup.style.visibility = 'hidden';
    const rect = anchor.getBoundingClientRect();
    const box = popup.getBoundingClientRect();
    popup.style.position = 'fixed';
    popup.style.left = `${Math.max(8, Math.min(rect.left, Math.max(8, window.innerWidth - box.width - 8)))}px`;
    const above = rect.top - box.height - 8;
    popup.style.top = `${above >= 8 ? above : Math.min(rect.bottom + 8, Math.max(8, window.innerHeight - box.height - 8))}px`;
    popup.style.visibility = 'visible';
    return draw;
}

/** 测量工具的预设样式弹层：按当前小项使用长度 / 角度 / 面积各自独立的预设 过程函数 */
function openMetricStyleConfig() {
    if (typeof geometryStyle === 'undefined') return;
    const presetKey = typeof geombpStylePresets !== 'undefined'
        ? geombpStylePresets.metricPresetKey(
            subTool === 'metricAngle' ? 'd' : subTool === 'metricArea' ? 'a' : 'l'
        )
        : (subTool === 'metricAngle' ? 'metricAngle' : subTool === 'metricArea' ? 'metricArea' : 'metricLength');
    if (!geometryStyle[presetKey]) {
        geometryStyle[presetKey] = typeof geombpStylePresets !== 'undefined'
            ? geombpStylePresets.defaultsOf(presetKey) : {};
    }
    const preset = geometryStyle[presetKey];
    const anchor = document.getElementById('button-metric-metricStyle');
    if (!anchor) return;
    openMetricStylePopup(anchor, {
        key: `metricStyle-${presetKey}`,
        // 按当前小项只显示对应选项：长度没有角弧半径 / 透明度，角度没有透明度，面积没有角弧半径
        get: () => Object.assign({}, preset, {
            metricType: subTool === 'metricAngle' ? 'd' : subTool === 'metricArea' ? 'a' : 'l',
            visible: true,
        }),
        apply: patch => {
            Object.assign(preset, patch);
            saveStylePresets(geometryStyle);
            // 预设按钮本身就是预览：改完立刻重画画布上的图标
            if (typeof drawMetricStyle === 'function') drawMetricStyle();
        },
        resetDefault: () => {
            resetStylePreset(presetKey);
            if (typeof drawMetricStyle === 'function') drawMetricStyle();
            if (typeof boardToast === 'function') boardToast(styleText('board.styleRestored', '已恢复默认'));
        },
        showHide: false,
    });
}

function renderMetricStyleControls(container, element, onChange) {
    const targetId = typeof element.getId === 'function' ? element.getId() : null;
    const current = () => (targetId && typeof geometryManager !== 'undefined' && geometryManager.get(targetId)) || element;
    const holder = document.createElement('div');
    holder.className = 'style-inline-holder';
    container.appendChild(holder);
    const done = () => {
        if (typeof drawContent === 'function') drawContent();
        if (typeof onChange === 'function') onChange();
    };
    const draw = () => {
        const target = current();
        holder.innerHTML = '';
        buildMetricStyleRows(holder, {
            color: target.getColor(),
            width: target.getWidth() || 1,
            fontSize: target.getFontSize(),
            decimals: target.getDecimals(),
            fillOpacity: target.getFillOpacity?.(),
            angleRadiusLevel: target.getAngleRadiusLevel?.(),
            showName: target.getShowName(),
            visible: target.getVisible(),
            metricType: target.getMetricType(),
        }, {
            color: (button, live) => {
                let picked = target.getColor();
                pickStyleColor(picked,
                    value => { picked = value; current().modifyColor(value); button.style.backgroundColor = value; },
                    () => { current().modifyColor(picked); draw(); done(); });
            },
            width: value => { current().modifyWidth(value); draw(); done(); },
            angleRadius: value => { current().modifyAngleRadiusLevel(value); draw(); done(); },
            fontSize: value => { current().modifyFontSize(value); draw(); done(); },
            decimals: value => { current().modifyDecimals(value); draw(); done(); },
            opacity: (value, live) => {
                current().modifyFillOpacity(value);
                if (typeof drawContent === 'function') drawContent();
                // 只有松手这一次才走 onChange（其中会 notifyStorageChange 记快照）
                if (!live && typeof onChange === 'function') onChange();
            },
            showName: value => { current().modifyShowName(value); draw(); done(); },
            visible: value => { setElementVisible(current(), value); draw(); done(); },
        }, {showHide: true});
    };
    draw();
}

function renderInlineStyleControls(container, element, onChange, readOnly) {
    // 撤销 / 重做会把图形整批重建（重新解析 gmt 文本），详情面板手里那个旧对象就脱离了画板，
    // 再调它的样式自然看不出变化 —— 所以一律按 id 现取当前对象，不缓存引用
    const targetId = typeof element.getId === 'function' ? element.getId() : null;
    const current = () => (targetId && typeof geometryManager !== 'undefined' && geometryManager.get(targetId)) || element;
    // 网格当作一整块：详情面板里改样式要一次改到所有格线（与画布上的样式弹层同一口径）——
    // 只改「手上这一条」的话，看起来就是「只能调最底下那条格线」
    const isGrid = typeof window.isGridObjectId === 'function' && window.isGridObjectId(targetId);
    const targetsOf = () => (isGrid && typeof geometryElementLists !== 'undefined' && geometryElementLists.grid
        ? [...geometryElementLists.grid].filter(id => /^gS[XY]\d+$/.test(id)).map(id => geometryManager.get(id)).filter(Boolean)
        : [current()]);
    const each = fn => targetsOf().forEach(fn);
    const done = patch => {
        // 网格样式只认 gmt 里的 #gridstyle= 那一行（记录里不写 styles）：改完追平它。
        // 改色时把选中的颜色直接传过去 —— 回头读对象的颜色会读成标记显示色（见 syncGridStyle）
        if (isGrid && window.boardGmt?.syncGridStyle) window.boardGmt.syncGridStyle(patch && patch.color);
        if (typeof onChange === 'function') onChange();
    };
    // 控件只在自己这一层里重画：直接清空容器会把同一列里别的行（例如「有效性」）一起清掉
    const holder = document.createElement('div');
    holder.className = 'style-inline-holder';
    container.appendChild(holder);
    const draw = () => {
        const target = current();
        holder.innerHTML = '';
        const isPoint = target.getType() === 'point';
        // 线段才谈得上记号（直线 / 射线 / 圆没有中央记号）
        const isSegment = !isPoint && target.getType() === 'line' && target.getDrawType?.() === 'lineSegment';
        const addRow = title => {
            const row = document.createElement('div');
            row.className = 'style-popup-row';
            const label = document.createElement('span');
            label.className = 'style-popup-title';
            label.textContent = title;
            row.appendChild(label);
            holder.appendChild(row);
            return row;
        };

        // 只读展示（游玩界面不允许改样式）：色块 + 文字，控件不可点
        if (readOnly) {
            const roColorRow = addRow(styleText('board.styleColor', '颜色'));
            const swatch = document.createElement('span');
            swatch.className = 'style-popup-color';
            swatch.style.backgroundColor = target.getColor();
            roColorRow.appendChild(swatch);

            const roWidthRow = addRow(isPoint ? styleText('board.styleSize', '大小') : styleText('board.styleWidth', '粗细'));
            const widthText = document.createElement('span');
            widthText.className = 'style-inline-value';
            // 只读时直接写档位名（细 / 较细 / 中 / 较粗 / 粗），比裸数字好读
            widthText.textContent = styleWidthNameOf(target.getWidth() || 1, isPoint);
            roWidthRow.appendChild(widthText);

            // 标签与虚线并排一行（虚线只有直线与圆有）
            const roLabelRow = addRow(styleText('board.styleLabel', '标签'));
            roLabelRow.classList.add('style-popup-row-pair');
            const labelText = document.createElement('span');
            labelText.className = 'style-inline-value';
            labelText.textContent = target.getShowName() ? styleText('board.styleShown', '显示') : styleText('board.styleNotShown', '不显示');
            roLabelRow.appendChild(labelText);
            if (!isPoint) {
                const dashText = document.createElement('span');
                dashText.className = 'style-inline-value';
                dashText.textContent = target.getDashed() ? styleText('board.styleYes', '是') : styleText('board.styleNo', '否');
                appendStyleControl(roLabelRow, styleText('board.styleDashed', '虚线'), dashText);
            }

            // 隐藏：只读档位里这一项是**可用**的（游玩模式也能藏 / 显示自己画的图形）；
            // 题面对象（给定 / 关卡自带 / 所求）与「关卡自己藏起来的图形」不给动，开关置灰。
            // 判据：游玩页用 playHideAllowed、画板等用 boardHideAllowed；外加「现在看不见、
            // 又不在 hidden 集合里」＝关卡预绘制就藏着的，同样不给动
            const roHideRow = addRow(styleText('board.styleHide', '隐藏'));
            const allowHide = typeof playHideAllowed === 'function' ? playHideAllowed
                : (typeof window.boardHideAllowed === 'function' ? window.boardHideAllowed : null);
            const playerControlled = typeof geometryElementLists !== 'undefined' && geometryElementLists.hidden
                ? geometryElementLists.hidden.has(targetId) : false;
            const canHide = (allowHide ? allowHide(targetId) : true) && (target.getVisible() || playerControlled);
            const hideSwitch = createStyleSwitch(!target.getVisible(), styleText('board.styleHide', '隐藏'),
                target.getVisible() ? styleText('board.styleHideThisTip', '点一下隐藏这个图形') : styleText('board.styleShowThisTip', '已隐藏，点一下显示'),
                () => {
                    if (!canHide) return;
                    const item = current();
                    const next = !item.getVisible();
                    if (typeof setPlayElementVisible === 'function') setPlayElementVisible(item, next);
                    else setElementVisible(item, next);
                    draw();
                });
            if (!canHide) hideSwitch.classList.add('disable');
            roHideRow.appendChild(hideSwitch);
            return;
        }

        // 颜色：被标记的对象显示它自己的样式色（黑 / 蓝 / 金是写死的标记显示色，不是样式色）
        const colorRow = addRow(styleText('board.styleColor', '颜色'));
        const colorButton = document.createElement('button');
        colorButton.type = 'button';
        colorButton.className = 'style-popup-color';
        const own = ownStyleOfElement(current());
        colorButton.style.backgroundColor = own ? own.color : target.getColor();
        colorButton.setAttribute('aria-label', styleText('board.stylePickColor', '选择颜色'));
        colorButton.addEventListener('click', () => {
            const ownAtClick = ownStyleOfElement(current());
            let picked = ownAtClick ? ownAtClick.color : current().getColor();
            const applyColor = live => {
                each(item => item.modifyColor(picked));
                // 拖动取色时也要立刻反映：预览色块跟着变，画布立即重绘（与弹层那套一致）
                colorButton.style.backgroundColor = picked;
                if (typeof drawContent === 'function') drawContent();
                if (!live) done({color: picked});
            };
            pickStyleColor(picked, color => { picked = color; applyColor(true); }, () => applyColor(false));
        });
        colorRow.appendChild(colorButton);

        // 粗细 / 大小（挡位条）
        const widthRow = addRow(isPoint ? styleText('board.styleSize', '大小') : styleText('board.styleWidth', '粗细'));
        const width = target.getWidth() || 1;
        addWidthBar(widthRow, width, isPoint, value => {
            each(item => item.modifyWidth(value));
            draw();
            done();
        });

        // 标签开关，虚线与它并排在同一行（只有直线与圆有）：开 = 画成虚线，各模式默认关
        // 网格（格线）不给「标签」开关：那一行只剩虚线（与画布上的样式弹层同一口径）
        const dashedLabel = styleText('board.styleDashed', '虚线');
        const dashedOnTip = styleText('board.styleDashedOnTip', '虚线，点一下变回实线');
        const dashedOffTip = styleText('board.styleDashedOffTip', '实线，点一下变虚线');
        if (isGrid) {
            const gridDashed = target.getDashed();
            appendStyleControl(addRow(dashedLabel), dashedLabel, createStyleSwitch(gridDashed, dashedLabel, gridDashed ? dashedOnTip : dashedOffTip,
                () => { each(item => item.modifyDashed(!item.getDashed())); draw(); done(); }));
        } else {
            // 一行最多放 2 个开关：
            //   点：标签 隐藏 / 标签角
            //   线 / 圆：标签 虚线 / 隐藏（记号） / 标签角
            const labelSwitch = () => createStyleSwitch(!!target.getShowName(), styleText('board.styleShowLabel', '显示标签'),
                target.getShowName() ? styleText('board.styleShowLabel', '显示标签') : styleText('board.styleHideLabel', '不显示标签'),
                () => { const item = current(); item.modifyShowName(!item.getShowName()); draw(); done(); });
            const dashedSwitch = () => {
                const dashed = target.getDashed();
                return createStyleSwitch(dashed, dashedLabel, dashed ? dashedOnTip : dashedOffTip,
                    () => { const item = current(); item.modifyDashed(!item.getDashed()); draw(); done(); });
            };
            const hideSwitch = () => createStyleSwitch(!target.getVisible(),
                styleText('board.styleHideObject', '隐藏对象'),
                target.getVisible() ? styleText('board.styleHideThisObjectTip', '点一下隐藏这个对象') : styleText('board.styleRestoreObjectTip', '已隐藏，点一下恢复显示'),
                () => { const item = current(); setElementVisible(item, !item.getVisible()); draw(); done(); });

            const row1 = addRow(styleText('board.styleLabel', '标签'));
            row1.classList.add('style-popup-row-pair');
            row1.appendChild(labelSwitch());
            if (isPoint) {
                appendStyleControl(row1, styleText('board.styleHide', '隐藏'), hideSwitch());
            } else {
                appendStyleControl(row1, dashedLabel, dashedSwitch());
                const row2 = addRow(styleText('board.styleHide', '隐藏'));
                row2.classList.add('style-popup-row-pair');
                row2.appendChild(hideSwitch());
                if (isSegment) {
                    // 元素一览详情高度有限，记号下拉往上展开，避免超出框底
                    appendStyleControl(row2, styleText('board.styleMark', '记号'),
                        createMarkSelect(target.getMark ? target.getMark() : 0, value => {
                            each(item => item.modifyMark(value));
                            draw();
                            done();
                        }, {openUp: true}));
                }
            }
            // 点 / 线 / 圆的标签位置角度滑动条独占下一行（0° 正右方、顺时针为正、默认 -45°）
            if (['point', 'line', 'circle'].includes(target.getType())) {
                holder.appendChild(createLabelAngleSlider(
                    typeof target.getLabelAngle === 'function' ? target.getLabelAngle() : -45,
                    (angle, live) => {
                        each(item => item.modifyLabelAngle(angle));
                        if (typeof drawContent === 'function') drawContent();
                        if (!live) done();
                    }
                ));
            }
        }
    };
    draw();
    return draw;
}

/**
 * 调整对象样式按钮的可用状态 过程函数
 * 只在移动工具选中了对象时可用
 * @param {string} item 按钮标识
 */
function setObjectStyleAble(item) {
    const buttonDE = document.getElementById(`button-${tool}-${item}`);
    if (!buttonDE) return;
    const svg = buttonDE.querySelector('svg');
    if (!svg) return;
    if (getSelectedElement()) {
        buttonDE.classList.remove('disable');
        svg.classList.remove('disable');
        // 换选了别的对象：样式弹层直接收起（不跟着换内容、也不自动重开）。
        // 换选时选中栏会「先清空再选上」，中间那一下已经走到下面的清空分支把弹层收掉了；
        // 这里再按签名变化兜一次，保证「面板开着时改选」也一定收起来
        const opened = document.querySelector('.style-popup.open[data-key="object"]');
        if (opened && currentSelectionKey() !== objectStyleSelectionKey) closeObjectStylePopup();
    }else{
        buttonDE.classList.add('disable');
        svg.classList.add('disable');
        // 选中没了，已经展开的「调整对象样式」弹层也要收起来（撤销清掉选中时就是这条路径）
        closeObjectStylePopup();
    }
}

/**
 * 样式样例图形 过程函数
 * 用于样式按钮的预览：颜色、粗细（点的大小）、是否带标签、是否虚线
 * @param {string} type 'point' | 'line' | 'circle'
 * @param {Object} style {color, width, showName, dashed}
 * @returns {Object} SVG元素
 */
/**
 * 把线段记号画进样式样例 过程函数
 * 样例里的线是 45° 斜线，记号要沿线摆在中间：先把坐标系转到线方向，
 * 再按记号类型画竖线（1–3 道）或箭头（1–3 个）。线上本来就有横线，不用再画
 * @param {Object} svg 样例 svg
 * @param {number} mark 1–6
 * @param {number} width 粗细档位
 * @param {string} color 颜色
 */
function appendStyleSampleMark(svg, mark, width, color) {
    if (!mark) return;
    const NS = 'http://www.w3.org/2000/svg';
    const group = document.createElementNS(NS, 'g');
    group.setAttribute('transform', 'translate(50,50) rotate(-45)');
    const thickness = Math.max(2.2, 4.4 * width);
    const addLine = (x1, y1, x2, y2) => {
        const node = document.createElementNS(NS, 'line');
        node.setAttribute('x1', x1);
        node.setAttribute('y1', y1);
        node.setAttribute('x2', x2);
        node.setAttribute('y2', y2);
        node.setAttribute('stroke', color);
        node.setAttribute('stroke-width', thickness);
        node.setAttribute('stroke-linecap', 'round');
        group.appendChild(node);
    };
    if (mark >= 1 && mark <= 3) {
        for (let i = 0; i < mark; i++) {
            const x = (i - (mark - 1) / 2) * 9;
            addLine(x, -9, x, 9);
        }
    }else{
        const count = mark - 3;
        for (let i = 0; i < count; i++) {
            const x = (i - (count - 1) / 2) * 11;
            const node = document.createElementNS(NS, 'polyline');
            node.setAttribute('points', `${x - 5},-6 ${x + 1},0 ${x - 5},6`);
            node.setAttribute('fill', 'none');
            node.setAttribute('stroke', color);
            node.setAttribute('stroke-width', thickness);
            node.setAttribute('stroke-linecap', 'round');
            node.setAttribute('stroke-linejoin', 'round');
            group.appendChild(node);
        }
    }
    svg.appendChild(group);
}

/**
 * 样式样例 过程函数
 * @param {string} type 'point' | 'line' | 'circle'
 * @param {Object} style 样式预设（geometryStyle[type]）
 * @param {{showMark?: boolean}} [options] showMark=false 时不画线段记号（直线 / 射线用）
 * @returns {Object} SVG 元素
 */
function createStyleSample(type, style, options = {}) {
    const svgNS = "http://www.w3.org/2000/svg";
    // 记号只有线段有：直线 / 射线与线段共用 geometryStyle.line，但它们的按钮预览不该画记号
    const showMark = options.showMark !== false;
    const width = style.width || 1;
    const dark = typeof window !== 'undefined' && window.Theme?.currentTheme() === 'dark';
    const isBlack = typeof style.color === 'string'
        && ['#191919', 'rgb(25, 25, 25)', 'rgb(25,25,25)'].includes(style.color.trim().toLowerCase());
    // 深色底上显示成黑色的图形加一圈白边（与标签描边同口径），样式色仍是黑，只是便于看清
    const halo = dark && isBlack ? '#ffffff' : null;
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.classList.add('svg-icon');

    if (type === 'point') {
        // 点的大小：半径按倍数放大，内部留白与画布上的点一致；点放在图标正中
        const radius = 16 * width;
        const outer = document.createElementNS(svgNS, "circle");
        outer.setAttribute("cx", 50);
        outer.setAttribute("cy", 50);
        outer.setAttribute("r", radius);
        outer.setAttribute("fill", style.color);
        outer.setAttribute("stroke", halo || "none");
        if (halo) outer.setAttribute("stroke-width", "3");
        svg.appendChild(outer);

        const inner = document.createElementNS(svgNS, "circle");
        inner.setAttribute("cx", 50);
        inner.setAttribute("cy", 50);
        inner.setAttribute("r", radius / 2);
        inner.setAttribute("fill", dark ? "#000000" : "#ffffff");
        inner.setAttribute("stroke", "none");
        svg.appendChild(inner);

        // 标签按 labelAngle 围绕点实时预览（0° 正右方、顺时针为正、默认 -45° 即右上）
        if (style.showName) {
            const angleDeg = typeof style.labelAngle === 'number' ? style.labelAngle : -45;
            const rad = angleDeg * Math.PI / 180;
            const dist = 32;
            const lx = 50 + Math.cos(rad) * dist;
            const ly = 50 + Math.sin(rad) * dist;
            const label = createStyleSampleLabel('A', lx, ly, style.color);
            label.setAttribute('text-anchor', 'middle');
            label.setAttribute('dominant-baseline', 'central');
            svg.appendChild(label);
        }
    }else if (type === 'line') {
        // 45° 斜线，穿过图标中心；标签放在右下角
        const makeLine = (stroke, strokeWidth) => {
            const line = document.createElementNS(svgNS, "line");
            line.setAttribute("x1", 14);
            line.setAttribute("y1", 86);
            line.setAttribute("x2", 86);
            line.setAttribute("y2", 14);
            line.setAttribute("stroke", stroke);
            line.setAttribute("stroke-width", strokeWidth);
            line.setAttribute("stroke-linecap", "round");
            if (style.dashed) line.setAttribute("stroke-dasharray", `${18 * width} ${13 * width}`);
            return line;
        };
        if (halo) svg.appendChild(makeLine(halo, 6 * width + 4));
        svg.appendChild(makeLine(style.color, 6 * width));
        // 线段记号：原来样例只画了线本身，预设里选了记号也看不出来
        if (showMark && style.mark) appendStyleSampleMark(svg, style.mark, width, style.color);
        if (style.showName) svg.appendChild(createStyleSampleLabel('a', 60, 80, style.color));
    }else if (type === 'circle') {
        const makeCircle = (stroke, strokeWidth) => {
            const circle = document.createElementNS(svgNS, "circle");
            circle.setAttribute("cx", 50);
            circle.setAttribute("cy", 50);
            circle.setAttribute("r", 34);
            circle.setAttribute("stroke", stroke);
            circle.setAttribute("stroke-width", strokeWidth);
            circle.setAttribute("fill", "transparent");
            circle.setAttribute("stroke-linecap", "round");
            if (style.dashed) circle.setAttribute("stroke-dasharray", `${18 * width} ${13 * width}`);
            return circle;
        };
        if (halo) svg.appendChild(makeCircle(halo, 6 * width + 4));
        svg.appendChild(makeCircle(style.color, 6 * width));
        if (style.showName) svg.appendChild(createStyleSampleLabel('c', 52, 62, style.color));
    }
    return svg;
}

/**
 * 样式样例中的标签 过程函数
 * @param {string} text 标签文字
 * @param {number} x 
 * @param {number} y 
 * @param {string} color 
 * @returns {Object} SVG元素
 */
/**
 * 测量预设按钮的示例图：按当前预设画出长度 / 角度 / 面积的合体预览
 * 颜色、粗细、角弧半径、透明度、标签都在这一张图上体现
 */
function createMetricStyleSample(kind, style) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const width = style.width || 0.5;
    const color = style.color || '#008000';
    const decimals = style.decimals ?? 2;
    // 只示意小数位数（.2 / .5 / .15），不再写完整数值 —— 位数一大就会顶出图标
    const sampleText = `.${decimals}${kind === 'd' ? '°' : ''}`;
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 100 100');
    svg.classList.add('svg-icon');
    const paint = (node, dashed) => {
        node.setAttribute('stroke', color);
        node.setAttribute('stroke-width', 4 * width);
        node.setAttribute('fill', 'none');
        node.setAttribute('stroke-linecap', 'round');
        node.setAttribute('stroke-linejoin', 'round');
        if (dashed) node.setAttribute('stroke-dasharray', '8 6');
        return node;
    };
    if (kind === 'a') {
        // 不规则四边形（与画布 / 元素一览的面积图标同一形状），四边留出余量
        const points = '14,81 86,81 72,21 33,37';
        // 浅灰实底：填充透明度越低越接近灰底，高低对比一眼能看出
        const backdrop = document.createElementNS(svgNS, 'polygon');
        backdrop.setAttribute('points', points);
        backdrop.setAttribute('class', 'metric-area-backdrop');
        backdrop.setAttribute('fill', '#dfe6e9');
        backdrop.setAttribute('fill-opacity', '0.85');
        backdrop.setAttribute('stroke', 'none');
        svg.appendChild(backdrop);
        const polygon = document.createElementNS(svgNS, 'polygon');
        polygon.setAttribute('points', points);
        polygon.setAttribute('fill', color);
        polygon.setAttribute('fill-opacity', String(style.fillOpacity ?? 0.1));
        paint(polygon, true);   // 边是虚线
        svg.appendChild(polygon);
        if (style.showName !== false) {
            svg.appendChild(createStyleSampleLabel(sampleText, 38, 65, color, style.fontSize, 20));
        }
        // 透明度百分比：拖滑块时这个数字直接变，小图标上也看得出差别
        const alphaLabel = createStyleSampleLabel(
            `${Math.round((style.fillOpacity ?? 0.1) * 100)}%`, 16, 22, '#7f8c8d', 14, 14);
        alphaLabel.setAttribute('font-weight', 'normal');
        svg.appendChild(alphaLabel);
    } else if (kind === 'd') {
        const rays = document.createElementNS(svgNS, 'path');
        rays.setAttribute('d', 'M 14 80 L 86 80 M 14 80 L 78 22');
        paint(rays, true);      // 两边是虚线
        svg.appendChild(rays);
        const radius = [8, 12, 16, 20, 24][Math.max(1, Math.min(5, style.angleRadiusLevel || 3)) - 1];
        const arc = document.createElementNS(svgNS, 'path');
        arc.setAttribute('d', `M ${14 + radius} 80 A ${radius} ${radius} 0 0 0 ${14 + radius * 0.71} ${80 - radius * 0.71}`);
        paint(arc, false);      // 角弧实线
        svg.appendChild(arc);
        if (style.showName !== false) {
            // 写在角弧外侧（沿角平分线再远一点）
            const bis = Math.PI / 4;
            svg.appendChild(createStyleSampleLabel(sampleText,
                30 + (radius + 12) * Math.cos(bis) - 4,
                83 - (radius + 12) * Math.sin(bis) + 5, color, style.fontSize, 20));
        }
    } else {
        const line = document.createElementNS(svgNS, 'line');
        line.setAttribute('x1', 16);
        line.setAttribute('y1', 65);
        line.setAttribute('x2', 84);
        line.setAttribute('y2', 65);
        paint(line, true);      // 虚线；长度图标不加两端 | 记号
        svg.appendChild(line);
        if (style.showName !== false) {
            svg.appendChild(createStyleSampleLabel(sampleText, 36, 49, color, style.fontSize, 20));
        }
    }
    return svg;
}

/** 刷新测量预设按钮的图标（随当前小项画长度 / 角度 / 面积） 过程函数 */
function drawMetricStyle() {
    const button = document.getElementById('button-metric-metricStyle');
    if (!button) return;
    const kind = subTool === 'metricAngle' ? 'd' : subTool === 'metricArea' ? 'a' : 'l';
    const presetKey = typeof geombpStylePresets !== 'undefined'
        ? geombpStylePresets.metricPresetKey(kind)
        : (kind === 'd' ? 'metricAngle' : kind === 'a' ? 'metricArea' : 'metricLength');
    const preset = (typeof geometryStyle !== 'undefined' && geometryStyle[presetKey]) || {};
    button.innerHTML = '';
    button.appendChild(createMetricStyleSample(kind, preset));
}

function createStyleSampleLabel(text, x, y, color, fontSize, baseSize) {
    const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
    label.setAttribute("x", x);
    label.setAttribute("y", y);
    // 字号以 15px 为基准等比缩放（测量对象的样例文字才会跟着字号变）
    const size = (baseSize || 34) * ((fontSize || 15) / 15);
    label.setAttribute("font-size", String(Math.round(size * 10) / 10));
    label.setAttribute("font-weight", "bold");
    label.setAttribute("fill", color);
    // 深色底上的黑色标签加一圈白边（与画布标签的描边一致），样式色仍为黑
    const dark = typeof window !== 'undefined' && window.Theme?.currentTheme() === 'dark';
    const isBlack = typeof color === 'string'
        && ['#191919', 'rgb(25, 25, 25)', 'rgb(25,25,25)'].includes(color.trim().toLowerCase());
    if (dark && isBlack) {
        label.setAttribute("stroke", "#ffffff");
        label.setAttribute("stroke-width", "3");
        label.setAttribute("paint-order", "stroke");
        label.setAttribute("stroke-linejoin", "round");
    } else {
        label.setAttribute("stroke", "none");
    }
    label.textContent = text;
    return label;
}
