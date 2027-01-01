/* tool.js */
let tool, menuTool, subTool;
const toolMenus = {
    // 样式刷是全局性的操作（给任意图形刷样式），挂在通用档、紧挨橡皮擦，
    // 后面用一条分隔线跟「作图类」工具分开（见 toolMenuDividers）
    // 橡皮擦已并进「刷/擦」工具的浮层（样式刷的第 3 项），这里不再单列
    'general': [
        'move', 'styleBrush', 'metric', 'point', 'line', 'circle', 'lineSegment', 'compass', 'intersection'
    ],
    'point': [
        'point', 'intersection'
    ],
    'line': [
        'line', 'ray', 'lineSegment', 'lineType'
    ],
    'circle': [
        'circle', 'compass', 'threePointCircle', 'semicircle', 'arc', 'arc3'
    ],
    'construct': [
        'parallelLine', 
        'perpendicularLine', 
        'perpendicularBisector', 
        'angleBisector',
        'compass', 
        'middlePoint', 
        'threePointCircle', 
        // 切线挨着三点圆（都是「圆」这一类的高级作图），排在定值角之前
        'tangent',
        // 极点极线也跟圆相关，紧挨切线
        'polePolar',
        "fixedAngle",
        // 复制角放在构造工具栏末尾
        "copyAngle",
    ],
}
const toolMenuDefaultValue = {
    'general': "move",
    'point': "point",
    'line': "line",
    'circle': "circle",
    'construct': "parallelLine",
}
// 工具栏里的分隔线：值为「某个工具之后插一条竖线」，用来把功能性质不同的工具分组
const toolMenuDividers = {
    // 测量与刷擦同属「辅助」一组，分隔线放到测量之后
    'general': ['metric'],
    'line': ['lineSegment'],
    'circle': ['threePointCircle'],
}
const toolItems = {
    'move': {
        'switch': ["choiceDraw", "moveView"],
        "button": ["restoreTransform", "objectStyle", "deleteObject", "clear"],
    },
    'styleBrush': {
        // 「刷 / 擦」工具栏（浮层）：四种模式，按 隐藏刷 / 样式刷 / 橡皮 / 点擦橡皮 排列
        //   隐藏刷＝点到的图形直接隐藏（光标与橡皮一致）；
        //   样式刷＝先点一个图形当样式来源，之后点到的图形套用它的颜色 / 粗细 / 标签显示；
        //   橡皮＝点 / 拖擦掉任意图形；点擦橡皮＝只擦点
        'switch': ["brushHidden", "brushStyle", "eraser", "pointEraser"],
        "button": ["clear"],
    },
    'eraser': {
        "switch": ["any", "choicePoint"],
    },
    // 测量工具组：长度 / 角度 / 面积 / 关系判断（关系判断本轮先占位）
    'metric': {
        'switch': ['metricLength', 'metricAngle', 'metricArea', 'metricRelation'],
        // 先「取消选择」再「预设样式」（与其他工具一致，预设按钮放最后）
        "button": ['clear', 'metricStyle'],
    },
    'point': {
        "button": ["pointStyle"],
    },
    // 线类工具（直线 / 射线 / 线段）：subTool 就是工具名，没有小项
    'line': {
        "button": ["clear", "lineStyle"],
        "choice": {"line": {"point1": 'point', "point2": 'point'}},
    },
    'ray': {
        "button": ["clear", "lineStyle"],
        "choice": {"ray": {"point1": 'point', "point2": 'point'}},
    },
    'lineSegment': {
        "button": ["clear", "lineStyle"],
        "choice": {"lineSegment": {"point1": 'point', "point2": 'point'}},
    },
    'lineType': {
        // 切换线类型：点画布上的直线 / 射线 / 线段就把它的类型换成下一种，没有小项与浮动按钮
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
    'tangent': {
        // 三种取法：过点作切线（默认）/ 与直线平行的切线 / 两圆公切线；小项图标分别是
        // svg-tangent / svg-tangentParallel / svg-twoCircleTangent。
        // 「平行切线」「两圆公切线」暂时不列出来（开关见 constructToolBag.js 的
        // TANGENT_PARALLEL_ENABLED / TWO_CIRCLE_TANGENT_ENABLED）：它们的 gmt 写法原版游戏
        // 还不支持，导出的关卡导不进去
        'switch': ['tangent'],
        "button": ["clear", "lineStyle"], 
        "choice": {"tangent": {"point": 'point', "circle": 'circle'},
            "tangentParallel": {"line": 'line', "circle": 'circle'},
            "twoCircleTangent": {"circle1": 'circle', "circle2": 'circle'}},
    }, 
    'polePolar': {
        // 浮动栏两种小项：极线（默认）/ 极点；图标分别是 svg-polarLine / svg-polarPoint。
        // 极点 = 线 + 圆（choice1 / choice2），极线 = 点 + 圆（point / circle）——
        // 键名分别对应 ExceptPointBaseToolTemplate 与 MixPointBaseToolTemplate 的缓存键。
        // 样式按钮两个都建好，按当前小项只显示对应的那个：极线用线样式、极点用点样式
        'switch': ['polarLine', 'polarPoint'],
        "button": ["clear", "lineStyle", "pointStyle"],
        "choice": {"polarPoint": {"choice1": 'line', "choice2": 'circle'},
            "polarLine": {"point": 'point', "circle": 'circle'}},
    },
    'angleBisector': {
        // 两线模式暂时不列出来（见 constructToolBag.js 的 TWO_LINE_BISECTOR_ENABLED）
        'switch': ['threePointAngleBisector'],
        "button": ["clear", "lineStyle"], 
        "choice": {"threePointAngleBisector": {"point1": 'point', "point2": 'point', "point3": 'point'},
            "twoLineAngleBisector": {"choice1": 'line', "choice2": 'line'}},
    }, 
    'compass': {
        // 复制圆规暂时不列出来：小项按钮只按 switch 渲染，去掉这一项就只剩三点圆规（choice 与
        // constructToolBag / canvas.js 里的分支先留着，恢复时把它加回 switch 即可）
        'switch': ['threePointCompass'],
        "button": ["clear", "circleStyle"], 
        "choice": {"threePointCompass": {"point1": 'point', "point2": 'point', "point3": 'point'},
            "compassCopy": {"point": 'point', "circle": 'circle'}},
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
    'semicircle': {
        "button": ["clear", "circleStyle"],
        "choice": {"general": {"point1": 'point', "point2": 'point'}},
    },
    'arc': {
        "button": ["clear", "circleStyle"],
        "choice": {"general": {"point1": 'point', "point2": 'point', "point3": 'point'}},
    },
    'arc3': {
        "button": ["clear", "circleStyle"],
        "choice": {"general": {"point1": 'point', "point2": 'point', "point3": 'point'}},
    },
    'fixedAngle': {
        "button": ["clear", "lineStyle"], 
        // 取点顺序：先角的一条边上的点（point1），再顶点（point2）——
        // 定义里第一个点是顶点，顺序在 FixedAngleConstructTool 里倒过来
        "choice": {"general": {"point1": 'point', "point2": 'point'}},
    }, 
    'copyAngle': {
        "button": ["clear", "lineStyle"], 
        // 5 个取点：point1=A（源角一边）、point2=B（源角顶点）、point3=C（源角另一边）、
        // point4=E（目标顶点）、point5=D（目标始边上一点）；gmt 顺序 [A,B,C,D,E] 在工具里倒过来
        "choice": {"general": {"point1": 'point', "point2": 'point', "point3": 'point', "point4": 'point', "point5": 'point'}},
    }, 
}

/**
 * 生成工具项
 * @param {string} selectMenuTool 
 */
function generateTool(selectMenuTool) {
    const toolbar = document.getElementById('container_toolbar');
    // 精简画板（答案的「逐步绘制」）只用得上移动工具：工具栏里就一个 move，
    // 这样这条工具栏可以留着显示（比整条藏起来更自然，见 index.css 的 .mode-stepview）
    const stepview = document.body.classList.contains('mode-stepview');
    const toolsList = stepview ? ['move'] : toolMenus[selectMenuTool];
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
            }

            toolbar.appendChild(toolDocumentElement);
            // 分组分隔线（例如通用档里样式刷之后）
            if ((toolMenuDividers[selectMenuTool] || []).includes(item)) {
                const separator = document.createElement('div');
                separator.classList.add('tool-separator');
                toolbar.appendChild(separator);
            }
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
    choiceTool(stepview ? 'move' : toolMenuDefaultValue[selectMenuTool]);
}

/**
 * 加载工具小项
 */
function loadToolSwitchButton(tool) {
    const toolSwitchButton = document.getElementById("floating-bar-buttons");
    const toolSwitchs = toolItems[tool]?.switch;
    // 精简画板（答案的「逐步绘制」）：浮动栏不要「调整对象样式」—— 那是编辑图形用的，
    // 这个窗口只用来一步步看 / 撤回解法
    const stepview = document.body.classList.contains('mode-stepview');
    const toolButtons = (toolItems[tool]?.button || []).filter(name => !(stepview && name === 'objectStyle'));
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
        refreshToolFloating();
    }
    // 场景化样式按钮：极点/极线只留对应样式；关系判断不提供预设样式
    refreshSubToolStyleButtons(tool);
    // 先显示，再读一次布局让手机上当帧排好；不再先隐藏一下（会闪）
    toolSwitchButton.style.display = 'flex';
    void toolSwitchButton.offsetWidth;
}

/**
 * 按当前小项刷新场景化样式按钮 过程函数
 * - 极点 / 极线：浮动栏里直线 / 点两个样式按钮都建好，按当前小项只留一个
 * - 测量：关系判断只分析两个对象，不生成测量对象，收起预设样式按钮
 * @param {string} currentTool
 */
function refreshSubToolStyleButtons(currentTool) {
    if (currentTool === 'metric') {
        const button = document.getElementById('button-metric-metricStyle');
        if (button) button.style.display = subTool === 'metricRelation' ? 'none' : '';
        return;
    }
    if (currentTool !== 'polePolar') return;
    const visible = subTool === 'polarPoint' ? 'pointStyle' : 'lineStyle';
    ['lineStyle', 'pointStyle'].forEach(name => {
        const button = document.getElementById(`button-${currentTool}-${name}`);
        if (button) button.style.display = name === visible ? '' : 'none';
    });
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

/**
 * 选中工具栏 过程函数
 * @param {string} selectTool
 */
function choiceToolMenu(selectTool) {
    if (selectTool) {
        const buttons = document.querySelectorAll('.menu-tool-item');
        // 移除所有按钮的选中状态
        buttons.forEach(btn => {
            btn.classList.remove('active');
        });
    }

    if (!selectTool) return;
    const selectMenuTool = selectTool.slice(0, selectTool.length - 4);
    menuTool = selectMenuTool;
    document.getElementById(`button-${selectMenuTool}-menu`).classList.add('active');
    generateTool(selectMenuTool);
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
    // 工具自己的 clear 只清当前管理器，探索模式那一套也顺手清一次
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
    
    if (selectTool) {
        const buttons = document.querySelectorAll('.tool-item');
        // 移除所有按钮的选中状态
        buttons.forEach(btn => {
            btn.classList.remove('active');
        });
    }
    
    if (selectTool) {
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

    subTool = selectTool;
    document.getElementById(`button-${tool}-${selectTool}`).classList.add('active');
    // 切换测量小项时清掉上一项的取点进度（否则残留的选择会让新一项看起来点不动）
    if (tool === 'metric' && typeof tools?.metric?.clear === 'function') tools.metric.clear();
    drawContent();
    loadChoice(tool);
    refreshToolFloating();
    // 极点极线换样式按钮；关系判断收起预设样式按钮
    refreshSubToolStyleButtons(tool);
}

/**
 * 刷新构造档右下角的「当前高级工具」角标 过程函数
 * 分类图标本身固定（board.html 里画的直尺 + 圆规），角标一直显示最近选过的那个高级工具：
 * 切到别的档、选中别的档的工具时也不消失，这样随时能看到构造档当前是哪个工具
 */
// 角标上显示的高级工具（跨档保留）
let constructMenuCornerTool = null;

function refreshConstructMenuCorner() {
    const corner = document.getElementById('construct-menu-corner');
    if (!corner) return;
    const constructTools = typeof toolMenus === 'undefined' ? [] : (toolMenus.construct || []);
    // 只有从构造档里选中的工具才算数：圆规这类工具在通用档里也有（menuTool 还是 general），
    // 从通用档点它不该把角标换掉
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
    // 分类按钮保持各自的图标（构造档是 board.html 里画的那套直尺 + 圆规）：
    // 而且换进去的模板没有 button-icon-toolbar 这个类，图标大小也会跳一下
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
            }else if (item === 'metricStyle'){
                if (typeof drawMetricStyle === 'function') drawMetricStyle();
            }else if (item === 'objectStyle'){
                setObjectStyleAble(item);
            }else if (item === 'deleteObject'){
                setDeleteObjectAble(item);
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
    // 删除选中对象：整批选中里任意一个就亮（Ctrl 加选后点掉第一个、只剩 choice2 也别误灰）
    function setDeleteObjectAble(item) {
        const buttonDE = document.getElementById(`button-${tool}-${item}`);
        if (!buttonDE) return;
        const svg = buttonDE.querySelector('svg');
        const selected = typeof tools[tool]?.selectedElements === 'function'
            ? tools[tool].selectedElements() : [];
        let able = selected.length > 0;
        if (!able) able = !!geometryManager.getToolKey(tool, 'choice');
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
    }else if (action === 'metricStyle') {
        // 测量工具的预设样式：颜色 / 粗细 / 标签（字号 / 位数等在元素一览里调）
        event?.stopPropagation();
        if (typeof openMetricStyleConfig === 'function') openMetricStyleConfig();
    }else if (action === 'objectStyle') {
        // 调整已选中对象的样式
        event?.stopPropagation();
        openObjectStylePopup();
    }else if (action === 'deleteObject') {
        // 删除移动工具选中的对象：连同它的所有子对象（依赖它作出来的图形）一起删，可撤销。
        // 多选时一次删掉整批（一次点击记一步历史）：原来只删选中栏里的第一个
        const selected = typeof tools[tool]?.selectedElements === 'function' ? tools[tool].selectedElements() : [];
        const ids = selected.map(item => item.getId());
        if (!ids.length) {
            const fallback = geometryManager.getToolKey(tool, 'choice');
            if (fallback) ids.push(fallback.getId());
        }
        if (ids.length) {
            // 先删的可能是后一个的父图形（子对象跟着一起没了）：删之前再确认一次还在不在
            ids.forEach(id => { if (geometryManager.get(id)) geometryManager.deleteObject(id); });
            geometryManager.deleteTool(tool);
            window.dispatchEvent(new CustomEvent('storage', {detail: {type: 'delete'}}));
        }
    }
    drawContent();
    refreshToolFloating();
}

/* ------------------------------------------------------------------
 * 样式弹层与样式按钮预览
 * ------------------------------------------------------------------ */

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
 * 事件处理 过程函数
 * @param {string} type
 * @param {number} x
 * @param {number} y
 */
function operateEventFunction(type, x, y) {
    // 画板的点击 / 拖动坐标来自整数（或接近整数）的屏幕像素，除同一份 transform 后比例天然
    // 是简单有理数，关系判断会把任意两点的距离误判成奇异比例。这里在**屏幕像素层**加一点
    // 不到 0.1px 的随机扰动：肉眼看不出落点偏移，但足以打散这种人为的有理关系。
    // 放在工具之前、吸附之后，不动吸附结果与构造点（它们的坐标由几何计算给出）
    x += (Math.random() - 0.5) * 0.04;
    y += (Math.random() - 0.5) * 0.04;
    // 画板 / 制题器 / 求解器里不限制取点范围：网格是作图背景，题面之外还要留出自由作图的地方。
    // 只有游玩模式（关卡游玩 / 试玩）才把点限制在网格范围内（见 playPage.js 所用的 toolPlayPage.js）
    //
    // 点在任何「隐藏交点」的位置上都先把那个交点显示出来（点工具 / 交点工具 / 其它工具取点时顺手
    // 点的点一视同仁）。这一步必须在工具之前：工具取点时会直接引用它，不会再叠一个重合的点；
    // 非点工具 / 交点工具照常继续自己这一步（见 geometryToolBag.js 的 revealHiddenIntersection）
    if (type === 'click') revealHiddenIntersectionAtClick(x, y);
    tools[tool].toolEvent(type, x, y);
    drawContent();
    refreshToolFloating();
    // 画到一半时也要让撤销按钮亮起来（用来取消这次的半成品）
    refreshStorageButton();
}
