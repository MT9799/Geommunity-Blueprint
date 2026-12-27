/* record-manager.js */
/**
 * 首页「清除缓存」 模块
 *
 * 列出本机保存的全部作图记录（数据见 recordStore.js），逐级分组：
 * 模式（画板 / 制题器 / 求解器 / 关卡游玩 / 试玩）→ 关卡游玩再按 关卡包 → 关卡。
 * 每条记录的可用操作与画板的历史记录界面一致：重命名 / 导出（查看 gmt 代码、导出为 gmt 文件）/ 删除，
 * 右上角「多选」进去以后可以全选、批量导出（合并成一份）、批量删除。
 * 首页没有画布，所以不提供「载入记录」。
 */
(function (global) {
    const store = global.recordStore;

    /**
     * 关闭首页弹窗 过程函数
     * 先加 .closing 播退场动画，再移除（样式见 index.html 里的 view-fade-out / view-dialog-out）
     * @param {HTMLElement} element
     */
    function dismissRecordOverlay(element) {
        if (!element || element.classList.contains('closing')) return;
        element.classList.add('closing');
        setTimeout(() => element.remove(), 160);
    }

    const MODE_ORDER = ['normal', 'maker', 'solver', 'level', 'maker-play'];
    const MODE_LABEL = {
        normal: 'index.recordModeNormal',
        maker: 'index.recordModeMaker',
        solver: 'index.recordModeSolver',
        level: 'index.recordModeLevel',
        'maker-play': 'index.recordModeTestPlay',
    };

    const ICON = {
        // 全选：三行，每行一个「√」加一短横 —— 整个列表都被勾上了
        selectAll: '<svg viewBox="0 0 200 200">'
            + '<polyline points="18 40, 38 60, 76 22" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'
            + '<line x1="94" y1="42" x2="180" y2="42" stroke-width="10" fill="none" stroke-linecap="round"/>'
            + '<polyline points="18 98, 38 118, 76 80" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'
            + '<line x1="94" y1="100" x2="180" y2="100" stroke-width="10" fill="none" stroke-linecap="round"/>'
            + '<polyline points="18 156, 38 176, 76 138" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'
            + '<line x1="94" y1="158" x2="180" y2="158" stroke-width="10" fill="none" stroke-linecap="round"/></svg>',
        edit: '<svg viewBox="0 0 200 200">'
            + '<polygon points="30 150, 45 110, 130 25, 165 60, 80 145" fill="none" stroke-width="10" stroke-linejoin="round"/>'
            + '<line x1="115" y1="40" x2="150" y2="75" stroke-width="10"/></svg>',
        export: '<svg viewBox="0 0 200 200">'
            + '<polyline points="40 75, 100 27, 160 75" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'
            + '<line x1="100" y1="27" x2="100" y2="150" stroke-width="10" stroke-linecap="round"/>'
            + '<line x1="45" y1="162" x2="155" y2="162" stroke-width="10" stroke-linecap="round"/></svg>',
        remove: '<svg viewBox="0 0 200 200">'
            + '<line x1="30" y1="60" x2="170" y2="60" fill="none" stroke-width="10" stroke-linecap="round"/>'
            + '<line x1="60" y1="40" x2="140" y2="40" fill="none" stroke-width="10" stroke-linecap="round"/>'
            + '<line x1="75" y1="80" x2="80" y2="150" fill="none" stroke-width="10" stroke-linecap="round"/>'
            + '<line x1="125" y1="80" x2="120" y2="150" fill="none" stroke-width="10" stroke-linecap="round"/>'
            + '<polyline points="50 60, 60 170, 140 170, 150 60" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        select: '<svg viewBox="0 0 200 200">'
            + '<rect x="35" y="35" width="130" height="130" rx="20" fill="none" stroke-width="10"/>'
            + '<polyline points="65 102, 92 130, 140 70" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>',
        // 退出多选：同一个勾选框加一道斜杠，与「多选」区分开
        exit: '<svg viewBox="0 0 200 200">'
            + '<rect x="35" y="35" width="130" height="130" rx="20" fill="none" stroke-width="10"/>'
            + '<polyline points="65 102, 92 130, 140 70" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>'
            + '<line x1="45" y1="155" x2="155" y2="45" stroke-width="10" stroke-linecap="round"/></svg>',
        close: '<svg viewBox="0 0 24 24">'
            + '<line x1="5" y1="5" x2="19" y2="19" stroke-width="2" stroke-linecap="round"/>'
            + '<line x1="19" y1="5" x2="5" y2="19" stroke-width="2" stroke-linecap="round"/></svg>',
        // 代码框右上角的复制 / 已复制图标
        copy: '<svg viewBox="0 0 24 24">'
            + '<rect x="9" y="9" width="11" height="11" rx="2" stroke-width="1.8"/>'
            + '<path d="M5 15V6a2 2 0 0 1 2-2h9" stroke-width="1.8" stroke-linecap="round"/></svg>',
        check: '<svg viewBox="0 0 24 24">'
            + '<polyline points="4 12, 10 18, 20 6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    };

    const text = (key, fallback) => (typeof t === 'function' ? t(key) : (fallback || key));

    let mask = null;
    let body = null;
    let toolbar = null;
    let multi = false;
    const selected = new Set();
    // 关卡名 / 包名（点开「清除缓存」时才去取，取到之前先显示 id）
    let levelTitles = null;
    let presetSettingsMask = null;

    const PRESET_TYPES = [
        {id: 'point', label: 'index.presetPoint'},
        {id: 'line', label: 'index.presetLine'},
        {id: 'circle', label: 'index.presetCircle'},
        {id: 'metricLength', label: 'index.presetLength'},
        {id: 'metricAngle', label: 'index.presetAngle'},
        {id: 'metricArea', label: 'index.presetArea'},
    ];
    const PRESET_FIELDS = {
        color: 'board.styleColor', width: 'board.styleWidth', fontSize: 'board.styleMetricFontSize',
        decimals: 'board.styleMetricDecimals', fillOpacity: 'board.styleMetricOpacity',
        angleRadiusLevel: 'board.styleMetricRadius', showName: 'board.styleLabel', dashed: 'board.styleDashed',
        mark: 'board.styleMark', colorChoice: 'board.styleColorMode',
        labelAngle: 'board.styleLabelAngle',
    };

    function presetText(key, fallback) {
        return text(PRESET_FIELDS[key] || key, fallback);
    }

    /**
     * 首页预设预览：直接复用画板预设按钮的正式样例函数。
     * 这样点与测量样例的结构完全一致：圆空心、长度无端点竖线、角度弧线和面积虚线边都由同一处维护。
     */
    function presetPreviewSvg(type, preset) {
        // autoPlayMode 的实际绘制颜色与预设色不同，统一走画板按钮的同款换算
        const previewStyle = typeof geombpStylePresets !== 'undefined'
            ? geombpStylePresets.sampleStyleOf(type, preset) : Object.assign({}, preset);
        let svg;
        if (type === 'metricLength') {
            svg = createMetricStyleSample('l', previewStyle);
        } else if (type === 'metricAngle') {
            svg = createMetricStyleSample('d', previewStyle);
        } else if (type === 'metricArea') {
            svg = createMetricStyleSample('a', previewStyle);
        } else {
            svg = createStyleSample(type, previewStyle, {showMark: true});
        }
        svg.style.width = '100%';
        svg.style.height = '100%';
        return svg;
    }

    /** 首页预设设定页 过程函数 */
    function openPresetSettings() {
        if (typeof geombpStylePresets === 'undefined') return;
        if (presetSettingsMask) return;
        const presets = geombpStylePresets.read();
        let activeType = PRESET_TYPES[0].id;
        const onKey = event => {
            if (event.key === 'Escape' && presetSettingsMask) {
                event.stopPropagation();
                closePresetSettings();
            }
        };
        const closePresetSettings = () => {
            document.removeEventListener('keydown', onKey, true);
            if (presetSettingsMask) dismissRecordOverlay(presetSettingsMask);
            presetSettingsMask = null;
        };
        presetSettingsMask = document.createElement('div');
        presetSettingsMask.className = 'rec-dialog-mask';
        presetSettingsMask.innerHTML = '<div class="preset-dialog-main"><header><strong></strong><span class="rec-tools"></span></header>'
            + '<div class="preset-dialog-body"><div class="preset-types"></div><div class="preset-detail">'
            + '<div class="preset-preview"><h3 class="preset-section-title"></h3><div class="preset-preview-canvas"></div><p class="preset-tip" hidden></p></div>'
            + '<div class="preset-info"><h3 class="preset-section-title"></h3><div class="preset-form"></div></div>'
            + '</div></div></div>';
        presetSettingsMask.querySelector('header strong').textContent = text('index.presetSettings');
        const titles = presetSettingsMask.querySelectorAll('.preset-section-title');
        titles[0].textContent = text('index.presetPreview');
        titles[1].textContent = text('index.presetInfo');
        const closeButton = document.createElement('button');
        closeButton.type = 'button';
        closeButton.className = 'rec-icon-button';
        closeButton.innerHTML = ICON.close;
        closeButton.setAttribute('aria-label', text('common.close', '关闭'));
        closeButton.addEventListener('click', closePresetSettings);
        presetSettingsMask.querySelector('.rec-tools').appendChild(closeButton);
        presetSettingsMask.addEventListener('click', event => { if (event.target === presetSettingsMask) closePresetSettings(); });
        document.addEventListener('keydown', onKey, true);
        document.body.appendChild(presetSettingsMask);

        const typeBox = presetSettingsMask.querySelector('.preset-types');
        const formBox = presetSettingsMask.querySelector('.preset-form');
        const previewBox = presetSettingsMask.querySelector('.preset-preview-canvas');

        const addField = (key, control, full = false) => {
            const field = document.createElement('label');
            field.className = 'preset-field';
            if (full) field.style.gridColumn = '1 / -1';
            const caption = document.createElement('span');
            caption.textContent = presetText(key, key);
            field.append(caption, control);
            formBox.appendChild(field);
        };
        const selectControl = (options, value, onChange) => {
            const select = document.createElement('select');
            options.forEach(([optionValue, label]) => {
                const option = document.createElement('option');
                option.value = String(optionValue);
                option.textContent = label;
                select.appendChild(option);
            });
            select.value = String(value);
            select.addEventListener('change', () => onChange(select.value));
            return select;
        };
        const numberControl = (value, min, max, step, onChange) => {
            const input = document.createElement('input');
            input.type = 'number';
            input.min = String(min);
            input.max = String(max);
            input.step = String(step);
            input.value = String(value);
            input.addEventListener('change', () => onChange(Number(input.value)));
            return input;
        };
        const checkControl = (checked, onChange) => {
            const wrap = document.createElement('label');
            wrap.className = 'preset-field preset-check';
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'preset-switch' + (checked ? ' active' : '');
            button.setAttribute('role', 'switch');
            button.setAttribute('aria-checked', checked ? 'true' : 'false');
            button.addEventListener('click', () => {
                const next = !button.classList.contains('active');
                button.classList.toggle('active', next);
                button.setAttribute('aria-checked', next ? 'true' : 'false');
                onChange(next);
            });
            wrap.appendChild(button);
            return {wrap, input: button};
        };
        const commit = key => value => {
            presets[activeType][key] = value;
            geombpStylePresets.write(presets);
            previewBox.replaceChildren(presetPreviewSvg(activeType, presets[activeType]));
        };

        const render = () => {
            const preset = presets[activeType];
            const tip = presetSettingsMask.querySelector('.preset-tip');
            tip.hidden = !['point', 'line', 'circle'].includes(activeType);
            if (!tip.hidden) tip.textContent = text('board.stylePresetModeTip');
            typeBox.replaceChildren();
            PRESET_TYPES.forEach(item => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'preset-type-button' + (item.id === activeType ? ' active' : '');
                button.textContent = text(item.label);
                button.addEventListener('click', () => { activeType = item.id; render(); });
                typeBox.appendChild(button);
            });
            formBox.replaceChildren();
            const hasColorChoice = ['point', 'line', 'circle'].includes(activeType);
            if (hasColorChoice) {
                addField('colorChoice', selectControl([
                    ['auto', text('board.colorAuto', '自动')],
                    ['color', text('board.styleColor', '颜色')],
                    ['autoPlayMode', text('board.colorAutoPlay', '关卡配色')],
                ], preset.colorChoice, commit('colorChoice')));
            }
            const color = document.createElement('input');
            color.type = 'color';
            color.value = preset.color || '#008000';
            color.addEventListener('input', () => commit('color')(color.value));
            addField('color', color);
            const show = checkControl(preset.showName !== false, commit('showName'));
            const widthControl = selectControl(
                geombpStylePresets.WIDTHS.map((value, index) => [value, `${index + 1}`]),
                preset.width, value => commit('width')(Number(value)));
            addField('width', widthControl);
            if (activeType === 'line' || activeType === 'circle') {
                // 标签、虚线、（线还有记号）共占第二行右格，在格内平分
                const group = document.createElement('div');
                group.className = 'preset-field preset-switch-group';
                const showField = document.createElement('div');
                showField.className = 'preset-field';
                const showCaption = document.createElement('span');
                showCaption.textContent = presetText('showName');
                showField.append(showCaption, show.wrap);
                const dashed = checkControl(!!preset.dashed, commit('dashed'));
                const dashField = document.createElement('div');
                dashField.className = 'preset-field';
                const dashCaption = document.createElement('span');
                dashCaption.textContent = presetText('dashed');
                dashField.append(dashCaption, dashed.wrap);
                group.append(showField, dashField);
                if (activeType === 'line') {
                    const markField = document.createElement('div');
                    markField.className = 'preset-field';
                    const markCaption = document.createElement('span');
                    markCaption.textContent = presetText('mark');
                    markField.append(markCaption, selectControl(
                        [0, 1, 2, 3, 4, 5, 6].map(value => [value, value === 0 ? '—' : String(value)]),
                        preset.mark || 0, value => commit('mark')(Number(value))));
                    group.appendChild(markField);
                }
                formBox.appendChild(group);
            } else if (activeType === 'point') {
                addField('showName', show.wrap);
            }
            // 点 / 线 / 圆的标签位置角度：滑条后面显示度数数值，滑动时实时刷新预览窗口
            // （0° 正右方、顺时针为正、默认 -45°）
            if (['point', 'line', 'circle'].includes(activeType)) {
                const value = typeof preset.labelAngle === 'number' ? preset.labelAngle : -45;
                const angleWrap = document.createElement('div');
                angleWrap.className = 'preset-angle-row';
                const angle = document.createElement('input');
                angle.type = 'range';
                angle.min = '-180';
                angle.max = '180';
                angle.step = '1';
                angle.value = String(value);
                const angleValue = document.createElement('span');
                angleValue.className = 'preset-angle-value';
                angleValue.textContent = `${value}°`;
                angle.addEventListener('input', () => {
                    const a = Number(angle.value);
                    angleValue.textContent = `${a}°`;
                    commit('labelAngle')(a);
                });
                angleWrap.append(angle, angleValue);
                addField('labelAngle', angleWrap, true);
            }
            if (activeType.startsWith('metric')) {
                // 字号与位数并排，少占一行
                addField('fontSize', numberControl(preset.fontSize || 15, 6, 72, 1, commit('fontSize')));
                addField('decimals', numberControl(preset.decimals ?? 2, 0, 15, 1, commit('decimals')));
                if (activeType === 'metricAngle') {
                    addField('angleRadiusLevel', selectControl([1, 2, 3, 4, 5].map(value => [value, String(value)]), preset.angleRadiusLevel || 3, value => commit('angleRadiusLevel')(Number(value))), true);
                }
                if (activeType === 'metricArea') {
                    const opacity = document.createElement('input');
                    opacity.type = 'range';
                    opacity.min = '0';
                    opacity.max = '1';
                    opacity.step = '0.05';
                    opacity.value = String(preset.fillOpacity ?? 0.1);
                    opacity.addEventListener('change', () => commit('fillOpacity')(Number(opacity.value)));
                    addField('fillOpacity', opacity, true);
                }
            }
            const reset = document.createElement('button');
            reset.type = 'button';
            reset.className = 'rec-preset-entry';
            reset.textContent = text('board.styleRestoreDefault');
            reset.addEventListener('click', () => {
                geombpStylePresets.reset(presets, activeType);
                render();
            });
            formBox.appendChild(reset);
            previewBox.replaceChildren(presetPreviewSvg(activeType, preset));
        };
        render();
    }


    /**
     * 下载一份文本 过程函数
     * @param {string} name
     * @param {string} content
     */
    function download(name, content) {
        const blob = new Blob([content], {type: 'text/plain'});
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    /**
     * 通用弹层 过程函数
     * @param {{title: string, body?: string, withInput?: boolean, buttons?: {label: string, action: Function}[]}} options
     * @returns {HTMLElement}
     */
    function dialog(options) {
        const shell = document.createElement('div');
        shell.className = 'rec-dialog-mask';
        shell.innerHTML = '<div class="rec-dialog"><div class="rec-dialog-head"><strong></strong></div><p class="rec-dialog-hint"></p>'
            + '<div class="rec-dialog-body"></div><div class="rec-dialog-actions"></div></div>';
        shell.querySelector('strong').textContent = options.title;
        const hint = shell.querySelector('.rec-dialog-hint');
        hint.textContent = options.body || '';
        if (!options.body) hint.remove();
        const bodyBox = shell.querySelector('.rec-dialog-body');
        if (options.withInput) {
            bodyBox.innerHTML = '<input class="rec-dialog-input" type="text" spellcheck="false">';
            bodyBox.querySelector('input').value = options.value || '';
        }else{
            bodyBox.remove();
        }
        const actions = shell.querySelector('.rec-dialog-actions');
        (options.buttons || []).forEach(button => {
            const element = document.createElement('button');
            element.type = 'button';
            element.textContent = button.label;
            element.addEventListener('click', () => { dismissRecordOverlay(shell); button.action?.(options.withInput ? shell : undefined); });
            actions.appendChild(element);
        });
        shell.addEventListener('click', event => { if (event.target === shell) dismissRecordOverlay(shell); });
        document.body.appendChild(shell);
        return shell;
    }

    /**
     * 确认 / 输入 / 代码 弹层 过程函数
     */
    function confirmDialog(title, onConfirm) {
        dialog({title: title, buttons: [
            {label: text('common.cancel', '取消')},
            {label: text('common.confirm', '确定'), action: onConfirm},
        ]});
    }

    function inputDialog(title, value, onSubmit) {
        const shell = dialog({title: title, withInput: true, value: value, buttons: [
            {label: text('common.cancel', '取消')},
        ]});
        const input = shell.querySelector('.rec-dialog-input');
        const confirm = document.createElement('button');
        confirm.type = 'button';
        confirm.textContent = text('common.confirm', '确定');
        confirm.addEventListener('click', () => {
            const result = input.value.trim();
            dismissRecordOverlay(shell);
            if (result) onSubmit(result);
        });
        shell.querySelector('.rec-dialog-actions').appendChild(confirm);
        input.focus();
        input.select();
    }

    /**
     * 复制文本到剪贴板 过程函数
     * 优先 Clipboard API；不可用时退回临时 textarea + execCommand
     * @param {string} value
     * @returns {Promise<boolean>}
     */
    async function copyToClipboard(value) {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(value);
                return true;
            }
        } catch (error) { /* 退回下面的方案 */ }
        try {
            const helper = document.createElement('textarea');
            helper.value = value;
            helper.setAttribute('readonly', '');
            helper.style.position = 'fixed';
            helper.style.top = '-1000px';
            helper.style.opacity = '0';
            document.body.appendChild(helper);
            helper.select();
            const ok = document.execCommand('copy');
            helper.remove();
            return ok;
        } catch (error) {
            return false;
        }
    }

    function codeDialog(title, code) {
        const shell = dialog({title: title, buttons: [
            {label: text('common.close', '关闭')},
        ]});
        // 代码框右上角的复制图标：复制成功后短暂变成勾
        const copy = document.createElement('button');
        copy.type = 'button';
        copy.className = 'rec-icon-button';
        copy.title = text('board.recordCopy', '复制');
        copy.setAttribute('aria-label', copy.title);
        copy.innerHTML = ICON.copy;
        copy.addEventListener('click', async () => {
            // 复制成功后勾一直保留到关闭这个代码框
            if (!(await copyToClipboard(code))) return;
            copy.innerHTML = ICON.check;
            copy.classList.add('rec-copied');
        });
        shell.querySelector('.rec-dialog-head').appendChild(copy);

        const pre = document.createElement('pre');
        pre.className = 'rec-dialog-code';
        pre.textContent = code;
        shell.querySelector('.rec-dialog').insertBefore(pre, shell.querySelector('.rec-dialog-actions'));
    }

    /**
     * 导出 / 导入 这类两条路的选择弹层 过程函数
     * @param {string} title
     * @param {{label: string, action: Function}[]} items
     */
    function chooseDialog(title, items) {
        dialog({title: title, buttons: items.concat([{label: text('common.cancel', '取消')}])});
    }

    /**
     * 导出若干条记录 过程函数
     * @param {Object[]} records
     */
    function exportRecords(records) {
        if (!records.length) return;
        const many = records.length > 1;
        // 多条合并成一份（每条前用名称分隔）；只有一条时就导出那条的 gmt（带撤销清单注释）
        const textOf = () => (many ? store.mergedExportText(records) : store.exportTextOf(records[0]));
        chooseDialog(text(many ? 'board.recordExportSelected' : 'board.recordExport'), [
            {label: text('board.recordViewCode'), action: () => codeDialog(text('board.recordGmtCode'), textOf())},
            {label: text('board.recordSaveFile'), action: () => {
                // 多条合并导出的文件用 .gmts（导入时会把每条拆开），单条仍是 .gmt
                const name = many ? 'records.gmts' : `${(records[0].name || records[0].id).replace(/[:\s]/g, '-')}.gmt`;
                download(name, textOf());
            }},
        ]);
    }

    /**
     * 重命名记录 过程函数
     * @param {Object} dict
     */
    function renameRecord(dict) {
        inputDialog(text('board.recordRename'), dict.name || dict.id, name => {
            const saved = store.getRecord(dict.id);
            if (!saved) return;
            saved.name = name;
            store.putRecord(saved);
            render();
        });
    }

    /**
     * 删除若干条记录 过程函数
     * @param {string[]} ids
     */
    function deleteRecords(ids) {
        if (!ids.length) return;
        confirmDialog(text(ids.length > 1 ? 'board.recordDeleteSelectedAsk' : 'board.recordDeleteAsk'), () => {
            store.removeRecords(ids);
            ids.forEach(id => selected.delete(id));
            render();
        });
    }

    /**
     * 一条记录 过程函数
     * @param {Object} dict
     * @param {number} index
     * @returns {HTMLElement}
     */
    function recordRow(dict, index) {
        const row = document.createElement('div');
        row.className = 'rec-row' + (selected.has(dict.id) ? ' select' : '');
        row.dataset.id = dict.id;

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.className = 'rec-check';
        checkbox.checked = selected.has(dict.id);
        checkbox.hidden = !multi;
        checkbox.tabIndex = -1;

        const indexText = document.createElement('span');
        indexText.className = 'rec-row-index';
        indexText.textContent = `${index + 1}`;

        const name = document.createElement('span');
        name.className = 'rec-row-name';
        name.textContent = dict.name || dict.id;
        name.title = name.textContent;

        row.appendChild(checkbox);
        row.appendChild(indexText);
        row.appendChild(name);

        const summary = store.stepsSummary(dict, targetOfRecord(dict));
        if (summary) {
            const steps = document.createElement('span');
            // 没作出所求：灰；作出所求：正文色；其中达标的那个 L / E 由 .gold 标金
            steps.className = 'rec-row-steps' + (summary.reached ? ' reached' : '');
            summary.parts.forEach(part => {
                const goal = document.createElement('span');
                goal.className = part.gold ? 'gold' : '';
                goal.textContent = part.text;
                steps.appendChild(goal);
            });
            row.appendChild(steps);
        }

        const actions = document.createElement('span');
        actions.className = 'rec-row-actions';
        [
            {action: 'rename', icon: ICON.edit, title: text('board.recordRename')},
            {action: 'export', icon: ICON.export, title: text('board.recordExport')},
            {action: 'delete', icon: ICON.remove, title: text('board.recordDelete')},
        ].forEach(config => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'rec-icon-button';
            button.dataset.action = config.action;
            button.dataset.id = dict.id;
            button.title = config.title;
            button.innerHTML = config.icon;
            button.hidden = multi;
            button.addEventListener('click', event => {
                event.stopPropagation();
                if (config.action === 'rename') renameRecord(dict);
                else if (config.action === 'export') exportRecords([dict]);
                else if (config.action === 'delete') deleteRecords([dict.id]);
            });
            actions.appendChild(button);
        });
        row.appendChild(actions);

        row.addEventListener('click', event => {
            // 点行内的按钮（重命名 / 导出 / 删除）不算勾选
            if (event.target.closest('[data-action]')) return;
            if (!multi) return;
            if (selected.has(dict.id)) selected.delete(dict.id);
            else selected.add(dict.id);
            render();
        });
        return row;
    }

    /**
     * 关卡 / 关卡包的显示名 过程函数
     * @param {string} pack
     * @param {string} levelId
     * @param {string} fallback
     */
    function levelLabel(pack, levelId, fallback) {
        const data = levelTitles;
        const level = data && data.levels ? data.levels.find(item => item.id === levelId) : null;
        return (level && level.title) || fallback || levelId || '—';
    }

    /**
     * 记录对应的关卡数据 过程函数
     * 记录里不存关卡名 / 目标步数 / 关卡包（按 levelId 反查，见 recordStore.js 的格式说明）
     */
    function levelOfRecord(dict) {
        const data = levelTitles;
        const levelId = store.infoOf(dict).levelId;
        if (!data || !data.levels || !levelId) return null;
        return data.levels.find(item => item.id === levelId) || null;
    }

    function targetOfRecord(dict) {
        const level = levelOfRecord(dict);
        if (!level || typeof store.targetStepsFromText !== 'function') return null;
        return store.targetStepsFromText(level.targetSteps);
    }

    function packOfRecord(dict) {
        const info = store.infoOf(dict);
        if (info.pack) return info.pack;
        const level = levelOfRecord(dict);
        return level ? (level.pack || '') : '';
    }

    function packLabel(pack) {
        const data = levelTitles;
        const found = data && data.packs ? data.packs.find(item => item.id === pack) : null;
        return (found && found.name) || pack || '—';
    }

    /**
     * 重画整个列表 过程函数
     */
    function render() {
        if (!body) return;
        body.innerHTML = '';
        const records = store.listRecords();
        // 记录被删掉的不再留在选中集里
        const alive = new Set(records.map(dict => dict.id));
        [...selected].forEach(id => { if (!alive.has(id)) selected.delete(id); });
        if (multi && !records.length) multi = false;

        if (!records.length) {
            const empty = document.createElement('p');
            empty.className = 'rec-empty';
            empty.textContent = text('index.clearCacheNone');
            body.appendChild(empty);
        }

        // 按模式分组，关卡游玩再按关卡包 → 关卡（基本信息都从 store.infoOf 里取）
        const modeOf = dict => store.infoOf(dict).mode || 'normal';
        MODE_ORDER.concat([...new Set(records.map(modeOf))].filter(mode => !MODE_ORDER.includes(mode)))
            .forEach(mode => {
                const group = records.filter(dict => modeOf(dict) === mode);
                if (!group.length) return;
                const title = document.createElement('h3');
                title.className = 'rec-group-title';
                title.textContent = text(MODE_LABEL[mode], mode);
                body.appendChild(title);

                if (mode === 'level') {
                    const packs = [...new Set(group.map(dict => packOfRecord(dict)))];
                    packs.forEach(pack => {
                        const inPack = group.filter(dict => packOfRecord(dict) === pack);
                        const packTitle = document.createElement('h4');
                        packTitle.className = 'rec-sub-title';
                        packTitle.textContent = packLabel(pack);
                        body.appendChild(packTitle);
                        const levels = [...new Set(inPack.map(dict => store.infoOf(dict).levelId || ''))];
                        levels.forEach(levelId => {
                            const inLevel = inPack.filter(dict => (store.infoOf(dict).levelId || '') === levelId);
                            const levelTitle = document.createElement('p');
                            levelTitle.className = 'rec-sub-title';
                            levelTitle.textContent = levelLabel(pack, levelId, store.infoOf(inLevel[0]).levelName);
                            body.appendChild(levelTitle);
                            inLevel.forEach((dict, index) => body.appendChild(recordRow(dict, index)));
                        });
                    });
                    return;
                }
                group.forEach((dict, index) => body.appendChild(recordRow(dict, index)));
            });

        syncToolbar(records);
    }

    /**
     * 顶部工具条 过程函数
     * @param {Object[]} records
     */
    function syncToolbar(records) {
        if (!toolbar) return;
        toolbar.innerHTML = '';
        const button = (id, icon, title, action, disabled) => {
            const element = document.createElement('button');
            element.type = 'button';
            element.className = 'rec-icon-button';
            element.id = id;
            element.title = title;
            element.innerHTML = icon;
            element.disabled = !!disabled;
            element.addEventListener('click', action);
            toolbar.appendChild(element);
            return element;
        };
        if (multi) {
            button('rec-select-all', ICON.selectAll, text('board.recordSelectAll'), () => {
                const all = records.length > 0 && records.every(dict => selected.has(dict.id));
                selected.clear();
                if (!all) records.forEach(dict => selected.add(dict.id));
                render();
            }, !records.length);
            button('rec-batch-export', ICON.export, text('board.recordExportSelected'), () => {
                exportRecords(store.listRecords().filter(dict => selected.has(dict.id)));
            }, !selected.size);
            button('rec-batch-delete', ICON.remove, text('board.recordDeleteSelected'), () => {
                deleteRecords([...selected]);
            }, !selected.size);
            button('rec-exit-select', ICON.exit, text('board.recordExitMultiSelect'), () => {
                multi = false;
                selected.clear();
                render();
            });
        }else{
            button('rec-select-mode', ICON.select, text('board.recordMultiSelect'), () => {
                multi = true;
                selected.clear();
                render();
            }, !records.length);
        }
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'rec-icon-button';
        close.id = 'rec-close';
        close.title = text('common.close', '关闭');
        close.textContent = '✕';
        close.addEventListener('click', closeManager);
        toolbar.appendChild(close);
    }

    /**
     * 关闭「清除缓存」 过程函数
     * 关掉后要把状态清空：openRecordManager 开头靠 `if (mask) return` 防重复打开，
     * 不清的话第二次就再也打不开了
     */
    function closeManager() {
        if (presetSettingsMask) {
            dismissRecordOverlay(presetSettingsMask);
            presetSettingsMask = null;
        }
        dismissRecordOverlay(mask);
        mask = null;
        toolbar = null;
        body = null;
        multi = false;
        selected.clear();
    }

    /** 把毫秒格式化成「N小时M分」 过程函数 */
    function formatDuration(ms) {
        const mins = Math.floor(Math.max(0, Number(ms) || 0) / 60000);
        const hours = Math.floor(mins / 60);
        return hours
            ? `${hours}${text('index.statHours')}${mins % 60}${text('index.statMinutes')}`
            : `${mins}${text('index.statMinutes')}`;
    }

    /**
     * 从已经按关卡分好组的记录信息里算达标情况 过程函数
     * 与 recordStore.reachedTargetOf 口径一致，但不再每关都遍历一遍全部记录
     */
    function reachedFromInfos(infos, target) {
        const result = {done: false, l: false, e: false};
        (infos || []).forEach(info => {
            if (!info.reached || !info.steps) return;
            const limits = target || info.target || {};
            result.done = true;
            if (typeof limits.l === 'number' && typeof info.steps.l === 'number' && info.steps.l <= limits.l) result.l = true;
            if (typeof limits.e === 'number' && typeof info.steps.e === 'number' && info.steps.e <= limits.e) result.e = true;
        });
        return result;
    }

    // 关卡数据在统计面板和记录标题里都要用：只 fetch 一次，两处共用同一个 Promise
    let levelDataPromise = null;
    function ensureLevelData() {
        if (levelTitles) return Promise.resolve(levelTitles);
        if (!levelDataPromise && typeof loadLevelsData === 'function') {
            levelDataPromise = loadLevelsData().then(data => {
                levelTitles = data;
                return data;
            }).catch(() => {
                levelDataPromise = null;
                return null;
            });
        }
        return levelDataPromise || Promise.resolve(null);
    }

    /** 把统计行写进面板 过程函数 */
    function paintStats(grid, rows) {
        grid.replaceChildren();
        rows.forEach(([label, value]) => {
            const row = document.createElement('div');
            row.className = 'rec-stat';
            const name = document.createElement('span');
            name.textContent = label;
            const count = document.createElement('strong');
            count.textContent = value;
            row.append(name, count);
            grid.appendChild(row);
        });
    }

    /** 渲染面板顶部的统计信息 过程函数：时长 / 记录先出，关卡统计等数据到了再补 */
    function renderStats(grid) {
        if (!grid) return;
        const rows = [];
        const stats = global.geombpStats && global.geombpStats.read();
        if (stats) {
            rows.push([text('index.statUsage'), formatDuration(stats.total)]);
            rows.push([text('index.statPlay'), formatDuration(stats.play)]);
            rows.push([text('index.statMaker'), formatDuration(stats.maker)]);
            rows.push([text('index.statSearch'), formatDuration(stats.search)]);
        }
        try {
            rows.push([text('index.statRecords'), String(global.recordStore.manifest().length)]);
        } catch (error) { /* 记录清单读不到就不显示这一项 */ }
        // 关卡统计要 fetch 两个 JSON，先给占位 —— 不能让整个面板等网络 / 大关卡列表
        const baseRows = rows.slice();
        ['statLevels', 'statStars', 'statEStar', 'statLStar'].forEach(key => {
            rows.push([text('index.' + key), text('index.statLoading')]);
        });
        paintStats(grid, rows);
        ensureLevelData().then(data => {
            if (!grid.isConnected) return;   // 面板已经关了
            const levelRows = [];
            try {
                const levels = data ? data.levels : [];
                // listRecords 每次都会读一遍全部记录再过滤；逐关调 reachedTargetOf 就是
                // O(关卡数 × 记录数)，几百关时实测要 380ms。这里只遍历一次，按关卡分好组
                const infosByLevel = new Map();
                global.recordStore.listRecords({mode: 'level'}).forEach(dict => {
                    const info = global.recordStore.infoOf(dict);
                    if (!info.levelId) return;
                    if (!infosByLevel.has(info.levelId)) infosByLevel.set(info.levelId, []);
                    infosByLevel.get(info.levelId).push(info);
                });
                let done = 0, stars = 0, eStar = 0, lStar = 0, totalL = 0, totalE = 0;
                levels.forEach(level => {
                    const l = String(level.targetSteps || '').match(/(\d+)\s*L/i);
                    const e = String(level.targetSteps || '').match(/(\d+)\s*E/i);
                    // 不是每关都有 L / E 目标，分母各自按实际设了该目标的关卡数算
                    if (l) totalL++;
                    if (e) totalE++;
                    const target = {l: l ? Number(l[1]) : null, e: e ? Number(e[1]) : null};
                    const reached = reachedFromInfos(infosByLevel.get(level.id), target);
                    if (reached.done) done++;
                    if (reached.e) eStar++;
                    if (reached.l) lStar++;
                    stars += (reached.done ? 1 : 0) + (reached.e ? 1 : 0) + (reached.l ? 1 : 0);
                });
                levelRows.push([text('index.statLevels'), `${done}/${levels.length}`]);
                levelRows.push([text('index.statStars'), `${stars}/${levels.length + totalL + totalE}`]);
                levelRows.push([text('index.statEStar'), `${eStar}/${totalE}`]);
                levelRows.push([text('index.statLStar'), `${lStar}/${totalL}`]);
            } catch (error) { /* 关卡数据读不到就保留占位 */ }
            if (levelRows.length) paintStats(grid, baseRows.concat(levelRows));
        });
    }

    /**
     * 打开「统计数据 / 清除缓存」 过程函数
     */
    async function openRecordManager() {
        if (mask) return;
        mask = document.createElement('div');
        mask.className = 'rec-mask';
        mask.innerHTML = '<div class="rec-dialog-main"><header><strong></strong><span class="rec-tools"></span></header>'
            + '<div class="rec-main-body">'
            + '<div class="rec-group-title rec-stats-title"></div><div class="rec-stats-grid"></div>'
            + '<div class="rec-group-title rec-preset-title"></div>'
            + '<button type="button" class="rec-preset-entry" data-preset-settings-button></button>'
            + '<div class="rec-group-title rec-cache-title"></div><p class="rec-note"></p><div class="rec-list"></div>'
            + '</div></div>';
        mask.querySelector('strong').textContent = text('index.statsTitle');
        mask.querySelector('.rec-stats-title').textContent = text('index.statsHeading');
        mask.querySelector('.rec-cache-title').textContent = text('index.clearCache');
        mask.querySelector('.rec-note').textContent = text('index.clearCacheNote');
        mask.querySelector('.rec-preset-title').textContent = text('index.presetHeading');
        mask.querySelector('[data-preset-settings-button]').textContent = text('index.presetSettings');
        mask.querySelector('[data-preset-settings-button]').addEventListener('click', openPresetSettings);
        renderStats(mask.querySelector('.rec-stats-grid'));
        toolbar = mask.querySelector('.rec-tools');
        body = mask.querySelector('.rec-list');
        mask.addEventListener('click', event => { if (event.target === mask) closeManager(); });
        document.addEventListener('keydown', function onKey(event) {
            if (event.key !== 'Escape' || !mask) return;
            closeManager();
            document.removeEventListener('keydown', onKey);
        });
        document.body.appendChild(mask);
        // 先让弹窗骨架（标题 + 统计）上屏，再填记录列表：
        // render() 要遍历本机全部作图记录并建 DOM，记录多时同步跑会占住主线程，
        // 点下去就要等它跑完才开始淡入，看起来像弹窗迟了几百毫秒才出现
        setTimeout(() => { if (mask) render(); }, 0);
        // 关卡游玩的记录用关卡标题显示更好读，取不到就退回关卡 id。
        // 与统计面板共用同一次 loadLevelsData，别为同一份 JSON 读两遍
        ensureLevelData().then(() => { if (mask) render(); });
    }

    global.openRecordManager = openRecordManager;
    document.addEventListener('DOMContentLoaded', () => {
        document.querySelectorAll('[data-clear-cache-button]').forEach(button => {
            button.addEventListener('click', openRecordManager);
        });
        // 首页加载后先把关卡数据取回来：否则第一次点「统计数据」要先等两个 JSON，
        // 看着像弹窗迟迟不出（其实弹窗早就在了，只是里面的关卡统计还在「加载中…」）。
        // 用 setTimeout 而不是 requestIdleCallback —— 后者在有持续动画的页面上可能一直不回调
        setTimeout(() => { ensureLevelData(); }, 0);
    });
})(window);
