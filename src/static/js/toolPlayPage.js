/* tool.js */
let tool, menuTool, subTool;
/**
 * 游玩模式的「隐藏刷」是否开着（浮动栏最右那个按钮，未选中图形时的作用）。
 * 开着时：点画布上的图形就把它藏起来；再点一次按钮退出。
 */
let hideBrushMode = false;

/**
 * 一个对象能不能被玩家隐藏 / 显示 过程函数
 * 关卡自带的图形（给定 / 预绘制）是题目的一部分，不给动
 * @param {string} id
 * @returns {boolean}
 */
function playHideAllowed(id) {
    if (!id || typeof geometryManager === 'undefined') return false;
    if (typeof isProtectedElement === 'function' && isProtectedElement(id)) return false;
    if (typeof window.isGridObjectId === 'function' && window.isGridObjectId(id)) return false;
    return true;
}

/**
 * 隐藏 / 显示一个对象（游玩模式） 过程函数
 * 与元素一览的「隐藏」档同一个口径：写进 geometryElementLists.hidden，并记一步撤销
 * @param {Object} element
 * @param {boolean} visible
 */
function setPlayElementVisible(element, visible) {
    if (!element) return;
    if (!playHideAllowed(element.getId())) {
        if (typeof boardToast === 'function') boardToast(t('board.toastGivenNoHide'));
        return;
    }
    if (typeof setElementVisible === 'function') setElementVisible(element, visible);
    window.dispatchEvent(new CustomEvent('storage', {detail: {type: 'style'}}));
}

/** 隐藏刷模式的开关状态（画布光标也认它，见 canvas.js 的 drawPointer） */
window.playHideBrushMode = () => hideBrushMode;

/**
 * 隐藏刷：把光标下的图形藏起来 过程函数
 * @param {number} x 画布坐标（相对画布左上角）
 * @param {number} y
 */
function playHideBrushClick(x, y) {
    const lx = (x - transform.x) / transform.scale;
    const ly = (y - transform.y) / transform.scale;
    const [id] = geometryManager.near([lx, ly], ['point', 'line', 'circle']);
    if (!id) return;
    const item = geometryManager.get(id);
    if (!item || !item.getVisible()) return;
    setPlayElementVisible(item, false);
}
const toolMenus = {
    // 游玩（关卡游玩 / 试玩）不提供切线工具：切线是「题目条件 / 作图过程」里才会用到的高级作图，
    // 原版游玩也不给玩家这个工具。要加的话得同时补 tools 表（playPage.js）、toolItems（下面）
    // 与 constructionCostOfElement 里的 L / E 消耗，缺一样都会让步数统计出错 —— 所以这里不是漏了
    'standard': [
        'move', 'point', 'line', 'circle', 'intersection', 
        'parallelLine', 'perpendicularLine', 'perpendicularBisector', 'angleBisector',
        'compass', 'threePointCircle'
    ],
}
const toolMenuDefaultValue = {
    'standard': "line",
}
// tools 含 ③ 的关卡三点圆按 1L7E 计：图标正中加数字 1，和普通三点圆（3L7E）区分开
const oneLineThreePointCircle = () => String(window.levelTools || '').includes('③');
const toolItems = {
    'move': {
        'switch': ["choiceDraw", "moveView"],
        // hideToggle 排在最后（浮动栏最右）：未选中图形时是「隐藏刷」开关，
        // 选中图形时是「隐藏 / 显示这个图形」按钮（见 refreshHideToggleAble）
        "button": ["restoreTransform", "objectStyle", "deleteObject", "clear", "hideToggle"],
    },
    'point': {
        "button": ["pointStyle"],
    },
    'eraser': {
        "switch": ["any", "choicePoint"],
    },
    'line': {
        "switch": ["line", "style"],
        "button": ["clear", "lineStyle"],
        "choice": {"line": {"point1": 'point', "point2": 'point'}},
    },
    'ray': {
        "switch": ["ray", "style"],
        "button": ["clear", "lineStyle"],
        "choice": {"ray": {"point1": 'point', "point2": 'point'}},
    },
    'lineSegment': {
        "switch": ["lineSegment", "style"],
        "button": ["clear", "lineStyle"],
        "choice": {"lineSegment": {"point1": 'point', "point2": 'point'}},
    },
    'circle': {
        "button": ["clear", "circleStyle"],
        "choice": {"general": {"point1": 'point', "point2": 'point'}},
    },
    'intersection': {
        "button": ["clear", "pointStyle"],
        "choice": {"general": {"choice1": 'any', "choice2": 'any'}},
    },
    'parallelLine': {
        "button": ["clear", "lineStyle"], 
        "choice": {"general": {"point": 'point', "line": 'line'}},
    }, 
    'perpendicularLine': {
        "button": ["clear", "lineStyle"], 
        "choice": {"general": {"point": 'point', "line": 'line'}},
    }, 
    'perpendicularBisector': {
        "button": ["clear", "lineStyle"], 
        "choice": {"general": {"point1": 'point', "point2": 'point'}},
    }, 
    'angleBisector': {
        // 关卡游玩里角平分线只有三点一种用法：不给小项切换，浮层里也就不铺小项按钮
        "button": ["clear", "lineStyle"], 
        "choice": {"general": {"point1": 'point', "point2": 'point', "point3": 'point'}},
    }, 
    'compass': {
        // 同角平分线：关卡游玩的圆规固定为三点圆规
        "button": ["clear", "circleStyle"], 
        "choice": {"general": {"point1": 'point', "point2": 'point', "point3": 'point'}},
    }, 
    'middlePoint': {
        'switch': ["twoPointsMiddlePoint", "circleCenter"], 
        "button": ["clear", "pointStyle"], 
        "choice": {"twoPointsMiddlePoint": {"point1": 'point', "point2": 'point'}, 
            "circleCenter": {"circle": 'circle'}},
    }, 
    'threePointCircle': {
        "button": ["clear", "circleStyle"], 
        "choice": {"general": {"point1": 'point', "point2": 'point', "point3": 'point'}},
    }, 
}

// 游玩页（关卡模式与试玩）不提供任何样式调节入口：对象样式按钮、点/直线/圆样式配置与样式刷，
// 颜色交给关卡本身决定，保证游戏性
Object.values(toolItems).forEach(item => {
    if (item.button) item.button = item.button.filter(name => !name.endsWith('Style'));
    if (item.switch) {
        item.switch = item.switch.filter(name => name !== 'style');
        // 「样式刷」被移除后若只剩一个模式，切换按钮就没有意义了
        if (item.switch.length < 2) delete item.switch;
    }
});

/**
 * 生成工具项
 * @param {string} selectMenuTool 
 */
function generateTool(selectMenuTool) {
    const toolbar = document.getElementById('container_toolbar');
    // 遍历添加文档元素（关卡限定工具时只生成允许的那几个，探索模式不限制）
    const allowed = typeof allowedPlayTools === 'function' ? allowedPlayTools() : null;
    const toolsList = (toolMenus[selectMenuTool] || []).filter(item => !allowed || allowed.includes(item));
    const build = () => {
        toolbar.innerHTML = '';
        toolsList.forEach((item) => {
            const toolDocumentElement = document.createElement('button');
            toolDocumentElement.classList.add('tool-item');
            toolDocumentElement.classList.add('svg-button');
            toolDocumentElement.id = `button-${item}-tool`;
            toolDocumentElement.setAttribute('data-action', item);

            const template = document.getElementById(`svg-${item}`);
            if (template) {
                toolDocumentElement.innerHTML = template.innerHTML;
                if (item === 'threePointCircle' && oneLineThreePointCircle()) {
                    const svg = toolDocumentElement.querySelector('svg');
                    if (svg) {
                        const digit = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                        digit.classList.add('tool-cost-digit');
                        digit.setAttribute('x', '100');
                        digit.setAttribute('y', '100');
                        digit.setAttribute('dy', '0.3em');
                        digit.textContent = 'L';
                        svg.appendChild(digit);
                    }
                }
            }

            toolbar.appendChild(toolDocumentElement);
        });
    };
    // 切换分类时相同的工具留在原地、新工具淡入（FLIP），不再整条硬换
    if (typeof window.flipChildren === 'function') {
        window.flipChildren(toolbar, build, {key: element => element.id || element.dataset.action});
    } else {
        build();
    }
    // 只读一次布局，不再做 display:none → flex 的往返（那一下会闪）
    toolbar.style.display = 'flex';
    void toolbar.offsetWidth;
    // 默认工具（直线）被限制掉时，退到「点工具后面的第一个可用工具」：
    // 单规关卡应初始停在圆工具，而不是因为 toolsList[0] 是移动工具就停在移动工具。
    // 只有连点工具都没有的异常菜单才退回列表首项。
    const defaultTool = toolMenuDefaultValue[selectMenuTool];
    let firstTool = defaultTool;
    if (!toolsList.includes(defaultTool)) {
        const pointIndex = toolsList.indexOf('point');
        firstTool = pointIndex >= 0 ? toolsList[pointIndex + 1] : toolsList[0];
    }
    if (firstTool) choiceTool(firstTool); else drawContent();
}

/**
 * 加载工具小项
 */
function loadToolSwitchButton(tool) {
    const toolSwitchButton = document.getElementById("floating-bar-buttons");
    const toolSwitchs = toolItems[tool]?.switch;
    const toolButtons = toolItems[tool]?.button;
    const build = () => {
        toolSwitchButton.innerHTML = "";
        if (toolSwitchs) {
            toolSwitchs.forEach((element) => {
                const toolDocumentElement = document.createElement('button');
                toolDocumentElement.classList.add('tool-switch-item');
                toolDocumentElement.classList.add('floating-svg-switch-button');
                toolDocumentElement.id = `button-${tool}-${element}`;
                toolDocumentElement.setAttribute('data-action', element);

                const template = document.getElementById(`svg-${element}`);
                if (template) {
                    toolDocumentElement.innerHTML = template.innerHTML;
                }

                // 添加
                toolSwitchButton.appendChild(toolDocumentElement);
            });
        }

        if (toolButtons) {
            toolButtons.forEach((element) => {
                const toolDocumentElement = document.createElement('button');
                toolDocumentElement.classList.add('floating-svg-button');
                toolDocumentElement.id = `button-${tool}-${element}`;
                toolDocumentElement.setAttribute('data-action', element);

                const template = document.getElementById(`svg-${element}`);
                if (template) {
                    toolDocumentElement.innerHTML = template.innerHTML;
                }

                // 添加
                toolSwitchButton.appendChild(toolDocumentElement);
            });
        }
    };
    // 相同按钮留在原地、新按钮淡入（FLIP）；隐藏按钮随后要挪到最右容器，不参与
    if (typeof window.flipChildren === 'function') {
        window.flipChildren(toolSwitchButton, build, {
            key: element => element.id.includes('-hideToggle') ? '' : (element.id || element.dataset.action),
            afterUpdate: refreshToolFloating,
        });
    } else {
        build();
    }

    // 「隐藏」按钮挪到浮动栏最右：浮动栏是「按钮组（左）｜选中栏（右）」两端对齐，
    // 只按 DOM 次序它只会排在按钮组的最右、仍在选中栏左边；挪进一个贴右的容器才是整条的最右。
    // 注意：挪出去的按钮不会被上面的 innerHTML = "" 清掉，所以每次重建都要先把旧按钮清干净，
    // 否则切几次工具就会攒出好几个（现象：点一下移动工具就多一个）
    let rightBox = document.getElementById('floating-bar-right');
    if (rightBox) rightBox.innerHTML = '';
    const hideButton = toolSwitchButton.querySelector(`#button-${tool}-hideToggle`);
    if (hideButton) {
        if (!rightBox) {
            rightBox = document.createElement('div');
            rightBox.id = 'floating-bar-right';
            rightBox.className = 'row-direction';
            const bar = document.querySelector('.floating-bar');
            if (bar) bar.appendChild(rightBox);
        }
        rightBox.appendChild(hideButton);
    }

    refreshToolFloating();
    // 先显示，再读一次布局让手机上当帧排好；不再先隐藏一下（会闪）
    toolSwitchButton.style.display = 'flex';
    void toolSwitchButton.offsetWidth;
}

/**
 * 加载工具选中项
 */
function loadChoice(tool) {
    const toolChoiceDocumentElement = document.getElementById("floating-bar-elements");
    toolChoiceDocumentElement.innerHTML = "";
    createToolChoiceItems();
    
    function createToolChoiceItems() {
        // 刷新工具的选中表
        const choiceDict = toolItems[tool]?.choice;
        if (!choiceDict) return;
        // 对应工具的切换表
        let subChoiceDict;
        if (Object.keys(choiceDict).includes('general')) {
            subChoiceDict = choiceDict.general;
        }else{
            subChoiceDict = choiceDict[subTool];
        }
        if (!subChoiceDict) return;
        // 遍历项填图
        let count = 0;
        for (const value of Object.values(subChoiceDict)) {
            count++;
            const toolDocumentElement = createToolChoice(tool, value, count)
            toolChoiceDocumentElement.appendChild(toolDocumentElement);
        }
    }
    
    function createToolChoice(tool, element, count) {
        const toolDocumentElement = document.createElement('div');
        toolDocumentElement.classList.add('floating-svg-choice');
        toolDocumentElement.id = `choice-${tool}-${element}${count}`;

        const template = document.getElementById(`svg-${element}`);
        if (template) {
            toolDocumentElement.innerHTML = template.innerHTML;
        }

        return toolDocumentElement;
    }
    
    // 直接显示并读一次布局；不再做 display:none → flex 的往返（每次换小项都会闪一下）
    toolChoiceDocumentElement.style.display = 'flex';
    void toolChoiceDocumentElement.offsetWidth;
}

// 移动工具下临时染蓝的给定自由点：记下它们本来的颜色，退出移动工具时还原
const givenFreePointColors = new Map();

/**
 * 给定里的自由点 过程函数
 * initial / named 中基准类型为 none（坐标定义的点）或 online（线上点）的点：
 * 移动工具下它们和可移动点一样可以拖动，所以也要临时显示成蓝色
 * @returns {string[]} 对象 ID 列表
 */
function givenFreePointIds() {
    const ids = [...(geometryElementLists.initial || []), ...(geometryElementLists.named || [])];
    return ids.filter((id) => {
        const element = geometryManager.get(id);
        if (!element || element.getType() !== 'point') return false;
        const baseType = element.getBase()?.type;
        return baseType === 'none' || baseType === 'online';
    });
}

/**
 * 显示隐藏移动点
 * 移动工具下：可移动点显示出来、给定里的自由点临时变蓝；退出时把颜色还原
 * @param {boolean} bool 
 */
function showMovePoints(bool) {
    const idList = [...geometryElementLists.movepoints];
    // 同时属于给定（initial / named）的图形必须任何模式都显示：探索切换、撤销后的
    // refreshMovePointColors() 都会调 showMovePoints(false)，以前会把这种「给定可拖图形」
    // 一起藏掉（xep14 的 s4 / s5）。显示时仍然全放出来，只在隐藏时跳过给定
    const givenIds = new Set([
        ...(geometryElementLists.initial || []),
        ...(geometryElementLists.named || []),
    ]);
    idList.forEach((item) => {
        if (!bool && givenIds.has(item)) return;
        const element = geometryManager.get(item);
        if (element) element.modifyVisible(bool);
    });
    // 两套管理器（正式 / 探索）可能各持一份实例：染色只染当前画布，
    // 但还原要**两边都还原** —— 否则「探索视图里打开记录面板」这种先染探索、
    // 再切回正式画布收尾的操作，会把颜色还原到另一套实例上，探索那批永远停在蓝色
    const managers = [];
    const push = manager => {
        if (manager && !managers.includes(manager)) managers.push(manager);
    };
    if (typeof geometryManager !== 'undefined') push(geometryManager);
    if (typeof geometryManagerResult !== 'undefined') push(geometryManagerResult);
    if (typeof geometryManagerExplore !== 'undefined') push(geometryManagerExplore);
    if (bool) {
        givenFreePointIds().forEach((id) => {
            const element = geometryManager.get(id);
            if (!element) return;
            if (!givenFreePointColors.has(id)) givenFreePointColors.set(id, element.getColor());
            element.modifyColor('#0099ff');
        });
    }else{
        givenFreePointColors.forEach((color, id) => {
            managers.forEach(manager => manager.get(id)?.modifyColor(color));
        });
        givenFreePointColors.clear();
    }
}

/**
 * 选中工具栏 过程函数
 * @param {string} selectTool
 */
function choiceToolMenu(selectTool) {
    menuTool = selectTool;
    generateTool(selectTool);
    drawContent();
}

/**
 * 清掉某个工具「画到一半」的选中
 * 切工具时不清的话，切回那个工具会发现上一次选的图形还挂着
 * @param {string} previousTool
 */
function clearPendingToolChoice(previousTool) {
    if (!previousTool || typeof tools === 'undefined' || !tools[previousTool]) return;
    // 切工具 = 放弃这次作图：先退掉取点时「顺手」作出的交点 / 顺手显示出来的隐藏交点，
    // 否则它们没有自己的历史格，会留在画布上撤不掉（与 cancelPendingToolDraw 同一口径，
    // 见 geometryToolBag 的 revertIncidentalDrawEffects）。切工具只在真正换工具时走这里，
    // 未完成的那一笔就是被放弃的，无条件退回即可
    if (typeof window.revertIncidentalDrawEffects === 'function') window.revertIncidentalDrawEffects();
    if (typeof tools[previousTool].clear === 'function') tools[previousTool].clear();
    // 工具自己的 clear 只清当前管理器，关卡页有两套（正式 / 探索），都清一次
    [typeof geometryManager === 'undefined' ? null : geometryManager,
        typeof geometryManagerResult === 'undefined' ? null : geometryManagerResult,
        typeof geometryManagerExplore === 'undefined' ? null : geometryManagerExplore]
        .forEach(manager => {
            if (manager && manager.ifToolInCache(previousTool)) manager.deleteTool(previousTool);
        });
}

/**
 * 选中工具 过程函数
 * @param {string} selectTool
 */
function choiceTool(selectTool) {
    // 切工具时先把上一个工具已经选中的图形清掉：画到一半的状态不该跨工具留着
    const previousTool = typeof tool === 'undefined' ? null : tool;
    if (previousTool && previousTool !== selectTool) clearPendingToolChoice(previousTool);
    // 隐藏刷是移动工具浮动栏上的模式：换了工具（或重选）就退出，
    // 否则拿着别的工具还会莫名其妙地把点到的图形藏起来
    if (hideBrushMode) hideBrushMode = false;
    
    if (selectTool) {
        const buttons = document.querySelectorAll('.tool-item');
        // 移除所有按钮的选中状态
        buttons.forEach(btn => {
            btn.classList.remove('active');
        });
    }
    
    if (selectTool) {
        if (tool === 'move') showMovePoints(false);
        tool = selectTool;
        subTool = null;
        document.getElementById(`button-${selectTool}-tool`).classList.add('active');
        subTool = selectTool;
        loadChoice(selectTool);
        loadToolSwitchButton(selectTool);
        const switchList = toolItems[tool]?.switch;
        if (switchList) choiceToolSwitch(switchList[0]);
        // 只在真的换了工具时才把光标位置归零：重选当前工具也归零的话，
        // 预览（草稿图）会按 (0,0) 算，看上去就是「预览跳到画布左上角」
        if (previousTool !== selectTool) pointerPosition.x = 0, pointerPosition.y = 0;
        if (menuTool === 'construct') {
            toolMenuDefaultValue.construct = selectTool;
        }
    }
    refreshConstructMenuCorner();
    drawContent();
}

/**
 * 选中工具小项 过程函数
 * @param {string} tool
 */
function choiceToolSwitch(selectTool) {
    const buttons = document.querySelectorAll('.tool-switch-item');
    // 移除所有按钮的选中状态
    buttons.forEach(btn => {
        btn.classList.remove('active');
    });

    if (subTool === 'choiceDraw') showMovePoints(false);
    // 换小工具（点选 / 视图）也退出隐藏刷：它与「选中 / 拖动图形」本来就互斥
    if (hideBrushMode) hideBrushMode = false;
    subTool = selectTool;
    document.getElementById(`button-${tool}-${selectTool}`).classList.add('active');
    if (subTool === 'choiceDraw') showMovePoints(true);
    drawContent();
    loadChoice(tool);
    refreshToolFloating();
}

/**
 * 刷新构造档右下角的「当前高级工具」角标 过程函数
 * 与 tool.js 一致（角标持续显示最近选过的那个高级工具）；游玩页没有分类按钮时直接跳过
 */
// 角标上显示的高级工具（跨档保留）
let constructMenuCornerTool = null;

function refreshConstructMenuCorner() {
    const corner = document.getElementById('construct-menu-corner');
    if (!corner) return;
    const constructTools = typeof toolMenus === 'undefined' ? [] : (toolMenus.construct || []);
    // 只有从构造档里选中的工具才算数（游玩页没有分类按钮，这里一直不会命中）
    if (menuTool === 'construct' && constructTools.includes(tool)) constructMenuCornerTool = tool;
    // 还没选过任何高级工具时，用构造档的默认工具兜底
    if (!constructMenuCornerTool && constructTools.length) {
        constructMenuCornerTool = (typeof toolMenuDefaultValue !== 'undefined' && toolMenuDefaultValue.construct) || constructTools[0];
    }
    const template = constructMenuCornerTool ? document.getElementById(`svg-${constructMenuCornerTool}`) : null;
    corner.innerHTML = template ? template.innerHTML : '';
    corner.classList.toggle('show', !!template);
}

/**
 * 刷新工具菜单栏
 */
function refreshMenuTool() {
    // 分类按钮保持各自的图标（同 tool.js：不再把构造档的图标换成当前工具的图标）
    
    const menuToolbar = document.getElementById("menu_toolbar");
    // 读一次布局属性就够强制回流了：不要做 display:none → flex 的往返 ——
    // 那会把正在播放的宽度过渡打断（手机端点构造档工具时，分类按钮正在从 70px 缩回 45px），
    // 表现就是「其他按钮有变窄动画、构造档按钮却直接突变窄」（见 index.js 的 toolbarChoice）
    void menuToolbar.offsetHeight;
}

/**
 * 刷新工具浮动栏
 */
function refreshToolFloating() {
    if (panelState !== "toolbarPanel") return;
    // 刷新按钮
    const buttons = toolItems[tool]?.button;
    if (buttons) {
        buttons.forEach((item) => {
            if (item === 'restoreTransform') {
                setRestoreTransformAble(item);
            }else if (item === 'clear'){
                setClearChoiceAble(item);
            }else if (item === 'pointStyle'){
                drawStyle("point");
            }else if (item === 'lineStyle'){
                drawStyle("line");
            }else if (item === 'circleStyle'){
                drawStyle("circle");
            }else if (item === 'objectStyle'){
                setObjectStyleAble(item);
            }else if (item === 'deleteObject'){
                setDeleteObjectAble(item);
            }else if (item === 'hideToggle'){
                refreshHideToggleAble(item);
            }
        })
    }

    // 刷新工具的选中表
    const choiceDict = toolItems[tool]?.choice;
    if (!choiceDict) return;
    // 对应工具的切换表
    let subChoiceDict;
    if (Object.keys(choiceDict).includes('general')) {
        subChoiceDict = choiceDict.general;
    }else{
        subChoiceDict = choiceDict[subTool];
    }
    if (!subChoiceDict) return;
    // 遍历项填图
    let count = 0;
    for (const [key, value] of Object.entries(subChoiceDict)) {
        count++;
        const item = geometryManager.getToolKey(tool, key);
        // 标记等操作会切换内部工具但不重建浮动栏，此时选中项按钮可能不存在
        const buttonDE = document.getElementById(`choice-${tool}-${value}${count}`);
        if (!buttonDE) continue;
        if (item) {
            buttonDE.classList.remove('disable');
            buttonDE.innerHTML = "";
            const type = item.getType();
            const svg = createThumbnailSVG(item, type);
            buttonDE.appendChild(svg);
        }else{
            buttonDE.classList.add('disable');
            const template = document.getElementById(`svg-${value}`);
            if (template) {
                buttonDE.innerHTML = template.innerHTML;
            }
            const svg = buttonDE.querySelector('svg');
            if (svg) svg.classList.add('disable');
        }
    }

    function setRestoreTransformAble(item) {
        const buttonDE = document.getElementById(`button-${tool}-${item}`);
        // 标记等操作会切换内部工具但不重建浮动栏，此时按钮可能不存在
        if (!buttonDE) return;
        const svg = buttonDE.querySelector('svg');
        if (!svg) return;
        if (transform.x !== 0 || transform.y !== 0 || transform.scale !== 1) {
            buttonDE.classList.remove('disable');
            svg.classList.remove('disable');
        }else{
            buttonDE.classList.add('disable');
            svg.classList.add('disable');
        }
    }
    // 删除选中对象：整批选中里只要有一个「可以删的对象」就亮（关卡自带的图形不给删）。
    // 只看 choice 单键时，Ctrl 加选后又点掉第一个、只剩 choice2 会把按钮误判成没选中
    function setDeleteObjectAble(item) {
        const buttonDE = document.getElementById(`button-${tool}-${item}`);
        if (!buttonDE) return;
        const svg = buttonDE.querySelector('svg');
        const selected = typeof tools[tool]?.selectedElements === 'function'
            ? tools[tool].selectedElements() : [];
        let ids = selected.map(element => element.getId());
        if (!ids.length) {
            const fallback = geometryManager.getToolKey(tool, 'choice');
            if (fallback) ids = [fallback.getId()];
        }
        const able = ids.some(id => !(typeof isProtectedElement === 'function'
            && isProtectedElement(id)));
        buttonDE.classList.toggle('disable', !able);
        if (svg) svg.classList.toggle('disable', !able);
    }
    function setClearChoiceAble(item) {
        const buttonDE = document.getElementById(`button-${tool}-${item}`);
        // 标记等操作会切换内部工具但不重建浮动栏，此时按钮可能不存在
        if (!buttonDE) return;
        const svg = buttonDE.querySelector('svg');
        if (!svg) return;
        if (geometryManager.ifToolInCache(tool)) {
            buttonDE.classList.remove('disable');
            svg.classList.remove('disable');
        }else{
            buttonDE.classList.add('disable');
            svg.classList.add('disable');
        }
    }
    function createThumbnailSVG(element, type) {
        const svgNS = "http://www.w3.org/2000/svg";
        const size = 200;
        const svg = document.createElementNS(svgNS, "svg");
        svg.setAttribute("viewBox", `0 0 ${size} ${size}`);
        
        if (type === "point") {
            // 中心圆点
            const centerX = size / 2;
            const centerY = size / 2;
            const color = element.getColor();
            
            const centerCircle = document.createElementNS(svgNS, "circle");
            centerCircle.setAttribute("cx", centerX);
            centerCircle.setAttribute("cy", centerY);
            centerCircle.setAttribute("r", "15");
            centerCircle.setAttribute("stroke", color);
            centerCircle.setAttribute("stroke-width", '10');
            centerCircle.setAttribute("fill", 'white');
            svg.appendChild(centerCircle);
        }else if (type === "line") {
            // 直线
            const color = element.getColor();
            const coordList = element.getCoordinate();
            const [x1, y1] = coordList[0];
            const [x2, y2] = coordList[1];
            const dx = x1 - x2;
            const dy = y1 - y2;
            const angle = Math.atan2(dy, dx);
            
            const lineLength = size * 0.4; // 线长为方块的40%
            const radian = angle;
            const centerX = size / 2;
            const centerY = size / 2;
            
            const startX = centerX - lineLength * Math.cos(radian);
            const startY = centerY - lineLength * Math.sin(radian);
            const endX = centerX + lineLength * Math.cos(radian);
            const endY = centerY + lineLength * Math.sin(radian);
            
            const directionLine = document.createElementNS(svgNS, "line");
            directionLine.setAttribute("x1", startX);
            directionLine.setAttribute("y1", startY);
            directionLine.setAttribute("x2", endX);
            directionLine.setAttribute("y2", endY);
            directionLine.setAttribute("stroke", color);
            directionLine.setAttribute("stroke-width", "10");
            directionLine.setAttribute("stroke-linecap", "round");
            svg.appendChild(directionLine);

            // 端点
            const point1 = document.createElementNS(svgNS, "circle");
            point1.setAttribute("cx", startX);
            point1.setAttribute("cy", startY);
            point1.setAttribute("r", "15");
            point1.setAttribute("stroke", color);
            point1.setAttribute("stroke-width", '10');
            point1.setAttribute("fill", 'white');
            svg.appendChild(point1);

            const point2 = document.createElementNS(svgNS, "circle");
            point2.setAttribute("cx", endX);
            point2.setAttribute("cy", endY);
            point2.setAttribute("r", "15");
            point2.setAttribute("stroke", color);
            point2.setAttribute("stroke-width", '10');
            point2.setAttribute("fill", 'white');
            svg.appendChild(point2);
        }else if (type === "circle") {
            // 圆圈
            const centerX = size / 2;
            const centerY = size / 2;
            const color = element.getColor();
            const coordList = element.getCoordinate();
            const [x1, y1] = coordList[0];
            const [x2, y2] = coordList[1];
            const dx = x1 - x2;
            const dy = y1 - y2;
            const angle = Math.atan2(dy, dx);
            
            const radius = size * 0.4;
            // 半圆 / 圆弧不是整圆：按主画布的起止角画一段弧，别画满一圈
            const arcInfo = typeof window.thumbnailArcPathOf === 'function'
                ? window.thumbnailArcPathOf(element, centerX, centerY, radius) : null;
            const radian = angle;
            const endX = arcInfo ? arcInfo.endX : centerX - radius * Math.cos(radian);
            const endY = arcInfo ? arcInfo.endY : centerY - radius * Math.sin(radian);
            
            if (arcInfo) {
                const arcShape = document.createElementNS(svgNS, "path");
                arcShape.setAttribute("d", arcInfo.d);
                arcShape.setAttribute("stroke", color);
                arcShape.setAttribute("stroke-width", '10');
                arcShape.setAttribute("fill", 'transparent');
                svg.appendChild(arcShape);
            } else {
                const centerCircle = document.createElementNS(svgNS, "circle");
                centerCircle.setAttribute("cx", centerX);
                centerCircle.setAttribute("cy", centerY);
                centerCircle.setAttribute("r", radius);
                centerCircle.setAttribute("stroke", color);
                centerCircle.setAttribute("stroke-width", '10');
                centerCircle.setAttribute("fill", 'transparent');
                svg.appendChild(centerCircle);
            }

            // 点点
            const point1 = document.createElementNS(svgNS, "circle");
            point1.setAttribute("cx", centerX);
            point1.setAttribute("cy", centerY);
            point1.setAttribute("r", "15");
            point1.setAttribute("stroke", color);
            point1.setAttribute("stroke-width", '10');
            point1.setAttribute("fill", 'white');
            svg.appendChild(point1);

            // 弧的起点也要标出来（终点由下面的 point2 画在 endX / endY）
            if (arcInfo) {
                const startPoint = document.createElementNS(svgNS, "circle");
                startPoint.setAttribute("cx", arcInfo.startX);
                startPoint.setAttribute("cy", arcInfo.startY);
                startPoint.setAttribute("r", "15");
                startPoint.setAttribute("stroke", color);
                startPoint.setAttribute("stroke-width", '10');
                startPoint.setAttribute("fill", 'white');
                svg.appendChild(startPoint);
            }

            const point2 = document.createElementNS(svgNS, "circle");
            point2.setAttribute("cx", endX);
            point2.setAttribute("cy", endY);
            point2.setAttribute("r", "15");
            point2.setAttribute("stroke", color);
            point2.setAttribute("stroke-width", '10');
            point2.setAttribute("fill", 'white');
            svg.appendChild(point2);
        }
        // 名称
        const text = document.createElementNS(svgNS, "text");
        text.setAttribute("x", size * 0.1);
        text.setAttribute("y", size * 0.9);
        text.setAttribute("fill", "rgba(25, 25, 25, 1)");
        text.setAttribute("stroke", "rgba(200, 200, 200, 1)");
        text.setAttribute("stroke-width", "3");
        text.setAttribute("font-size", "60");
        text.setAttribute("font-weight", "bold");
        text.textContent = element.getName();
        svg.appendChild(text);
        
        return svg;
    }
}

/**
 * 刷新「隐藏 / 隐藏刷」按钮的可用与点亮状态 过程函数
 * 选中了图形：按钮＝隐藏（图形已隐藏时点亮）；没选中：按钮＝隐藏刷开关（开着时点亮）
 * @param {string} item 按钮标识（hideToggle）
 */
function refreshHideToggleAble(item) {
    const buttonDE = document.getElementById(`button-${tool}-${item}`);
    if (!buttonDE) return;
    const selected = typeof getSelectedElement === 'function' ? getSelectedElement() : null;
    // 图标跟着这一下的作用换：没选中图形＝「隐藏刷」（眼睛 + 斜杠，与画板的隐藏刷同款），
    // 选中了图形＝「隐藏对象」（方块 + 斜杠）
    const iconId = selected ? 'svg-hideObject' : 'svg-hideToggle';
    if (buttonDE.dataset.icon !== iconId) {
        const template = document.getElementById(iconId);
        if (template) {
            buttonDE.innerHTML = template.innerHTML;
            buttonDE.dataset.icon = iconId;
        }
    }
    const svg = buttonDE.querySelector('svg');
    // 关卡给定的图形不能隐藏：按钮置灰
    const disabled = !!selected && !playHideAllowed(selected.getId());
    buttonDE.classList.toggle('disable', disabled);
    if (svg) svg.classList.toggle('disable', disabled);
    // 亮起：隐藏刷开着（未选中时），或选中的图形已经被藏起来
    const active = selected ? !selected.getVisible() : hideBrushMode;
    buttonDE.classList.toggle('active', !!active && !disabled);
    // 隐藏刷与移动互斥：开着的时候浮动栏里的「点选 / 视图」不该还亮着（看着像移动工具在生效），
    // 退出隐藏刷再把高亮还给当前小工具 —— choiceToolSwitch 只管切换那一刻
    document.querySelectorAll('.tool-switch-item').forEach(other => {
        const isCurrent = other.id === `button-${tool}-${subTool}`;
        other.classList.toggle('active', !hideBrushMode && isCurrent);
    });
}

/**
 * 绘制样式按钮 过程函数
 * 样式按钮本身就是当前样式的预览：颜色、粗细（点的大小）、是否带标签
 * @param {string} type 'point' | 'line' | 'circle'
 */
function drawStyle(type) {
    const buttonDE = document.getElementById(`button-${tool}-${type}Style`);
    if (!buttonDE) return;
    buttonDE.innerHTML = "";
    // 记号只有线段有：直线 / 射线共用 line 那份预设，但按钮预览不该跟着画记号
    const showMark = type !== 'line' || tool === 'lineSegment' || subTool === 'lineSegment';
    const sampleStyle = typeof geombpStylePresets !== 'undefined'
        ? geombpStylePresets.sampleStyleOf(type, geometryStyle[type]) : geometryStyle[type];
    buttonDE.appendChild(createStyleSample(type, sampleStyle, {showMark}));
}

/**
 * 工具浮动按钮点击
 * @param {string} action
 * @param {Object} [event] 触发事件（样式弹层需要阻止冒泡，避免被全局收起逻辑立即关闭）
 */
function clickToolFloatingButton(action, event) {
    if (action === 'restoreTransform') {
        resetTransform();
    }else if (action === 'clear') {
        tools[tool].clear();
    }else if (action === 'pointStyle' || action === 'lineStyle' || action === 'circleStyle') {
        // 配置后续绘制的图形样式：颜色 / 粗细 / 标签
        event?.stopPropagation();
        openStyleConfigPopup(action.slice(0, -'Style'.length));
    }else if (action === 'objectStyle') {
        // 调整已选中对象的样式
        event?.stopPropagation();
        openObjectStylePopup();
    }else if (action === 'deleteObject') {
        // 删除移动工具选中的对象：连同它的所有子对象（依赖它作出来的图形）一起删，可撤销。
        // 关卡自带的图形（给定 / 关卡预绘制）是题目的一部分，不允许删掉。
        // 多选时一次删掉整批（一次点击 = 一步历史 + 一次步数扣减）：原来只取 choice 单键，
        // 于是「全选 / Ctrl 加选」后点删除只有第一个消失，选中栏还被一并清空
        const selected = typeof tools[tool]?.selectedElements === 'function'
            ? tools[tool].selectedElements() : [];
        let ids = selected.map(item => item.getId());
        if (!ids.length) {
            const fallback = geometryManager.getToolKey(tool, 'choice');
            if (fallback) ids = [fallback.getId()];
        }
        const deletable = ids.filter(id => !(typeof isProtectedElement === 'function'
            && isProtectedElement(id)));
        const blocked = ids.length - deletable.length;
        if (!deletable.length) {
            if (blocked && typeof boardToast === 'function') boardToast(t('board.toastGivenNoDelete'));
        }else{
            // 删掉这一笔就该把它当初记的步数与消耗退回来：先算出退回量（删除会连带删掉子对象，
            // 所以要在删之前把仓库里的对象记下来，删完比对差异），再连着 storage 事件一起发出去。
            // 整批只发一次 storage：多发会记成多步历史、步数扣多次、通关判定跑多遍
            const refund = {e: 0, l: 0, count: 0};
            deletable.forEach(id => {
                // 先删的可能是后一个的父图形（子对象跟着一起没了）：删之前再确认一次还在不在
                if (!geometryManager.get(id)) return;
                const one = typeof constructionRefundOfDelete === 'function'
                    ? constructionRefundOfDelete(id) : null;
                if (one) {
                    // constructionRefundOfDelete 内部已经执行删除，这里只累加退回量
                    refund.e += one.e || 0;
                    refund.l += one.l || 0;
                    refund.count += one.count || 0;
                }else{
                    geometryManager.deleteObject(id);
                }
            });
            geometryManager.deleteTool(tool);
            window.dispatchEvent(new CustomEvent('storage', {detail: {type: 'delete', refund: refund}}));
            if (blocked && typeof boardToast === 'function') boardToast(t('board.toastGivenNoDelete'));
        }
    }else if (action === 'hideToggle') {
        // 选中了图形：隐藏 / 显示它；没选中：开关「隐藏刷」模式
        const selected = typeof getSelectedElement === 'function' ? getSelectedElement() : null;
        if (selected) {
            setPlayElementVisible(selected, !selected.getVisible());
        }else{
            hideBrushMode = !hideBrushMode;
            if (typeof boardToast === 'function') {
                boardToast(hideBrushMode ? t('board.toastHideBrushOn') : t('board.toastHideBrushOff'));
            }
        }
    }
    drawContent();
    refreshToolFloating();
}

/**
 * 事件处理 过程函数
 * @param {string} type
 * @param {number} x
 * @param {number} y
 */
function operateEventFunction(type, x, y) {
    // 隐藏刷与移动互斥：开着隐藏刷时这一下只用来「把点到的图形藏起来」，
    // 不做选中、也不拖动图形。start / draw / drawComplete 都要拦 ——
    // 只拦 click 的话，按下那一下（start）移动工具已经把图形选中了，
    // 接着拖动还会把选中的图形拖走（看着就是「隐藏刷怎么在选图形」）。
    // 放在最前面：越界提示、隐交点显示这些都不该在擦除时插一脚
    if (hideBrushMode) {
        // 点一下 / 拖过去都把它藏起来（像橡皮那样一路擦过去）；已经藏起来的会被 near 跳过
        if (type === 'click' || type === 'draw') playHideBrushClick(x, y);
        drawContent();
        refreshToolFloating();
        refreshStorageButton();
        return;
    }
    // 游玩模式（关卡游玩 / 试玩）里网格就是作答范围：点只能取在网格那一块闭矩形里
    // （与求解内核的点域一致）；画板 / 制题器 / 求解器不限制（见 tool.js）。
    // 例外：移动工具、以及「这一下本就落在点上」的点法不受限制（见 window.gridClickAllowedOutside）
    if (type === 'click' && typeof window.isOutsideGrid === 'function') {
        const worldX = (x - transform.x) / transform.scale;
        const worldY = (y - transform.y) / transform.scale;
        const allowed = typeof window.gridClickAllowedOutside === 'function'
            && window.gridClickAllowedOutside(worldX, worldY);
        if (!allowed && window.isOutsideGrid(worldX, worldY)) {
            if (typeof window.boardToast === 'function') window.boardToast(t('board.gridOutOfRange'));
            return;
        }
    }
    // 点在任何「隐藏交点」的位置上都先把那个交点显示出来（点工具 / 交点工具 / 其它工具取点时顺手
    // 点的点一视同仁）。放在网格越界判断之后（越界那一下不该造点），且在工具之前：工具取点时会
    // 直接引用它、不会再叠一个重合的点；非点工具 / 交点工具照常继续自己这一步
    // （见 geometryToolBag.js 的 revealHiddenIntersection）
    if (type === 'click') revealHiddenIntersectionAtClick(x, y);
    tools[tool].toolEvent(type, x, y);
    drawContent();
    refreshToolFloating();
    // 画到一半时也要让撤销按钮亮起来（用来取消这次的半成品）
    refreshStorageButton();
}
