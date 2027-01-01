/* i18n.js */
/**
 * 双语支持
 * 页面上的静态文案用 data-i18n="键" 标注，脚本里的文案用 t('键') 取；
 * 语言存在 localStorage（默认跟随浏览器语言），在首页切换。
 */

/**
 * 旧版本地缓存重命名：i18n.js 在所有页面最先加载，currentLang() 加载时就会读语言键，
 * 所以旧键必须在这里直接改成新键。旧键存在就以旧值为准，不再做备份 / 标记 / 恢复入口。
 * 旧键用拼接方式书写，避免在源码里重新引入已弃用的完整标识。
 */
(function renameLegacyStorage() {
    try {
        const oldPrefix = 'eure' + 'vival';
        const newPrefix = 'geombp';
        const oldKey = name => `${oldPrefix}-${name}`;
        const newKey = name => `${newPrefix}-${name}`;
        const read = key => {
            try { return localStorage.getItem(key); } catch (error) { return null; }
        };
        const write = (key, value) => {
            try { localStorage.setItem(key, value); } catch (error) { /* 隐私模式忽略 */ }
        };
        const remove = key => {
            try { localStorage.removeItem(key); } catch (error) { /* 隐私模式忽略 */ }
        };
        const parseObject = raw => {
            if (!raw) return null;
            try {
                const value = JSON.parse(raw);
                return value && typeof value === 'object' && !Array.isArray(value) ? value : null;
            } catch (error) { return null; }
        };
        const rename = (name, convert = value => value) => {
            const raw = read(oldKey(name));
            if (raw === null) return;
            const value = convert(raw);
            if (value !== null && value !== undefined) {
                write(newKey(name), typeof value === 'string' ? value : JSON.stringify(value));
            }
            remove(oldKey(name));
        };

        rename('lang');
        rename('stats');

        // 样式预设：旧版共用一组 metric，直接拆成三组独立新预设
        rename('style-presets', raw => {
            const old = parseObject(raw);
            if (!old) return null;
            const out = {};
            ['point', 'line', 'circle'].forEach(type => {
                if (old[type] && typeof old[type] === 'object') out[type] = Object.assign({}, old[type]);
            });
            if (old.metric && typeof old.metric === 'object') {
                const fields = {
                    metricLength: ['color', 'width', 'fontSize', 'decimals', 'showName'],
                    metricAngle: ['color', 'width', 'fontSize', 'decimals', 'angleRadiusLevel', 'showName'],
                    metricArea: ['color', 'width', 'fontSize', 'decimals', 'fillOpacity', 'showName'],
                };
                Object.entries(fields).forEach(([type, keys]) => {
                    const preset = {};
                    keys.forEach(key => {
                        if (old.metric[key] !== undefined) preset[key] = old.metric[key];
                    });
                    out[type] = preset;
                });
            }
            return out;
        });
    } catch (error) { /* 重命名失败不影响页面启动 */ }
})();

const I18N_DICT = {
    zh: {
        // 首页
        'index.title': 'Geommunity Blueprint | 几何作图资料库',
        'index.brand': 'Geommunity Blueprint',
        'index.hero': '几何作图资料库',
        'index.lede': '探索、制作并求解多样的几何作图题。',
        'index.section': '开始使用',
        'index.sectionNote': '选择一个工作区',
        'index.board': '画板',
        'index.boardNote': '自由作图、任意发挥',
        'index.levels': '关卡游玩',
        'index.levelsNote': '按关卡包浏览，支持搜索',
        'index.maker': '自制关卡',
        'index.makerNote': '标出初始与所求，导出成关卡',
        'index.solver': '求解器',
        'index.solverNote': '按工具与步数搜索作图方案',
        // 首页「统计数据」：使用时长 / 关卡达成 / 本机作图记录；下面再接清除缓存列表
        'index.statsTitle': '统计数据',
        'index.statsHeading': '统计信息',
        'index.statUsage': '使用时长',
        'index.statPlay': '游玩时长',
        'index.statMaker': '制题时长',
        'index.statSearch': '搜索时长',
        'index.statLevels': '完成关卡数',
        'index.statStars': '星星',
        'index.statEStar': 'E星',
        'index.statLStar': 'L星',
        'index.statRecords': '作图记录',
        'index.statLoading': '加载中…',
        'index.statHours': '小时',
        'index.statMinutes': '分',
        // 首页「清除缓存」：本机保存的全部作图记录（历史记录）
        'index.clearCache': '清除缓存',
        'index.clearCacheNote': '列出本机保存的全部作图记录，按模式分组。',
        'index.clearCacheNone': '本机还没有保存过作图记录',
        'index.recordModeNormal': '画板',
        'index.recordModeMaker': '制题器',
        'index.recordModeSolver': '求解器',
        'index.recordModeLevel': '关卡游玩',
        'index.recordModeTestPlay': '试玩',
        'index.aboutTitle': '关于本站',
        'index.about': 'Geommunity Blueprint 把更多各式各样的作图题搬到网页上：可以自由作图、按关卡游玩、制作自己的关卡，也可以用求解器搜索构造方案。',
        'index.dataTitle': '数据来源',
        'index.data': '关卡数据整理自「Geommunity Blueprint」造题计划收集的原始资料，关卡与解法图的版权归原作者所有。',
        'index.language': '语言',
        'index.langZh': '中',
        'index.langEn': 'En',
        'index.settings': '设置',
        'index.menu': '设置菜单',
        'index.darkMode': '深色模式',
        'index.switchToDark': '切换到深色模式',
        'index.switchToLight': '切换到浅色模式',
        'index.repo': 'GitHub 仓库',
        'index.qq': '开发交流 QQ 群',
        'index.euclidea': 'Euclidea 官网',
        'index.ggb': 'GeoGebra 官网',
        'index.sourceLink': '项目说明',
        'index.readmeTitle': '项目说明',
        'index.readmeFailed': '项目说明加载失败。',
        'index.changelogTitle': '变更日志',
        'index.changelogFailed': '变更日志加载失败。',
        'index.footer': 'Geommunity Blueprint · GitHub Pages',

        // 关卡列表 / 关卡包 / 搜索
        'levels.title': '关卡包总览 | Geommunity Blueprint',
        'levels.heading': '关卡游玩',
        'levels.lede': '选择一个关卡包，进入后再浏览其中的题目。',
        'levels.back': '返回首页',
        'levels.searchPlaceholder': '搜索关卡…（标题 / 说明 / 关键词 / L、E 步数）',
        'levels.index': '02 / 关卡游玩',
        'pack.title': '关卡列表 | Geommunity Blueprint',
        'pack.eyebrow': '关卡列表',
        'pack.heading': '关卡列表',
        'pack.back': '返回',
        'pack.searchPlaceholder': '搜索关卡…',
        'pack.searchIn': '搜索 {name} 的关卡…',
        'pack.levels': '{count} 个关卡',
        'pack.lede': '{count} 个关卡，选择一关开始作图。',
        'pack.failed': '关卡包加载失败，请检查数据索引。',
        'pack.stepsUnknown': '步数未标注',
        // 本关限定了工具（关卡列表 / 搜索结果里跟在关卡名后面的橙色标签）
        'pack.toolStraightedge': '单尺',
        'pack.toolCompass': '单规',
        'pack.toolGrid': '网格',
        'pack.toolSpecial': '特殊',
        'pack.prev': '上一页',
        'pack.next': '下一页',
        'search.title': '搜索关卡 | Geommunity Blueprint',
        'search.heading': '搜索关卡',
        'search.lede': '可以搜标题、说明、关键词和 L / E 步数；多个条件用空格隔开（例如「切线 正方形」或「中点 5L」）。',
        'search.placeholder': '输入关键词，多个条件用空格隔开…',
        'search.recommend': '推荐搜索',
        // 返回键只写「返回」：落点按来路定（从某个包的关卡列表进搜索页就回那个包，
        // 从关卡包总览进来就回总览，见 search.js 里的 search-back）
        'search.back': '返回',
        'search.scope': '只搜索「{name}」',
        'search.found': '找到 {count} 关',
        'search.all': '共 {count} 关，输入关键词开始搜索。',
        'search.failed': '关卡数据加载失败，请检查数据索引。',
        'maker.title': '自制关卡 | Geommunity Blueprint',
        'maker.eyebrow': '03 / 自制关卡',
        'maker.heading': '自制关卡',
        'maker.lede': '在画板中完成图形后，使用工具栏上的标记按钮标出初始条件与所求对象，再导出 gmt。',
        'maker.back': '返回首页',
        'maker.start': '开始编辑',
        'maker.startNote': '进入画板，支持本地记录与导入导出。',
        'maker.open': '打开编辑器 →',
        'maker.flowTitle': '工作流',
        'maker.flow': '画板 → 标记给定 / 所求 → 试玩 → 导出 gmt → 提交到 Issue。',
        'solver.title': '求解器 | Geommunity Blueprint',
        'solver.eyebrow': '04 / 求解器',
        'solver.heading': '求解器',
        'solver.lede': '纯 JavaScript 搜索器在 Worker 中运行，不阻塞页面，可以从画板带入图形。',
        'solver.back': '返回首页',
        'solver.fromBoard': '从画板求解',
        'solver.fromBoardNote': '打开画板，当前图形会通过本地存储交给求解器。',
        'solver.enterBoard': '进入画板 →',

        // 画板 / 关卡 / 制题器 / 求解器
        'common.close': '关闭',
        'common.cancel': '取消',
        'common.confirm': '确定',
        'common.import': '导入',
        'board.pageTitleBoard': '画板',
        'board.pageTitleMaker': '制题器',
        'board.pageTitleSolver': '求解器',
        'board.menu': '菜单',
        'board.help': '帮助',
        'board.explore': '探索',
        'board.construct': '构造面板',
        'board.overview': '元素一览',
        'board.record': '记录',
        'board.clearCanvas': '清空画布',
        'board.screenshot': '截图',
        'board.screenshotSaved': '已导出画板截图',
        'board.designMode': '设计模式',
        'board.viewAnswer': '查看答案',
        'board.openSolver': '打开求解器',
        'board.closeMenu': '关闭菜单',
        'board.darkMode': '深色模式',
        'board.lightMode': '浅色模式',
        'board.exportGmt': '导出 gmt',
        'board.importGmt': '导入 gmt',
        // 制题器菜单上的两项：菜单里省掉「gmt」，弹层标题仍写全
        'board.menuExport': '导出',
        'board.menuExportRecord': '导出记录',
        'board.menuImport': '导入',
        'board.menuImportRecord': '导入记录',
        'board.overwriteAsk': '画布上已有内容，继续将覆盖当前图形，且未保存的内容会丢失。确定继续吗？',
        'board.overwriteTitle': '覆盖确认',
        'board.testPlayImportNeedEmpty': '只有从空白制题器进入试玩时才能导入记录',
        'board.testPlayImportNeedValid': '导入的 gmt 需要包含非空的 initial / named、result、explore 设定行',
        // 网格作图（模式 3）：生成按钮、弹层与画布上的「格线」
        'board.gridButton': '生成网格',
        'board.gridTitle': '生成网格',
        'board.gridCols': '列数',
        'board.gridRows': '行数',
        'board.gridUnit': '单位长度',
        'board.gridRangeHint': '列数与行数填 2–20 的整数，单位长度默认 50；已经生成过网格时，再确认一次就是改大小。',
        'board.gridFailed': '没能生成网格，请检查行列数。',
        'board.gridLabel': '格线',
        // 标记面板里的网格行（带上行列数，见 board-tools 的 markListOf）
        'board.gridSize': '网格（{m}×{n}）',
        'board.gridNoMark': '网格是一整块，不能标记',
        'board.gridOutOfRange': '点只能取在网格范围内',
        'board.testPlay': '试玩',
        'board.testPlayFailed': '图形太多，浏览器的临时存储装不下，试玩开不了（可以删掉一些图形再试）',
        'board.backHome': '返回首页',
        'board.backPack': '返回关卡包',
        'board.backQuiz': '返回题目',
        'board.backMaker': '返回制作环境',
        'board.backPrevious': '返回上一界面',
        'board.markInitial': '标记给定',
        'board.markResult': '标记所求',
        'board.clearMarks': '清除标记',
        'board.markedTitle': '已标记对象',
        'board.markGiven': '给定',
        'board.markNamed': '带标签给定',
        'board.markMovepoints': '可移动点',
        'board.markResultJudge': '所求判定',
        'board.markResultShown': '所求显示',
        'board.markExplore': '探索显示',
        'board.markLabelPrompt': '给 {id} 输入标签（留空用对象名；可多字符；^ / _ 上 / 下标）',
        'board.markGoalGroup': '所求',
        'board.markGoalIndex': '所求 {index}',
        'board.markJudged': '判定',
        'board.markShownShort': '显示',
        'board.markEmpty': '尚未标记',
        'board.markSolution': '解 {index}',
        'board.markSolutionAdd': '增加一个解',
        'board.markSolutionRemove': '删除最后一个解',
        'board.answerTitle': '答案图',
        'board.answerAsk': '确定要查看答案吗？',
        'board.answerWarn': '看答案会少一点自己作图的乐趣。',
        'board.answerEmpty': '这一关暂时没有收录答案图。',
        'board.answerHint': '图片名是该解法对应的星标步数，点开后可缩放。',
        'board.zoomIn': '放大',
        'board.zoomOut': '缩小',
        'board.zoomRotate': '旋转',
        'board.zoomHint': '滚轮 / 双指 / 双击缩放 · 点空白处或 × 关闭',
        'board.answerStepDraw': '逐步绘制',
        'board.gmtImportFailed': '未能识别 gmt 内容，请检查格式',
        'board.solverNeedSolution': '先作出至少一个解，才能把图形交给求解器。',
        'board.inputNumber': '请输入一个数。',
        'board.inputString': '请输入文本。',
        // 求解器面板
        'board.solverParams': '求解参数',
        'board.solverLimit': '最大步数',
        'board.solverTool': '工具',
        'board.solverToolBoth': '尺规',
        'board.solverToolLine': '单尺',
        'board.solverToolCircle': '单规',
        // 网格作图（模式 3）：可用工具里多一项「网格」，尺寸就写在选项上（取自画布上已生成的网格）
        'board.solverToolGrid': '网格',
        // 制题器 / 求解器：完全落在网格范围外的图形不许标记
        'board.markOutsideGrid': '这个图形完全在网格范围外，不能标记',
        // 制题器 / 求解器：测量对象只是读数展示，不能标记
        'board.metricNoMark': '测量对象不能标记',
        'board.styleRestoreDefault': '恢复默认',
        'board.styleRestored': '已恢复默认',
        'board.stylePresetModeTip': '该预设仅在自由画板模式生效，制题器/求解器需要进入画板后调节',
        'index.presetSettings': '设置预设',
        'index.presetHeading': '预设',
        'index.presetTypes': '对象类型',
        'index.presetInfo': '预设信息',
        'index.presetPreview': '预览',
        'index.presetPoint': '点',
        'index.presetLine': '线',
        'index.presetCircle': '圆',
        'index.presetLength': '长度',
        'index.presetAngle': '角度',
        'index.presetArea': '面积',
        // 关系判断：选两个对象后弹窗展示关系
        'board.relationTitle': '关系判断',
        'board.relationTitleWithObjects': '关系判断 · {a} 和 {b}',
        'board.relationFigure': '图形关系',
        'board.relationLength': '长度关系',
        'board.relationAngle': '角度关系',
        'board.relationArea': '面积关系',
        'board.relationCoincident': '重合',
        'board.relationNotCoincident': '不重合',
        'board.relationOnLine': '点在线上',
        'board.relationNotOnLine': '点不在线上',
        'board.relationOnCircle': '点在圆上',
        'board.relationInsideCircle': '点在圆内',
        'board.relationOutsideCircle': '点在圆外',
        'board.relationParallel': '平行',
        'board.relationIntersect': '相交',
        'board.relationPerpendicular': '垂直',
        'board.relationTangent': '相切',
        'board.relationDisjoint': '相离',
        'board.relationContain': '内含',
        'board.relationInternalTangent': '内切',
        'board.relationExternalTangent': '外切',
        'board.relationEqual': '相等',
        'board.relationProportional': '成比例（1：{ratio}）',
        'board.relationNotEqual': '不相等',
        'board.relationRatio': '比例',
        'board.relationRatioValue': '1：{numeric}{exactNote}',
        'board.relationRatioExact': '（可能为 1：{exact}）',
        'board.relationLineNote': '线段 / 射线按所在直线判断',
        'board.relationCircleNote': '半圆 / 圆弧按整圆判断',
        'board.relationMixedError': '不能同时选择图形对象和测量对象',
        'board.relationMetricTypeError': '长度、角度和面积不能相互比较',
        'board.relationNoValue': '选中的对象无法比较',
        // 边搜边看：内核一找到解就上报，搜索途中列表就长出「解法 n」
        'board.solverSearchingFound': '已找到 {count} 个解（搜索中，用时 {seconds} 秒）',
        // 解法自检（高级选项，默认关）：只对当前这组数成立的特解会被剔掉
        'board.solverSelfCheck': '解法自检',
        'board.solverSelfCheckHint': '对每个解把可动点轻挪图幅的 0.1%、重算一遍：只在当前位置成立的特解会被剔除（慢一些，也可能一个解都不剩）',
        'board.solverSelfCheckNote': '；另有 {count} 个解只在当前位置成立，已剔除',
        'board.solverSelfCheckAllRejected': '找到的 {count} 个解都只在当前位置成立（未通过解法自检）',
        // 并行线程数标题后面跟一句推荐值（按设备逻辑核心数估，见 solverPanel）
        'board.solverThreadsRecommended': '（推荐：{count}）',
        // 逐步搜索（高级选项，默认关）：1 步搜一遍、2 步搜一遍 …… 到设定步数
        'board.solverStepwise': '逐步搜索',
        'board.solverStepwiseHint': '按 1 步搜一遍、2 步搜一遍 …… 一直到步数上限（每轮都是一次完整的搜索，各自按「时间上限」单独计时）：短解先出来、随时能停，总用时更长',
        // 进度条的说明（鼠标停在进度条上）：进度 = 已搜情况数 / 预估总情况数（「情况」= 搜索树
        // 的一个节点，无解的也算），顺带已找到的解数与已用时。条右边的百分比就是条的比例
        'board.solverProgressNote': '进度条 = 已搜情况数 / 预估总情况数',
        'board.solverProgressHeuristic': '启发式搜索：进度按已用时间估算',
        'board.solverProgressHeuristicNodes': '已搜 {nodes} 个节点',
        'board.solverProgressNodes': '已搜 {nodes} 个情况（预估共 {total} 个）',
        'board.solverProgressFound': '已找到 {found}/{target} 个解',
        'board.solverProgressTime': '已用时 {elapsed}/{limit} 秒',
        'board.solverProgressDone': '搜索已结束',
        'board.solverTime': '时间上限（秒）',
        'board.solverCount': '解数',
        'board.solverAdvanced': '高级选项',
        'board.solverSymmetry': '对称剪枝',
        'board.solverSymmetryHint': '相邻两步不计先后（更快）；关掉才会启用置换表',
        'board.solverGoalFirst': '目标优先',
        'board.solverGoalFirstHint': '先试与目标有关的作图（通常更快出解）',
        'board.solverLowMemory': '低内存',
        'board.solverLowMemoryHint': '用流式去重省内存；关掉改为在内存里存下全部候选',
        'board.solverHeuristic': '启发式搜索（测试）',
        'board.solverHeuristicHint': '先启发式地用 beam 找一条解（快但不保证搜尽），没找到会自动回退到普通穷举搜索、用剩下的时间继续',
        'board.solverHeuristicNote': '（启发式搜到的解：快路径，未做穷尽证明）',
        'board.solverHeuristicNoSolution': '启发式搜索已停止，没找到解（用时 {seconds} 秒；这不代表无解 —— 换成普通搜索再试）',
        // 关系雷达（求解面板的「关系雷达」页签；手机端是求解图标下面的第二个圆形按钮）：
        // 扫一遍画板，把共线 / 共圆 / 平行垂直 / 定点角 / 线上比 / 等距中心 / 角平分线 / 紧圆规这些
        // 人眼不易察觉的隐含关系列出来，点一条就在画布上用紫色标出来（判定见 solver/bs-relations.js）
        'board.radarTitle': '关系雷达',
        'board.radarTolerance': '容差',
        'board.radarToleranceStrict': '严格（1e-9 × 图幅）',
        'board.radarToleranceNormal': '普通（1e-7 × 图幅）',
        'board.radarToleranceLoose': '宽松（1e-5 × 图幅）',
        'board.radarCollinear': '多点共线',
        'board.radarCollinearHint': '找出现在落在同一条线上的所有点（≥ 最少点数）。载线既看画布上已有的直线 / 射线 / 线段，也看任意两点的连线',
        'board.radarConcyclic': '多点共圆',
        'board.radarConcyclicHint': '找出现在落在同一个圆上的点（≥ 最少点数）。画布上已有的圆直接数上面的点，其余用「三点定圆 + 聚类」找',
        'board.radarParallel': '平行 / 垂直',
        'board.radarParallelHint': '找出互相平行、互相垂直的直线对（射线 / 线段按它们所在直线的方向比）',
        'board.radarParallelGroup': '平行',
        'board.radarPerpendicularGroup': '垂直',
        'board.radarAngle': '定点角',
        'board.radarAngleHint': '找出「过同一个点、夹角正好是给定角度」的两条线',
        'board.radarAngleSpec': '角度',
        'board.radarAngleSpecHint': '逗号分隔，也可以写区间：15,30,45,60,75 或 15..75:15（起点..终点:步长）',
        'board.radarRatio': '线上比',
        'board.radarRatioHint': '在共线的三点里找距离成简单整数比的：|AB| : |AC|（A 是沿线最靠前的那个点）',
        'board.radarRatioSpec': '比值范围',
        'board.radarRatioSpecHint': '一段表示一侧，逗号分隔多段；只写一侧就表示两边相同。写法：10（即 1..10）、√10（即 √1..√10）、1..5:2..6（左右不同）、2..2（单个值）',
        'board.radarEquidistant': '等距中心',
        'board.radarEquidistantHint': '找出「以某个已知点为心、到另外几个点距离相等」的。已经落在同一个圆上的那几点不再重复报：尺规里圆就是「圆心 + 圆上一点」，那不算新信息',
        'board.radarBisector': '角平分线',
        'board.radarBisectorHint': '找出「三条线过同一点、其中一条正好把另外两条的夹角分成两半」的',
        'board.radarRadius': '紧圆规',
        'board.radarRadiusHint': '找「点对的距离正好等于某个圆半径」的：那意味着圆规能把这个半径搬过去（以第一个点为心、过第二个点作圆）。该圆自己的「圆心 + 圆上一点」不算',
        'board.radarRadiusNoCompass': '单尺模式下作不了圆，这一项没有意义',
        'board.radarMore': '更多',
        'board.radarMinPoints': '最少点数',
        'board.radarRun': '开始探测',
        'board.radarStop': '结束探测',
        'board.radarClear': '清除结果',
        'board.radarIdle': '未探测',
        'board.radarScanning': '探测中…',
        'board.radarLive': '实时探测中：增删 / 拖动图形会自动更新结果',
        'board.radarConfigChanged': '参数改了，重新探测一遍',
        'board.radarEmptyBoard': '画板上还没有图形',
        'board.radarFailed': '探测失败',
        'board.radarFound': '找到 {count} 条关系，点一条就在画布上标出来',
        'board.radarNone': '没找到符合条件的隐含关系',
        'board.radarTruncated': '（图形太多，已限流：结果可能不全）',
        'board.radarNothingChecked': '至少勾一项',
        'board.radarGroupEmpty': '这一类没有结果',
        'board.radarCountSuffix': ' 条',
        'board.radarMoreRows': '还有 {count} 条未列出',
        'board.radarChunk': '第 {from}–{to} 条（点开看）',
        'board.radarDeviation': '偏差 {value}',
        'board.radarStale': '已失效',
        'board.radarSeparator': '、',
        'board.radarRowCollinear': '{count} 点共线：{list}',
        'board.radarRowConcyclic': '{count} 点共圆：{list}',
        'board.radarRowParallel': '{first} ∥ {second}',
        'board.radarRowPerpendicular': '{first} ⊥ {second}',
        'board.radarRowAngle': '{first} 与 {second} 成 {degrees}°',
        'board.radarRowRatio': '{first}、{second}、{third} 的线上比 {label}',
        'board.radarRowEquidistant': '以 {center} 为心：{list} 等距',
        'board.radarRowBisector': '{bisector} 平分 {first} 与 {second}（{degrees}°）',
        'board.radarRowRadius': '圆{center}{through}，半径{source}',
        'board.solverTtMb': '置换表（MB）',
        'board.solverTtMbHint': '0 ＝ 不用置换表；只在关掉对称剪枝时生效',
        'board.solverDedup': '去重表容量',
        'board.solverDedupHint': '低内存模式下每步最多记多少状态（0 ＝ 不限）',
        'board.solverThreads': '并行线程数',
        'board.solverThreadsHint': '1 ＝ 单线程；大于 1 用多个 Worker 并行搜索（按搜索树的前缀切分）',
        'board.solverEps': '容差',
        'board.solverEpsHint': '数值比较的容差；留空 = 按图幅自动算（1e-11 × 图幅）',
        'board.solverEpsAuto': '自动',
        'board.solverRun': '开始求解',
        'board.solverStop': '暂停求解',
        'board.solverResume': '继续求解',
        'board.solverEnd': '结束求解',
        'board.solverResumed': '继续搜索…',
        'board.solverStopped': '搜索已暂停',
        'board.solverPrevStep': '上一步',
        'board.solverNextStep': '下一步',
        'board.solverClear': '清空解法',
        'board.solverIdle': '等待搜索',
        'board.solverSearching': '搜索中…',
        'board.solverNeedGoal': '请先把要作出来的对象标记为「所求判定」。',
        'board.solverFailed': '求解失败：{error}',
        'board.solverUnknownError': '未知错误',
        'board.solverLoadFailed': '求解器加载失败',
        'board.solverFound': '找到 {count} 个解（用时 {seconds} 秒）',
        'board.solverNoSolution': '{limit} 步以内没有解法（已穷尽，用时 {seconds} 秒）',
        'board.solverTimeoutNoSolution': '超时（{seconds} 秒），还没有找到解法',
        'board.solverTimeoutPartial': '超时（{seconds} 秒）：已找到 {found}/{requested} 个解',
        'board.solverTimeLimitPaused': '已到时间上限（{seconds} 秒），可继续求解',
        'board.solverSolutionIndex': '解法 {index}（{steps} 步）',
        'board.solverReportButton': '文字步骤',
        'board.solverReportTitle': '解法 {index}（{steps} 步）文字步骤',
        'board.solverReportChineseOnly': '步骤说明目前只有中文。',
        'board.solverNoReport': '（没有步骤说明）',
        'board.solverStepInfo': '第 {step}/{total} 步',
        'board.solverNoSteps': '无须作图',
        'board.solverCleared': '已清空解法列表',
        'board.unavailable': '当前不可用',
        'board.clearCanvasAsk': '确认清除吗？',
        'board.backConfirm': '确定要退出吗？',
        'board.movepointOnlyFree': '只能标记可自由拖动的图形',
        'board.objectPoint': '点',
        'board.objectLine': '直线',
        'board.objectSegment': '线段',
        'board.objectRay': '射线',
        'board.objectCircle': '圆',
        'board.objectSemicircle': '半圆',
        'board.objectArc': '弧',
        'board.recordRename': '重命名',
        'board.recordDeleteAsk': '确定删除此条记录吗？',
        'board.recordDeleteSelectedAsk': '确定删除选中的记录吗？',
        'board.recordSave': '保存作图',
        'board.recordSelectAll': '全选',
        'board.recordMultiSelect': '多选',
        'board.recordExitMultiSelect': '退出多选',
        'board.recordClosePanel': '关闭记录面板',
        'board.recordImport': '导入记录',
        'board.recordImportCode': '导入 gmt 代码',
        'board.recordImportFile': '导入 gmt 文件',
        'board.recordExport': '导出',
        'board.recordExportSelected': '导出选中的记录',
        'board.recordDelete': '删除此条',
        'board.recordDeleteSelected': '删除选中的记录',
        'board.recordViewCode': '查看 gmt 代码',
        'board.recordSaveFile': '导出为 gmt 文件',
        'board.recordCopy': '复制',
        'board.recordGmtCode': '记录（gmt 代码）',
        'board.recordSaved': '已保存这条作图',
        'board.recordExists': '记录里已经有一样的构造',
        'board.recordNothing': '还没有可保存的作图',
        'board.recordFailed': '保存失败：本地存储写不进去了',
        'board.recordImported': '已导入记录',
        'board.recordImportFailed': '这份 gmt 解析不了，没能导入',
        'board.recordEmpty': '还没有记录：作出图形后用左上角的加号保存',
        'level.restartAsk': '确认重新开始吗？',
        'level.pageTitle': '关卡游玩',
        'level.testPlayTitle': '试玩',
        'level.goal': '目标：',
        'level.noTarget': '未标注目标',
        'level.tickDone': '完成',
        'level.reachedBefore': '曾达标',
        'level.complete': '构造完成',
        'level.done': '完成',
        'level.all': '全部',
        'level.hidden': '隐藏',
        'level.initial': '初始',
        'level.movepoints': '可动点',
        'level.result': '所求',
        'level.explore': '探索',
        'help.title': '使用帮助',

        // 帮助内容
        'help.board': '画板：左侧工具栏选择工具，画布上点击（有些工具需要点击多次）即可作图；拖动可平移视图，滚轮缩放。\n顶栏右侧依次是：菜单（构造面板 / 元素一览 / 记录 / 清空画布 / 打开求解器）、撤销、重做、返回。\n「菜单 → 打开求解器」会把画布上的图形交给求解器搜索构造方案。\n鼠标停在按钮上时，工具栏上方会显示这个按钮的说明。',
        'help.level': '关卡：按标题给出的目标作图，画布上的黑色对象是题目条件，金色对象是你作出的所求。\n每作出一个所求，右上角会弹出通关界面：完成勾表示作出了解，L / E 勾表示步数不超过最佳步数，V 勾表示作出了全部多解。\n顶栏右侧是 LE 计数器与返回按钮；「探索」可以把所求的关联图形标金显示，方便观察。\n「菜单 → 查看答案」可以看该关收录的解法图（会先确认一次）。\n注意：许多关卡的预绘制不够稳定，请尽量不要大范围拖动给定图形。',
        'help.maker': '制题器：先用工具画出题目条件与解法，再用工具栏上的标记按钮把对象标记为「初始」或「所求」。\n初始对象在关卡里会直接显示（黑色），所求对象用于判定玩家是否作出。\n「导出 gmt」可以查看代码、下载文件或提交到 Issue；「试玩」用当前图形进入游玩模式预览。',
        'help.solver': '求解器：求解参数中设置最大步数与可用工具，点击「开始求解」后会用 Web Worker 搜索作图方案。\n画布上的图形是搜索的已知条件，搜索结果会在下方的状态栏显示。\n注：搜索到的解不保证正确，它只保证在当前这组数上命中目标，请自己核对每一条解，或尝试开启「解法自检」。此外，该求解器暂不支持自动标点，若给定图形中的点过少（如部分单尺关卡），请尝试再绘制1~2个动点并加入给定。\n搜索内核由 [Ander](https://github.com/Aricler-Ander) 与 [zzzzzz](https://github.com/qssac2) 共同开发；启发式搜索移植自 [墨染荷韵](https://github.com/CarefreeSongs712) 的 bs v12；关系雷达移植自 [YX-hueimie](https://github.com/YX-hueimie) 的 Geosolver。',
        'help.makerPlay': '试玩：把刚做好的题目按关卡游玩的方式验一遍，用来检查标记与解法是否正确。\n黑色对象是你标记的「给定」（带标签给定会显示标签），作出「所求」后右上角会弹出通关界面；右上角也是步数计数器与「返回」。\n「探索」可以按探索模式查看标记为探索的内容，自己画在探索画布上的图形会一直留着。\n验完点「返回」回到制题器继续编辑（图形与标记都会保留）。',

        "exception.pointBaseDialogToolTemplateTypeException": "点基工具模板输入类型不匹配",

        // 样式面板 / 元素一览详情
        'board.styleColor': '颜色',
        'board.styleColorMode': '着色方式',
        'board.colorAuto': '自动',
        'board.colorAutoPlay': '关卡配色',
        'board.styleWidth': '粗细',
        'board.styleMetricFontSize': '字号',
        'board.styleMetricDecimals': '位数',
        'board.styleMetricOpacity': '透明度',
        'board.styleMetricRadius': '弧半径',
        'board.styleSize': '大小',
        'board.styleLabel': '标签',
        'board.styleLabelAngle': '标签角',
        'board.styleDashed': '虚线',
        'board.styleHide': '隐藏',
        'board.styleMark': '记号',
        'board.styleShowLabel': '显示标签',
        'board.styleHideLabel': '不显示标签',
        'board.styleHideObject': '隐藏对象',
        'board.stylePickColor': '选择颜色',
        'board.contextSwitches': '选项',
        'board.contextStyle': '样式',
        'board.contextDelete': '删除',
        'board.contextProperties': '属性',
        'board.contextBack': '返回',
        'board.contextCustomColor': '自定义…',
        'board.contextCurrentColor': '当前样式色',
        'board.styleShown': '显示',
        'board.styleNotShown': '不显示',
        'board.styleYes': '是',
        'board.styleNo': '否',
        'board.styleHideThisTip': '点一下隐藏这个图形',
        'board.styleShowThisTip': '已隐藏，点一下显示',
        'board.styleDashedOnTip': '虚线，点一下变回实线',
        'board.styleDashedOffTip': '实线，点一下变虚线',
        'board.styleHideThisObjectTip': '点一下隐藏这个对象',
        'board.styleRestoreObjectTip': '已隐藏，点一下恢复显示',
        'board.widthThin': '细',
        'board.widthSlim': '较细',
        'board.widthMedium': '中',
        'board.widthBold': '较粗',
        'board.widthThick': '粗',
        'board.pointSizeSmall': '小',
        'board.pointSizeSmaller': '较小',
        'board.pointSizeMedium': '中',
        'board.pointSizeLarger': '较大',
        'board.pointSizeLarge': '大',

        // 元素一览详情
        'board.itemPoint': '点',
        'board.itemLine': '线',
        'board.itemCircle': '圆',
        'board.itemMetricValue': '值',
        'board.itemMetricLength': '长度',
        'board.itemMetricAngle': '角度',
        'board.itemMetricArea': '面积',
        'board.itemMeasurement': '测量',
        'board.itemSlope': '斜率',
        'board.itemCenter': '圆心',
        'board.itemIntercept': '截距',
        'board.itemRadius': '半径',
        'board.itemBase': '基底',
        'board.itemValue': '参数值',
        'board.itemShow': '显示',
        'board.itemShowName': '显示名称',
        'board.itemColor': '颜色',
        'board.itemValid': '有效性',
        'board.itemValidYes': '有效',
        'board.itemInvalid': '无效',
        'board.itemSuper': '上层构造',
        'board.itemNone': '无',

        // 各类提示与菜单
        'board.toastGivenNoDelete': '这是关卡给定的图形，不能删除',
        'board.toastGivenNoHide': '这是关卡给定的图形，不能隐藏',
        'board.toastHideBrushOn': '隐藏刷模式',
        'board.toastHideBrushOff': '已退出隐藏刷',
        'board.gmtAuto': '自动',
        'board.gmtIssueBody': '请将下面的 GMT 保存到 data/levels/custom：',
        'board.menuImportGmtCode': '导入 gmt 代码',
        'board.menuImportGmtFile': '导入 gmt 文件',
        'board.menuImportGgbFile': '导入 ggb 文件（实验性）',
        'board.ggbImportFailed': 'ggb 导入失败',
        'board.ggbImportSkipped': '已导入，但 {n} 个对象未能转换：{list}',
        'board.ggbExportSkipped': '已导出，但 {n} 个对象未能转换：{list}',
        'board.ggbExportFailed': 'ggb 导出失败',
        'board.menuViewGmt': '查看 gmt 代码',
        'board.menuSaveGmt': '导出为 gmt 文件',
        'board.menuSaveGgb': '导出为 ggb 文件（实验性）',
        'board.menuIssueGmt': '导出至 Issue',
        'board.gmtCodeTitle': 'gmt 代码',
        'board.zoomImageAlt': '示意图',
        'board.thumbnailAlt': '此处放置缩略图',
        'level.gmtLoaded': 'GMT 已加载',

        // 元素一览面板标题
        'board.elementsTitle': '几何元素一览',

        // 入群题
        'quiz.title': '入群题',
        'quiz.sub': '以下 6 道作图题任选一题完成（Q1、Q5 网格；Q4 单尺；Q6 单规；Q2、Q3 尺规）。',
        'quiz.tagGrid': '网格',
        'quiz.tagStraightedge': '单尺',
        'quiz.tagCompass': '单规',
        'quiz.tagStandard': '尺规',
        'quiz.tagSpecial': '特殊',

        // 搜索页推荐词（显示名；真正搜的是中文关键词，见 search.js）
        'search.chipMidpoint': '中点',
        'search.chipPerpendicularBisector': '垂直平分线',
        'search.chipAngleBisector': '角平分线',
        'search.chipPerpendicular': '垂直',
        'search.chipParallel': '平行线',
        'search.chipTangent': '切线',
        'search.chipIncircle': '内切圆',
        'search.chipCircumcircle': '外接圆',
        'search.chipEquilateral': '正三角形',
        'search.chipSquare': '正方形',
        'search.chipRegularPolygon': '正多边形',
        'search.chipGoldenRatio': '黄金比例',
        'search.chipChord': '弦',
        'search.chipExtremum': '最值',
        'search.chipMultiSolution': '多解',
        'search.chip5L': '5L',
        'search.chip6E': '6E',
        'search.chipStraightedge': '单尺',
        'search.chipTriangle': '三角形',
        'search.chipSegment': '线段',
        'search.chipCenter': '圆心',
        'search.chipDiameter': '直径',
        'search.chipInscribed': '内接',
        'search.chipBisect': '平分',
        'search.chipRightTriangle': '直角三角形',
        'search.chipArea': '面积',
        'search.chipEqualLength': '等长',
        'search.chipGrid': '网格',
        'search.chipLine': '直线',
        'search.chipIncenter': '内心',
        'search.chipRadius': '半径',
        'search.chipRhombus': '菱形',
        'search.chipIsosceles': '等腰三角形',
        'search.chipSemicircle': '半圆',
        'search.chipConcyclic': '共圆',
        'search.chipClipt': 'clipt'
    },
    en: {
        // Home
        'index.title': 'Geommunity Blueprint | Straightedge and Compass Library',
        'index.brand': 'Geommunity Blueprint',
        'index.hero': 'Straightedge and Compass Library',
        'index.lede': 'Explore, build and solve various straightedge-and-compass construction puzzles.',
        'index.section': 'Get started',
        'index.sectionNote': 'Choose a workspace',
        'index.board': 'Board',
        'index.boardNote': 'Draw, play and explore freely',
        'index.levels': 'Level play',
        'index.levelsNote': 'Browse by pack, with search',
        'index.maker': 'Level maker',
        'index.makerNote': 'Mark given and goal objects, export a level',
        'index.solver': 'Solver',
        'index.solverNote': 'Search constructions by tools and moves',
        // Homepage "Statistics": usage time / level progress / local construction records
        'index.statsTitle': 'Statistics',
        'index.statsHeading': 'Statistics',
        'index.statUsage': 'Total time',
        'index.statPlay': 'Level play',
        'index.statMaker': 'Level maker',
        'index.statSearch': 'Solver search',
        'index.statLevels': 'Levels completed',
        'index.statStars': 'Stars',
        'index.statEStar': 'E stars',
        'index.statLStar': 'L stars',
        'index.statRecords': 'Construction records',
        'index.statLoading': 'Loading…',
        'index.statHours': 'h',
        'index.statMinutes': 'm',
        // Homepage "clear cache": every construction record saved on this device
        'index.clearCache': 'Clear cache',
        'index.clearCacheNote': 'Every construction record saved on this device, grouped by mode.',
        'index.clearCacheNone': 'No construction records saved on this device yet',
        'index.recordModeNormal': 'Board',
        'index.recordModeMaker': 'Level maker',
        'index.recordModeSolver': 'Solver',
        'index.recordModeLevel': 'Level play',
        'index.recordModeTestPlay': 'Test play',
        'index.aboutTitle': 'About',
        'index.about': 'Geommunity Blueprint brings additional straightedge-and-compass construction puzzles to the web: draw freely, play levels, make your own levels, or let the solver search for a construction.',
        'index.dataTitle': 'Data',
        'index.data': 'Level data is organised from the archive collected by the "Geommunity Blueprint" level-making plan. Level and solution images belong to their original authors.',
        'index.language': 'Language',
        'index.langZh': '中',
        'index.langEn': 'En',
        'index.settings': 'Settings',
        'index.menu': 'Settings menu',
        'index.darkMode': 'Dark mode',
        'index.switchToDark': 'Switch to dark mode',
        'index.switchToLight': 'Switch to light mode',
        'index.repo': 'GitHub repository',
        'index.qq': 'QQ group',
        'index.euclidea': 'Euclidea official site',
        'index.ggb': 'GeoGebra official site',
        'index.sourceLink': 'README',
        'index.readmeTitle': 'README',
        'index.readmeFailed': 'Failed to load the README.',
        'index.changelogTitle': 'Changelog',
        'index.changelogFailed': 'Failed to load the changelog.',
        'index.footer': 'Geommunity Blueprint · GitHub Pages',

        // Level lists / packs / search
        'levels.title': 'Pack overview | Geommunity Blueprint',
        'levels.heading': 'Level play',
        'levels.lede': 'Pick a pack, then browse the puzzles inside.',
        'levels.back': 'Back to home',
        'levels.searchPlaceholder': 'Search levels… (title / description / keywords / L, E moves)',
        'levels.index': '02 / LEVELS',
        'pack.title': 'Levels | Geommunity Blueprint',
        'pack.eyebrow': 'LEVEL PLAY',
        'pack.heading': 'Levels',
        'pack.back': 'Back',
        'pack.searchPlaceholder': 'Search levels…',
        'pack.searchIn': 'Search levels in {name}…',
        'pack.levels': '{count} levels',
        'pack.lede': '{count} levels. Pick one and start drawing.',
        'pack.failed': 'Failed to load the pack. Please check the data index.',
        'pack.stepsUnknown': 'moves not listed',
        // Levels restricted to one tool (the orange tag after a level name in the lists)
        'pack.toolStraightedge': 's-only',
        'pack.toolCompass': 'c-only',
        'pack.toolGrid': 'Grid',
        'pack.toolSpecial': 'Special',
        'pack.prev': 'Prev',
        'pack.next': 'Next',
        'search.title': 'Search levels | Geommunity Blueprint',
        'search.heading': 'Search levels',
        'search.lede': 'Search titles, descriptions, keywords and L / E moves; separate conditions with spaces (e.g. "tangent square" or "midpoint 5L").',
        'search.placeholder': 'Type keywords, separate conditions with spaces…',
        'search.recommend': 'Suggested',
        'search.back': 'Back',
        'search.scope': 'Only in "{name}"',
        'search.found': '{count} levels found',
        'search.all': '{count} levels in total. Type keywords to search.',
        'search.failed': 'Failed to load level data. Please check the data index.',
        'maker.title': 'Level maker | Geommunity Blueprint',
        'maker.eyebrow': '03 / MAKER',
        'maker.heading': 'Level maker',
        'maker.lede': 'Draw the figure on the board, mark the given and goal objects with the toolbar buttons, then export gmt.',
        'maker.back': 'Back to home',
        'maker.start': 'Start editing',
        'maker.startNote': 'Open the board with local records, import and export.',
        'maker.open': 'Open editor →',
        'maker.flowTitle': 'Workflow',
        'maker.flow': 'Board → mark given / goal → test play → export gmt → open an issue.',
        'solver.title': 'Solver | Geommunity Blueprint',
        'solver.eyebrow': '04 / SOLVER',
        'solver.heading': 'Solver',
        'solver.lede': 'A pure JavaScript search runs in a Web Worker without blocking the page, and can take a figure from the board.',
        'solver.back': 'Back to home',
        'solver.fromBoard': 'Solve from the board',
        'solver.fromBoardNote': 'Open the board; the current figure is handed to the solver through local storage.',
        'solver.enterBoard': 'Open board →',

        // Board / level / maker / solver
        'common.close': 'Close',
        'common.cancel': 'Cancel',
        'common.confirm': 'OK',
        'common.import': 'Import',
        'board.pageTitleBoard': 'Board',
        'board.pageTitleMaker': 'Level maker',
        'board.pageTitleSolver': 'Solver',
        'board.menu': 'Menu',
        'board.help': 'Help',
        'board.explore': 'Explore',
        'board.construct': 'Tools',
        'board.overview': 'Elements',
        'board.record': 'Records',
        'board.clearCanvas': 'Clear canvas',
        'board.screenshot': 'Screenshot',
        'board.screenshotSaved': 'Board screenshot exported',
        'board.designMode': 'Design mode',
        'board.viewAnswer': 'View answer',
        'board.openSolver': 'Open solver',
        'board.closeMenu': 'Close menu',
        'board.darkMode': 'Dark mode',
        'board.lightMode': 'Light mode',
        'board.exportGmt': 'Export gmt',
        'board.importGmt': 'Import gmt',
        'board.menuExport': 'Export',
        'board.menuExportRecord': 'Export record',
        'board.menuImport': 'Import',
        'board.menuImportRecord': 'Import record',
        'board.overwriteAsk': 'The canvas already has content. Continuing will overwrite the current figures and unsaved work will be lost. Continue?',
        'board.overwriteTitle': 'Confirm overwrite',
        'board.testPlayImportNeedEmpty': 'Records can only be imported in test play entered from an empty maker',
        'board.testPlayImportNeedValid': 'The imported gmt must contain non-empty initial / named, result and explore lines',
        // Grid construction (mode 3): the generate button, its dialog and the on-canvas label
        'board.gridButton': 'Grid',
        'board.gridTitle': 'Generate grid',
        'board.gridCols': 'Columns',
        'board.gridRows': 'Rows',
        'board.gridUnit': 'Unit length',
        'board.gridRangeHint': 'Columns and rows take integers 2–20; unit length defaults to 50. Confirming again replaces the grid with the new size.',
        'board.gridFailed': 'Could not generate the grid; please check the size.',
        'board.gridLabel': 'grid',
        'board.gridSize': 'Grid ({m}×{n})',
        'board.gridNoMark': 'The grid is a single block and cannot be marked',
        'board.gridOutOfRange': 'Points can only be taken inside the grid',
        'board.testPlay': 'Test play',
        'board.testPlayFailed': 'Too many figures for the browser\'s temporary storage, so test play cannot open (try removing some figures)',
        'board.backHome': 'Back to home',
        'board.backPack': 'Back to pack',
        'board.backQuiz': 'Back to questions',
        'board.backMaker': 'Back to maker',
        'board.backPrevious': 'Back',
        'board.markInitial': 'Mark given',
        'board.markResult': 'Mark goal',
        'board.clearMarks': 'Clear marks',
        'board.markedTitle': 'Marked objects',
        'board.markGiven': 'Given',
        'board.markNamed': 'Labelled given',
        'board.markMovepoints': 'Movepoints',
        'board.markResultJudge': 'Goal (judged)',
        'board.markResultShown': 'Goal (shown)',
        'board.markExplore': 'Explore (shown)',
        'board.markLabelPrompt': 'Label for {id} (empty to use the object name; characters of any length; ^ / _ for superscript / subscript)',
        'board.markGoalGroup': 'Goals',
        'board.markGoalIndex': 'Goal {index}',
        'board.markJudged': 'judged',
        'board.markShownShort': 'shown',
        'board.markEmpty': 'Nothing marked yet',
        'board.markSolution': 'Solution {index}',
        'board.markSolutionAdd': 'Add a solution',
        'board.markSolutionRemove': 'Remove the last solution',
        'board.answerTitle': 'Answer',
        'board.answerAsk': 'Show the answer?',
        'board.answerWarn': 'It is less fun to see the answer first.',
        'board.answerEmpty': 'No answer image is archived for this level.',
        'board.answerHint': 'The file name is the star target; scroll or pinch to zoom after opening.',
        'board.zoomIn': 'Zoom in',
        'board.zoomOut': 'Zoom out',
        'board.zoomRotate': 'Rotate',
        'board.zoomHint': 'Scroll / pinch to zoom · double click to zoom or reset · drag to pan · click backdrop or × to close',
        'board.answerStepDraw': 'Draw step by step',
        'board.gmtImportFailed': 'Could not recognise the gmt content; please check the format.',
        'board.solverNeedSolution': 'Solve at least one goal before sending the figure to the solver.',
        'board.inputNumber': 'Please enter a number.',
        'board.inputString': 'Please enter text.',
        // Solver panel
        'board.solverParams': 'Search settings',
        'board.solverLimit': 'Max moves',
        'board.solverTool': 'Tools',
        'board.solverToolBoth': 'Compass + straightedge',
        'board.solverToolLine': 'Straightedge only',
        'board.solverToolCircle': 'Compass only',
        // Grid construction (mode 3): one more tool in the list, with its size written on the option
        'board.solverToolGrid': 'Grid',
        // Maker / solver: a figure lying entirely outside the grid cannot be marked
        'board.markOutsideGrid': 'This figure lies entirely outside the grid and cannot be marked',
        // Maker / solver: measurements are readouts only and cannot be marked
        'board.metricNoMark': 'Measurement objects cannot be marked',
        'board.styleRestoreDefault': 'Restore default',
        'board.styleRestored': 'Restored to default',
        'board.stylePresetModeTip': 'This preset only applies in free board mode; adjust it inside the board for maker/solver',
        'index.presetSettings': 'Preset settings',
        'index.presetHeading': 'Presets',
        'index.presetTypes': 'Object type',
        'index.presetInfo': 'Preset details',
        'index.presetPreview': 'Preview',
        'index.presetPoint': 'Point',
        'index.presetLine': 'Line',
        'index.presetCircle': 'Circle',
        'index.presetLength': 'Length',
        'index.presetAngle': 'Angle',
        'index.presetArea': 'Area',
        // Relation tool: pick two objects and show their relation
        'board.relationTitle': 'Relation',
        'board.relationTitleWithObjects': 'Relation · {a} and {b}',
        'board.relationFigure': 'Figures',
        'board.relationLength': 'Length',
        'board.relationAngle': 'Angle',
        'board.relationArea': 'Area',
        'board.relationCoincident': 'Coincident',
        'board.relationNotCoincident': 'Not coincident',
        'board.relationOnLine': 'Point lies on line',
        'board.relationNotOnLine': 'Point does not lie on line',
        'board.relationOnCircle': 'Point lies on circle',
        'board.relationInsideCircle': 'Point lies inside circle',
        'board.relationOutsideCircle': 'Point lies outside circle',
        'board.relationParallel': 'Parallel',
        'board.relationIntersect': 'Intersecting',
        'board.relationPerpendicular': 'Perpendicular',
        'board.relationTangent': 'Tangent',
        'board.relationDisjoint': 'Disjoint',
        'board.relationContain': 'Contained',
        'board.relationInternalTangent': 'Internally tangent',
        'board.relationExternalTangent': 'Externally tangent',
        'board.relationEqual': 'Equal',
        'board.relationProportional': 'Proportional (1:{ratio})',
        'board.relationNotEqual': 'Not equal',
        'board.relationRatio': 'Ratio',
        'board.relationRatioValue': '1:{numeric}{exactNote}',
        'board.relationRatioExact': ' (possibly 1:{exact})',
        'board.relationLineNote': 'Segments / rays are judged by their supporting lines',
        'board.relationCircleNote': 'Semicircles / arcs are judged by their full circles',
        'board.relationMixedError': 'A figure and a measurement cannot be compared',
        'board.relationMetricTypeError': 'Length, angle and area cannot be compared with each other',
        'board.relationNoValue': 'The selected objects cannot be compared',
        // Streaming: the core reports every solution the moment it is found, so rows appear while searching
        'board.solverSearchingFound': 'Found {count} solution(s) (searching, {seconds}s)',
        // Solution self-check (advanced option, off by default): drops solutions that only hold for the current numbers
        'board.solverSelfCheck': 'Solution self-check',
        'board.solverSelfCheckHint': 'Nudge the movable points by 0.1% of the figure for every solution and re-evaluate: ones that only hold at the current position are dropped (slower, may leave none)',
        'board.solverSelfCheckNote': '; {count} solution(s) only hold at the current position and were dropped',
        'board.solverSelfCheckAllRejected': 'All {count} solution(s) only hold at the current position (failed the self-check)',
        // Recommended parallel thread count, shown after the label (see solverPanel)
        'board.solverThreadsRecommended': ' (recommended: {count})',
        // Stepwise search (advanced option, off by default): search for 1 step, then 2 steps, ... up to the limit
        'board.solverStepwise': 'Stepwise search',
        'board.solverStepwiseHint': 'Search for 1 step, then 2 steps, ... up to the limit (each round is a full search with its own time limit): short solutions show up first and you can stop at any time, but the total run is longer',
        // Progress bar tooltip: the bar is situations searched / estimated total situations
        // (a "situation" is one node of the search tree, dead ends included), plus a few figures.
        // The percentage on the right is simply the bar's fill ratio
        'board.solverProgressNote': 'bar = situations searched / estimated total',
        'board.solverProgressHeuristic': 'heuristic search: progress estimated by elapsed time',
        'board.solverProgressHeuristicNodes': '{nodes} nodes searched',
        'board.solverProgressNodes': '{nodes} situations searched (about {total} expected)',
        'board.solverProgressFound': '{found}/{target} solution(s) found',
        'board.solverProgressTime': '{elapsed}/{limit}s elapsed',
        'board.solverProgressDone': 'search finished',
        'board.solverTime': 'Time limit (s)',
        'board.solverCount': 'Solutions',
        'board.solverAdvanced': 'Advanced',
        'board.solverSymmetry': 'Symmetry pruning',
        'board.solverSymmetryHint': 'Adjacent moves count as unordered (faster); the transposition table only kicks in once this is off',
        'board.solverGoalFirst': 'Goal first',
        'board.solverGoalFirstHint': 'Try goal-related constructions first (usually finds solutions sooner)',
        'board.solverLowMemory': 'Low memory',
        'board.solverLowMemoryHint': 'Streaming dedup to save memory; turning it off keeps every candidate in memory',
        'board.solverHeuristic': 'Heuristic search (testing)',
        'board.solverHeuristicHint': 'First beam-search heuristically for one solution (fast, but no claim of exhaustion); if it finds nothing the ordinary exhaustive search takes over with the remaining time',
        'board.solverHeuristicNote': ' (found by the heuristic: a fast path, no exhaustion proof)',
        'board.solverHeuristicNoSolution': 'Heuristic search stopped without a solution ({seconds}s) — this does not prove unsolvability; try the ordinary search',
        // Relation radar (the "Relation radar" tab of the solver panel; a second round button under the
        // solver icon on mobile): scans the board for hidden relations — collinear / concyclic points,
        // parallel & perpendicular lines, fixed angles, ratios on a line, equidistant centers, angle
        // bisectors and compass radius copies — and paints a picked one in purple (see solver/bs-relations.js)
        'board.radarTitle': 'Relation radar',
        'board.radarTolerance': 'Tolerance',
        'board.radarToleranceStrict': 'Strict (1e-9 × span)',
        'board.radarToleranceNormal': 'Normal (1e-7 × span)',
        'board.radarToleranceLoose': 'Loose (1e-5 × span)',
        'board.radarCollinear': 'Collinear points',
        'board.radarCollinearHint': 'Find every set of points lying on one line (≥ min points). Carriers are the existing lines / rays / segments plus the line through any two points',
        'board.radarConcyclic': 'Concyclic points',
        'board.radarConcyclicHint': 'Find every set of points on one circle (≥ min points). Existing circles are counted directly; the rest are found by three-point circumcircles plus clustering',
        'board.radarParallel': 'Parallel / perpendicular',
        'board.radarParallelHint': 'Find pairs of parallel and perpendicular lines (rays / segments are compared by their supporting line)',
        'board.radarParallelGroup': 'Parallel',
        'board.radarPerpendicularGroup': 'Perpendicular',
        'board.radarAngle': 'Fixed angles',
        'board.radarAngleHint': 'Find pairs of lines through the same point whose angle matches one of the given angles',
        'board.radarAngleSpec': 'Angles',
        'board.radarAngleSpecHint': 'Comma separated; ranges allowed: 15,30,45,60,75 or 15..75:15 (from..to:step)',
        'board.radarRatio': 'Ratios on a line',
        'board.radarRatioHint': 'Among collinear triples, find distances in a simple integer ratio: |AB| : |AC| (A is the point furthest back along the line)',
        'board.radarRatioSpec': 'Ratio ranges',
        'board.radarRatioSpecHint': 'One chunk per side, comma separated; a single side means both sides are the same. Syntax: 10 (= 1..10), √10 (= √1..√10), 1..5:2..6 (different sides), 2..2 (a single value)',
        'board.radarEquidistant': 'Equidistant centers',
        'board.radarEquidistantHint': 'Find points that are equally far from several other points. Sets already lying on one circle are skipped: with ruler and compass a circle *is* "center + a point on it", so that carries no new information',
        'board.radarBisector': 'Angle bisectors',
        'board.radarBisectorHint': 'Find three lines through one point where the middle one halves the angle of the other two',
        'board.radarRadius': 'Compass radius copy',
        'board.radarRadiusHint': 'Find point pairs whose distance equals the radius of some circle — the compass can copy that radius there (circle centred on the first point through the second). The circle\'s own "center + point on it" pair does not count',
        'board.radarRadiusNoCompass': 'No circles can be drawn in straightedge mode, so this item is meaningless',
        'board.radarMore': 'More',
        'board.radarMinPoints': 'Min points',
        'board.radarRun': 'Detect',
        'board.radarStop': 'Stop detecting',
        'board.radarClear': 'Clear results',
        'board.radarIdle': 'Not scanned',
        'board.radarScanning': 'Scanning…',
        'board.radarLive': 'Live: results update as you add / remove / drag shapes',
        'board.radarConfigChanged': 'Settings changed — scan again',
        'board.radarEmptyBoard': 'The board has no shapes yet',
        'board.radarFailed': 'Scan failed',
        'board.radarFound': '{count} relation(s) found — click one to mark it on the canvas',
        'board.radarNone': 'No matching hidden relation found',
        'board.radarTruncated': '(too many shapes — throttled, results may be incomplete)',
        'board.radarNothingChecked': 'Check at least one item',
        'board.radarGroupEmpty': 'Nothing in this category',
        'board.radarCountSuffix': '',
        'board.radarMoreRows': '{count} more not listed',
        'board.radarChunk': 'Rows {from}–{to} (tap to open)',
        'board.radarDeviation': 'offset {value}',
        'board.radarStale': 'no longer holds',
        'board.radarSeparator': ', ',
        'board.radarRowCollinear': '{count} collinear points: {list}',
        'board.radarRowConcyclic': '{count} concyclic points: {list}',
        'board.radarRowParallel': '{first} ∥ {second}',
        'board.radarRowPerpendicular': '{first} ⊥ {second}',
        'board.radarRowAngle': '{first} and {second} make {degrees}°',
        'board.radarRowRatio': '{first}, {second}, {third}: ratio {label}',
        'board.radarRowEquidistant': 'centred on {center}: {list} equidistant',
        'board.radarRowBisector': '{bisector} bisects {first} and {second} ({degrees}°)',
        'board.radarRowRadius': 'circle {center}{through}, radius {source}',
        'board.solverTtMb': 'Transposition (MB)',
        'board.solverTtMbHint': '0 = no transposition table; only used when symmetry pruning is off',
        'board.solverDedup': 'Dedup capacity',
        'board.solverDedupHint': 'States remembered per step in low-memory mode (0 = unlimited)',
        'board.solverThreads': 'Parallel threads',
        'board.solverThreadsHint': '1 = single thread; above that uses several Workers, split by search-tree prefixes',
        'board.solverEps': 'Tolerance',
        'board.solverEpsHint': 'Tolerance for numeric comparison; empty = automatic (1e-11 × figure size)',
        'board.solverEpsAuto': 'auto',
        'board.solverRun': 'Start search',
        'board.solverStop': 'Pause search',
        'board.solverResume': 'Resume search',
        'board.solverEnd': 'End search',
        'board.solverResumed': 'Resuming search…',
        'board.solverStopped': 'Search paused',
        'board.solverPrevStep': 'Prev step',
        'board.solverNextStep': 'Next step',
        'board.solverClear': 'Clear solution',
        'board.solverIdle': 'Waiting',
        'board.solverSearching': 'Searching…',
        'board.solverNeedGoal': 'Mark the objects to construct as “goal” first.',
        'board.solverFailed': 'Search failed: {error}',
        'board.solverUnknownError': 'unknown error',
        'board.solverLoadFailed': 'Failed to load the solver',
        'board.solverFound': 'Found {count} solution(s) in {seconds}s',
        'board.solverNoSolution': 'No solution within {limit} move(s) (exhausted in {seconds}s)',
        'board.solverTimeoutNoSolution': 'Timed out after {seconds}s without a solution',
        'board.solverTimeoutPartial': 'Timed out after {seconds}s: found {found}/{requested} solution(s)',
        'board.solverTimeLimitPaused': 'Time limit reached ({seconds}s) — you can continue the search',
        'board.solverSolutionIndex': 'Solution {index} ({steps} moves)',
        'board.solverReportButton': 'Steps text',
        'board.solverReportTitle': 'Solution {index} ({steps} moves) — step text',
        'board.solverReportChineseOnly': 'The step text is currently Chinese only.',
        'board.solverNoReport': '(no step text)',
        'board.solverStepInfo': 'Step {step}/{total}',
        'board.solverNoSteps': 'Nothing to construct',
        'board.solverCleared': 'Cleared the solution list',
        'board.unavailable': 'Not available now',
        'board.clearCanvasAsk': 'Clear the canvas?',
        'board.backConfirm': 'Leave this board?',
        'board.movepointOnlyFree': 'Only figures draggable with the move tool can be marked as movepoints',
        'board.objectPoint': 'point',
        'board.objectLine': 'line',
        'board.objectSegment': 'segment',
        'board.objectRay': 'ray',
        'board.objectCircle': 'circle',
        'board.objectSemicircle': 'semicircle',
        'board.objectArc': 'arc',
        'board.recordRename': 'Rename',
        'board.recordDeleteAsk': 'Delete this record?',
        'board.recordDeleteSelectedAsk': 'Delete the selected records?',
        'board.recordSave': 'Save construction',
        'board.recordSelectAll': 'Select all',
        'board.recordMultiSelect': 'Select',
        'board.recordExitMultiSelect': 'Exit select',
        'board.recordClosePanel': 'Close records',
        'board.recordImport': 'Import record',
        'board.recordImportCode': 'Import gmt code',
        'board.recordImportFile': 'Import a gmt file',
        'board.recordExport': 'Export',
        'board.recordExportSelected': 'Export selected records',
        'board.recordDelete': 'Delete',
        'board.recordDeleteSelected': 'Delete selected records',
        'board.recordViewCode': 'View gmt code',
        'board.recordSaveFile': 'Save as a gmt file',
        'board.recordCopy': 'Copy',
        'board.recordGmtCode': 'Record (gmt code)',
        'board.recordSaved': 'Construction saved',
        'board.recordExists': 'An identical construction is already recorded',
        'board.recordNothing': 'Nothing to save yet',
        'board.recordFailed': 'Save failed: local storage is full',
        'board.recordImported': 'Record imported',
        'board.recordImportFailed': 'This gmt could not be parsed',
        'board.recordEmpty': 'No records yet — save your construction with the plus button',
        'level.restartAsk': 'Restart the level?',
        'level.pageTitle': 'Play level',
        'level.testPlayTitle': 'Test play',
        'level.goal': 'Goal: ',
        'level.noTarget': 'No target',
        'level.tickDone': 'Done',
        'level.reachedBefore': 'met earlier',
        'level.complete': 'Construct Completed',
        'level.done': 'Done',
        'level.all': 'All',
        'level.hidden': 'Hidden',
        'level.initial': 'Initial',
        'level.movepoints': 'Movepoints',
        'level.result': 'Result',
        'level.explore': 'Explore',
        'help.title': 'Help',

        // Help text
        'help.board': 'Board: pick a tool on the left toolbar and click on the canvas (some tools need several clicks). Drag to pan the view, scroll to zoom.\nThe right side of the top bar holds the menu (tools / elements / records / clear canvas / open solver), undo, redo and back.\n"Menu → Open solver" sends the current figure to the solver.\nHover a button to read its description above the toolbar.',
        'help.level': 'Level: build the construction described by the title. Black objects are given, golden objects are what you have constructed.\nEvery time you solve a goal, the completion panel slides in: the done tick means a goal is solved, L / E mean you stayed within the target moves, V means every variant is solved.\nThe top right shows the L/E counter and the back button; "Explore" highlights the related objects in gold.\n"Menu → View answer" shows the archived solution images (after a confirmation).',
        'help.maker': 'Maker: draw the givens and the solution with the tools, then use the marking buttons on the toolbar to mark objects as "given" or "goal".\nGiven objects are shown in the level (black), goal objects are used to check the player.\n"Export gmt" shows the code, downloads a file or opens an issue; "Test play" previews the level in play mode.',
        'help.solver': 'Solver: set the move limit and the allowed tools in the solver panel, then press "Start" to search with a Web Worker.\nThe figure on the canvas is the known configuration; the search result appears in the status line below.\n**The solutions found are not guaranteed to be correct**: they only hit the goal for the numbers you gave, so check every one yourself (drag the figure around and see whether the construction still holds), or turn on "Solution self-check" in the advanced options — it drops the special-case solutions that only hold at the current position.\nNote: This solver doesn\'t support automatically marking movepoints yet. If the given points in a figure are too few and the search comes up empty (like in some straightedge-only levels), try adding 1 or 2 more free points and include them in the given points.\nThe search engine was developed by [Ander](https://github.com/Aricler-Ander) and [zzzzzz](https://github.com/qssac2). The heuristic search is ported from bs v12 by [墨染荷韵](https://github.com/CarefreeSongs712), and the relation radar from Geosolver by [YX-hueimie](https://github.com/YX-hueimie).',
        'help.makerPlay': 'Playtest: check the level you just built the way a player would see it, to verify your marks and solution.\nBlack objects are the givens you marked (labelled givens show their label); solve the goal and the completion panel appears at the top right, together with the move counter and "Back".\n"Explore" switches to explore mode to look at what you marked as explore; anything you draw on the explore canvas stays there.\nPress "Back" when you are done to return to the maker with your figure and marks kept.',

        "exception.pointBaseDialogToolTemplateTypeException": "PointBaseDialogToolTemplate input type mismatched exception",

        // Style panel / element list details
        'board.styleColor': 'Colour',
        'board.styleColorMode': 'Colour mode',
        'board.colorAuto': 'Automatic',
        'board.colorAutoPlay': 'Level colours',
        'board.styleWidth': 'Width',
        'board.styleMetricFontSize': 'Font size',
        'board.styleMetricDecimals': 'Decimals',
        'board.styleMetricOpacity': 'Opacity',
        'board.styleMetricRadius': 'Arc radius',
        'board.styleSize': 'Size',
        'board.styleLabel': 'Label',
        'board.styleLabelAngle': 'Label angle',
        'board.styleDashed': 'Dashed',
        'board.styleHide': 'Hide',
        'board.styleMark': 'Mark',
        'board.styleShowLabel': 'Show label',
        'board.styleHideLabel': 'Hide label',
        'board.styleHideObject': 'Hide object',
        'board.stylePickColor': 'Pick a colour',
        'board.contextSwitches': 'Toggles',
        'board.contextStyle': 'Style',
        'board.contextDelete': 'Delete',
        'board.contextProperties': 'Properties',
        'board.contextBack': 'Back',
        'board.contextCustomColor': 'Custom…',
        'board.contextCurrentColor': 'Current style colour',
        'board.styleShown': 'Shown',
        'board.styleNotShown': 'Hidden',
        'board.styleYes': 'Yes',
        'board.styleNo': 'No',
        'board.styleHideThisTip': 'Click to hide this figure',
        'board.styleShowThisTip': 'Hidden — click to show',
        'board.styleDashedOnTip': 'Dashed — click to make solid',
        'board.styleDashedOffTip': 'Solid — click to make dashed',
        'board.styleHideThisObjectTip': 'Click to hide this object',
        'board.styleRestoreObjectTip': 'Hidden — click to show again',
        'board.widthThin': 'Thin',
        'board.widthSlim': 'Slim',
        'board.widthMedium': 'Medium',
        'board.widthBold': 'Bold',
        'board.widthThick': 'Thick',
        'board.pointSizeSmall': 'Small',
        'board.pointSizeSmaller': 'Smaller',
        'board.pointSizeMedium': 'Medium',
        'board.pointSizeLarger': 'Larger',
        'board.pointSizeLarge': 'Large',

        // Element list details
        'board.itemPoint': 'Point',
        'board.itemLine': 'Line',
        'board.itemCircle': 'Circle',
        'board.itemMetricValue': 'Value',
        'board.itemMetricLength': 'Length',
        'board.itemMetricAngle': 'Degree',
        'board.itemMetricArea': 'Area',
        'board.itemMeasurement': 'Measurement',
        'board.itemSlope': 'Slope',
        'board.itemCenter': 'Centre',
        'board.itemIntercept': 'Intercept',
        'board.itemRadius': 'Radius',
        'board.itemBase': 'Base',
        'board.itemValue': 'Value',
        'board.itemShow': 'Shown',
        'board.itemShowName': 'Name',
        'board.itemColor': 'Colour',
        'board.itemValid': 'Validity',
        'board.itemValidYes': 'Valid',
        'board.itemInvalid': 'Invalid',
        'board.itemSuper': 'Superstructure',
        'board.itemNone': 'None',

        // Toasts and menus
        'board.toastGivenNoDelete': 'This figure is given by the level and cannot be deleted',
        'board.toastGivenNoHide': 'This figure is given by the level and cannot be hidden',
        'board.toastHideBrushOn': 'Hide-brush mode',
        'board.toastHideBrushOff': 'Hide brush off',
        'board.gmtAuto': 'Auto',
        'board.gmtIssueBody': 'Save the GMT below to data/levels/custom:',
        'board.menuImportGmtCode': 'Import gmt code',
        'board.menuImportGmtFile': 'Import gmt file',
        'board.menuImportGgbFile': 'Import ggb file',
        'board.ggbImportFailed': 'ggb import failed',
        'board.ggbImportSkipped': 'Imported, but {n} object(s) could not be converted: {list}',
        'board.ggbExportSkipped': 'Exported, but {n} object(s) could not be converted: {list}',
        'board.ggbExportFailed': 'ggb export failed',
        'board.menuViewGmt': 'View gmt code',
        'board.menuSaveGmt': 'Export as gmt file',
        'board.menuSaveGgb': 'Export as ggb file',
        'board.menuIssueGmt': 'Export to issue',
        'board.gmtCodeTitle': 'gmt code',
        'board.zoomImageAlt': 'Diagram',
        'board.thumbnailAlt': 'Thumbnail goes here',
        'level.gmtLoaded': 'GMT loaded',

        // Elements panel title
        'board.elementsTitle': 'Geometry elements',

        // Quiz page
        'quiz.title': 'Join-in problems',
        'quiz.sub': 'Pick any one of the 6 construction problems below (Q1, Q5 grid; Q4 straightedge; Q6 compass; Q2, Q3 straightedge and compass).',
        'quiz.tagGrid': 'Grid',
        'quiz.tagStraightedge': 'Straightedge',
        'quiz.tagCompass': 'Compass',
        'quiz.tagStandard': 'Normal',
        'quiz.tagSpecial': 'Special',

        // Search page chips (display names; the query itself stays Chinese)
        'search.chipMidpoint': 'Midpoint',
        'search.chipPerpendicularBisector': 'Perpendicular bisector',
        'search.chipAngleBisector': 'Angle bisector',
        'search.chipPerpendicular': 'Perpendicular',
        'search.chipParallel': 'Parallel',
        'search.chipTangent': 'Tangent',
        'search.chipIncircle': 'Incircle',
        'search.chipCircumcircle': 'Circumcircle',
        'search.chipEquilateral': 'Equilateral triangle',
        'search.chipSquare': 'Square',
        'search.chipRegularPolygon': 'Regular polygon',
        'search.chipGoldenRatio': 'Golden ratio',
        'search.chipChord': 'Chord',
        'search.chipExtremum': 'Extremum',
        'search.chipMultiSolution': 'Multiple solutions',
        'search.chip5L': '5L',
        'search.chip6E': '6E',
        'search.chipStraightedge': 'Straightedge',
        'search.chipTriangle': 'Triangle',
        'search.chipSegment': 'Segment',
        'search.chipCenter': 'Centre',
        'search.chipDiameter': 'Diameter',
        'search.chipInscribed': 'Inscribed',
        'search.chipBisect': 'Bisect',
        'search.chipRightTriangle': 'Right triangle',
        'search.chipArea': 'Area',
        'search.chipEqualLength': 'Equal length',
        'search.chipGrid': 'Grid',
        'search.chipLine': 'Line',
        'search.chipIncenter': 'Incentre',
        'search.chipRadius': 'Radius',
        'search.chipRhombus': 'Rhombus',
        'search.chipIsosceles': 'Isosceles triangle',
        'search.chipSemicircle': 'Semicircle',
        'search.chipConcyclic': 'Concyclic',
        'search.chipClipt': 'clipt'
    },
};

/**
 * 信息栏（#mobile-information）里按钮说明的英文版
 * 中文写在 index.js / playPage.js 各自的 infDict 里，这里按 data-action 对应翻译；
 * 没有翻译的条目会回落到中文
 */
const TIP_EN = {
    'restore': ['Undo', 'Revert the last step'],
    'screenshot': ['Screenshot', 'Export the board area as a PNG (without the interface)'],
    'hideToggle': ['Hide / hide brush', 'No selection: hide-brush mode; with a selection: hide that figure'],
    'redo': ['Redo', 'Restore the next step'],
    'open-menu': ['Menu', 'Global functions'],
    'switch-construct': ['Tools', ''],
    'switch-overview': ['Elements panel', 'Inspect every element and edit it quickly'],
    'switch-record': ['Records', 'View and load construction records'],
    'clear-canvas': ['Clear canvas', ''],
    'help': ['Help', 'How to use this workspace'],
    'view-answer': ['View answer', 'Show the archived solutions of this level'],
    'close-menu': ['Close menu', 'Collapse this menu'],
    'toggle-theme': ['Dark mode', 'Switch between dark and light mode'],
    'ggb-save': ['Export as ggb', 'Export the current construction as a GeoGebra file (experimental)'],
    'explore-mode': ['Explore mode', 'Show the goal objects for study'],
    'design-mode': ['Design mode', 'Switch to level design mode'],
    'explore': ['Explore', 'Toggle the explore view of the goal objects'],
    'metric': ['Measure', 'Length / degree / area / relation'],
    'metricLength': ['Length', 'Pick two points or a segment to measure its length'],
    'metricAngle': ['Degree', 'Pick three points or two lines to measure the angle'],
    'metricArea': ['Area', 'Pick points in order, then click the first one again to close the polygon'],
    'metricRelation': ['Relation', 'Pick two objects to inspect their relation'],
    'metricStyle': ['Measure style', 'Set color / width / label for new measurements'],
    'mark-initial': ['Mark given', 'Click objects on the canvas to mark them as given (black)'],
    'mark-given': ['Given', 'Mark objects as given conditions (black)'],
    'mark-named': ['Labelled given', 'Mark objects as labelled given (black with a label); a label prompt appears'],
    'mark-movepoints': ['Movepoints', 'Mark objects as movepoints (blue); dragging them changes the figure'],
    'mark-result': ['Mark goal', 'Mark objects as the goal (gold)'],
    'mark-result-judge': ['Goal (judged)', 'Mark objects as the judged goal (gold)'],
    'mark-result-shown': ['Goal (shown)', 'Mark objects to show after a goal is solved (gold)'],
    'mark-explore': ['Explore (shown)', 'Mark the objects listed in explore mode (shown in the explore view)'],
    'clear-marks': ['Clear marks', 'Clear the given, labelled, movepoint and goal marks'],
    'return-to-pack': ['Back to pack', 'Return to the level list of this pack'],
    'return-to-maker': ['Back to maker', 'Return to the level editor'],
    'return-to-home': ['Back to home', 'Return to the site home page'],
    'return-to-previous': ['Back', 'Return to the previous screen, keeping the figure you drew'],
    'goal-select': ['Solution', 'Switch the solution you are marking; only the selected one is highlighted in gold'],
    'goal-add': ['Add a solution', 'Add another goal group, for levels with several solutions'],
    'goal-remove': ['Remove the last solution', 'Delete the last goal group together with its marks'],
    'switch-to-play': ['Test play', 'Enter play and explore mode'],
    'solver-run': ['Start search', 'Run a search with the current figure'],
    'open-solver': ['Open solver', 'Open the solver panel and start searching'],
    'export-gmt': ['Export gmt', 'View the code, save a file or open an issue'],
    'export-record': ['Export record', 'Export the current construction in record format, with steps and undo list'],
    'export-issue': ['Export to issue', 'Build a template link for an issue'],
    'import-gmt': ['Import gmt', 'Load a figure from code or a file'],
    'gmt-view': ['View gmt code', 'Show the gmt text of the current figure'],
    'gmt-save': ['Save as gmt file', 'Download custom-level.gmt'],
    'gmt-issue': ['Open an issue', 'Pre-filled gmt issue on GitHub'],
    'gmt-paste': ['Paste gmt code', 'Paste gmt text and load the figure'],
    'gmt-read': ['Open gmt file', 'Pick a local gmt file and load it'],
    'ggb-read': ['Open ggb file', 'Pick a local GeoGebra file and convert it to gmt'],
    'general-bar': ['General tools', ''],
    'point-bar': ['Point tools', ''],
    'line-bar': ['Line tools', ''],
    'circle-bar': ['Circle tools', ''],
    'construct-bar': ['Construction tools', ''],
    'move': ['Move tool', 'Drag points, or pan the canvas'],
    'point': ['Point tool', 'Click to create a point; drag it onto an object to place it there'],
    'eraser': ['Eraser', 'Click or drag to delete any figure'],
    'pointEraser': ['Point eraser', 'Delete only points, leaving lines and circles alone'],
    'styleBrush': ['Brush / eraser', 'The floating bar offers four modes: hide brush / style brush / eraser / point eraser'],
    'brushStyle': ['Style brush mode', 'Pick a figure as the style source, then pick figures to copy its style onto'],
    'brushHidden': ['Hide brush mode', 'Click a figure to hide it (undo, or the Hidden tab of the element list, brings it back)'],
    'line': ['Line tool', ''],
    'circle': ['Circle tool', ''],
    'semicircle': ['Semicircle tool', 'Choose two endpoints to draw the semicircle on the left side of the directed segment'],
    'arc': ['Arc tool', 'Choose the centre, start point and endpoint; the arc runs clockwise from the start to the endpoint'],
    'arc3': ['Three-point arc tool', 'Choose the start, through and end points; the arc passes through the middle point'],
    'intersection': ['Intersection tool', ''],
    'ray': ['Ray tool', ''],
    'lineSegment': ['Segment tool', ''],
    'parallelLine': ['Parallel line tool', ''],
    'perpendicularLine': ['Perpendicular tool', ''],
    'perpendicularBisector': ['Perpendicular bisector tool', ''],
    'tangent': ['Tangent tool', 'Draw the tangents to a circle through a point'],
    'tangentParallel': ['Parallel tangents', 'Draw the two tangents parallel to a line. ⚠ Avoid in the maker: gmt cannot express this construction'],
    'twoCircleTangent': ['Two-circle tangents', 'Pick two circles to draw all their common tangents. ⚠ Avoid in the maker: gmt cannot express this construction'],
    'polePolar': ['Pole / polar tool', 'Choose pole or polar in the floating bar'],
    'polarPoint': ['Pole', 'Pick a line and a circle to draw the pole of the line with respect to the circle'],
    'polarLine': ['Polar line', 'Pick a point and a circle to draw the polar line of the point'],
    'angleBisector': ['Angle bisector tool', ''],
    'compass': ['Compass tool', ''],
    'middlePoint': ['Midpoint tool', 'Midpoint of two points, or the center of a circle'],
    'threePointCircle': ['Three-point circle tool', 'Circle through three points'],
    'fixedAngle': ['Fixed angle tool', 'Pick a point on one side of the angle, then the vertex; a ray turning the given angle from that side is drawn'],
    'copyAngle': ['Copy angle tool', 'Pick three points of the source angle, then a point on one of its sides and the target vertex; a ray copies that angle'],
    'choiceDraw': ['Select & drag', 'Select objects; only points can be dragged'],
    'moveView': ['Pan view', 'Avoid touching objects by accident'],
    'restoreTransform': ['Reset view', 'Restore the canvas transform to its initial value'],
    'clear': ['Clear selection', 'Clear the selection bar of this tool'],
    'pointStyle': ['Point style', 'Colour, size and label of the points you draw next'],
    'objectStyle': ['Object style', 'Select an object with the move tool, then change its colour, width and label; lines and circles can be dashed'],
    'deleteObject': ['Delete object', 'Delete the object selected with the move tool, together with everything built from it'],
    'any': ['Any object', 'Any geometry object can be selected'],
    'choicePoint': ['Point objects', 'Only point objects are selected'],
    'style': ['Style brush', 'Drag to apply the current line style'],
    'lineType': ['Switch line type', 'Click a line, ray or segment to switch it to the next type'],
    'make-grid': ['Generate grid', 'Draw an m×n grid and specify the unit length'],
    'lineStyle': ['Line style', 'Colour, width, label and dash of the lines you draw next'],
    'circleStyle': ['Circle style', 'Colour, width, label and dash of the circles you draw next'],
    'threePointAngleBisector': ['Angle bisector (3 points)', 'The second point is the vertex'],
    'twoLineAngleBisector': ['Angle bisector', 'Both bisectors of two lines. ⚠ Avoid in the maker: gmt cannot express this construction'],
    'threePointCompass': ['Compass (3 points)', 'Radius from two points, center at the third'],
    'compassCopy': ['Copy compass', 'Copy a circle. ⚠ Avoid in the maker: gmt cannot express this construction'],
    'twoPointsMiddlePoint': ['Midpoint', 'Construct the midpoint of two points'],
    'circleCenter': ['Circle center', 'Construct the center of a circle'],
};

/**
 * 取按钮说明 过程函数
 * @param {string} action data-action
 * @param {{title: string, context: string}} zhEntry 中文条目（各页 infDict 里的那份）
 * @param {Object<string, string[]>} [overrideEn] 本页专属的英文条目（同一个工具在不同画板用法不同时用）
 * @returns {{title: string, context: string}|null}
 */
function tipOf(action, zhEntry, overrideEn) {
    if (!zhEntry) return null;
    if (currentLang() !== 'en') return zhEntry;
    const entry = (overrideEn && overrideEn[action]) || TIP_EN[action];
    return entry ? {title: entry[0], context: entry[1]} : zhEntry;
}

/** 当前语言 */
function currentLang() {
    const saved = localStorage.getItem('geombp-lang');
    if (saved === 'zh' || saved === 'en') return saved;
    return /^zh/i.test(navigator.language || '') ? 'zh' : 'en';
}

/**
 * 非中文界面在文案换完之前先把页面藏起来，避免先闪一下中文
 * i18n.js 在 <head> 里同步执行，挂 class 的时机早于 body 渲染；
 * 各页脚本调用 applyI18n() 时摘掉，万一某页没调用，DOMContentLoaded 兜底
 */
const I18N_PENDING_CLASS = 'i18n-pending';

/**
 * 取文案 过程函数
 * @param {string} key 文案键
 * @param {Object} [params] 需要替换的占位符，如 {count: 3} → {count}
 * @returns {string}
 */
function t(key, params) {
    const dict = I18N_DICT[currentLang()] || I18N_DICT.zh;
    // 注意用 undefined / null 判缺失，不能用 `||`：有些英文条目**故意**是空串
    // （例如雷达的计数后缀 ` 条` 在英文里就是空），用 `||` 会回落到中文
    let text = dict[key];
    if (text === undefined || text === null) text = I18N_DICT.zh[key];
    if (text === undefined || text === null) text = key;
    if (params) {
        Object.entries(params).forEach(([name, value]) => {
            text = text.split(`{${name}}`).join(String(value));
        });
    }
    return text;
}

/**
 * 刷新页面上的静态文案 过程函数
 * 元素上写 data-i18n="键"；带 data-i18n-placeholder 的用于 placeholder；
 * 带 data-i18n-title 的用于 title
 * @param {Element|Document} [root]
 */
function applyI18n(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-i18n]').forEach(element => { element.textContent = t(element.dataset.i18n); });
    scope.querySelectorAll('[data-i18n-placeholder]').forEach(element => { element.placeholder = t(element.dataset.i18nPlaceholder); });
    scope.querySelectorAll('[data-i18n-title]').forEach(element => { element.title = t(element.dataset.i18nTitle); });
    document.documentElement.lang = currentLang() === 'zh' ? 'zh-CN' : 'en';
    document.documentElement.classList.remove(I18N_PENDING_CLASS);
    window.dispatchEvent(new CustomEvent('i18nchange'));
}

/**
 * 切换语言 过程函数
 * @param {string} lang 'zh' | 'en'
 */
function setLang(lang) {
    localStorage.setItem('geombp-lang', lang);
    // 首页文案都在 data-i18n 上：原地刷新即可；整页重载会先闪一下再显示。
    // 其它页面动态内容多，仍走重载（那里没有语言切换入口）
    if (typeof window.applyLanguageInPlace === 'function' && window.applyLanguageInPlace(lang)) return;
    location.reload();
}

// 载入即埋点（脚本在 <head> 里，早于 body 渲染）：英文界面先把页面藏起来
if (currentLang() !== 'zh') document.documentElement.classList.add(I18N_PENDING_CLASS);
document.addEventListener('DOMContentLoaded', () => applyI18n());

/**
 * 无 View Transition 时的手机横向兜底方向 过程函数
 *
 * 只在「从本站别的页面导航进来」时给 <html> 加 nav-forward / nav-back：
 * 首次打开、刷新、首页点自己 logo 都不加，避免又误播一次横向切入。
 * 页面内的返回链接 / 按钮会先写 vt-direction-locked（见下面的 click 监听），
 * 浏览器后退由 navigation type 判断。
 */
(() => {
    const navEntry = performance.getEntriesByType?.('navigation')?.[0];
    let navType = navEntry?.type || 'navigate';
    // 旧接口兜底：1 = reload、2 = back_forward（有些浏览器 navigation entry 在 head 里还没就绪）
    if (navType === 'navigate' && performance.navigation?.type === 1) navType = 'reload';
    if (navType === 'navigate' && performance.navigation?.type === 2) navType = 'back_forward';
    let referrer = null;
    try {
        referrer = document.referrer ? new URL(document.referrer) : null;
    } catch (error) { /* 忽略非法 referrer */ }
    // / 与 /index.html 视为同一页：从根路径进入首页时不算「从别的页面导航进来」
    const normalizePath = path => path.replace(/\/index\.html$/, '/');
    const samePage = !!referrer
        && referrer.origin === location.origin
        && normalizePath(referrer.pathname) === normalizePath(location.pathname)
        && referrer.search === location.search;
    const fromOtherPage = !!referrer
        && referrer.origin === location.origin
        && !samePage;
    // 同一页面只改了查询串（翻页 / 改筛选条件）：不算进到新的一层，
    // 手机端不播「从右往左切入」，改成交叉淡化（见 CSS 的 nav-no-slide / vt-no-slide）
    const samePath = !!referrer
        && referrer.origin === location.origin
        && normalizePath(referrer.pathname) === normalizePath(location.pathname);
    // 本次会话的第一个页面不播横滑：首次打开 / PWA 恢复 / WebView 启动都算，
    // 即使浏览器把 navigation type 记成 back_forward 也不会误播
    let firstPageInSession = false;
    try {
        firstPageInSession = sessionStorage.getItem('vt-page-visited') !== '1';
        sessionStorage.setItem('vt-page-visited', '1');
    } catch (error) { /* 隐私模式 */ }
    // 本次会话第一次看到首页：无论从哪个页面进来（包括从关卡页回首页），都不播横滑。
    // 之后再回到首页才按正常的前进 / 后退方向处理。
    const isHomePage = /(^|\/)index\.html$/.test(location.pathname) || location.pathname.endsWith('/');
    let firstHomeEntry = false;
    try {
        firstHomeEntry = isHomePage && sessionStorage.getItem('vt-home-visited') !== '1';
        if (isHomePage) sessionStorage.setItem('vt-home-visited', '1');
    } catch (error) { /* 隐私模式 */ }
    let direction = '';
    if (navType === 'reload') {
        // 刷新时 document.referrer 还是上一次导航的来源，不能据此当成「从别的页面进来」
        direction = '';
    } else if (navType === 'back_forward') {
        // 前进 / 后退恢复但来源不明（例如直接打开的首页被浏览器恢复）不播横滑；
        // 语义上的返回按钮仍由 vt-direction-locked 保证方向
        direction = fromOtherPage ? 'back' : '';
    } else {
        let locked = false;
        let stored = '';
        try {
            locked = sessionStorage.getItem('vt-direction-locked') === '1';
            stored = sessionStorage.getItem('vt-direction') || '';
        } catch (error) { /* 隐私模式 */ }
        if (locked) {
            direction = stored === 'back' ? 'back' : 'forward';
            // 这次导航用掉了方向锁，别影响下一次
            try { sessionStorage.removeItem('vt-direction-locked'); } catch (error) { /* 忽略 */ }
        } else if (fromOtherPage) {
            direction = 'forward';
        }
    }
    if (firstPageInSession || firstHomeEntry) {
        direction = '';
        // 首次进入时不沿用上一次会话残留的方向锁
        try { sessionStorage.removeItem('vt-direction-locked'); } catch (error) { /* 忽略 */ }
    }
    window.__entryDirection = direction;
    window.__firstPageInSession = firstPageInSession;
    window.__firstHomeEntry = firstHomeEntry;
    window.__samePathNav = samePath;
    const root = document.documentElement;
    // 有异步内容的页面（关卡包 / 关卡列表 / 搜索 / 关卡页）在 head 里先挂了 __pageReady。
    // 这类页面先藏起来，等内容渲染完再加 nav-ready，横向动画才和项目一起出现；
    // 否则会出现「动画播完，项目才加载」。
    const hasAsyncContent = !!window.__pageReady;
    if (direction) {
        root.classList.add(direction === 'back' ? 'nav-back' : 'nav-forward');
        // 翻页（同页改查询串）不横向切入：CSS 里用淡入替代横滑
        if (samePath) root.classList.add('nav-no-slide');
        if (hasAsyncContent) {
            root.classList.add('nav-pending');
            const finish = () => {
                root.classList.remove('nav-pending');
                root.classList.add('nav-ready');
            };
            const resolve = window.__resolvePageReady;
            if (typeof resolve === 'function') {
                window.__resolvePageReady = () => {
                    finish();
                    resolve();
                };
            }
            // 慢网 / 数据异常兜底：最多藏 3s，之后至少把外壳露出来
            setTimeout(finish, 3000);
        } else {
            root.classList.add('nav-ready');
        }
    }
})();

// 跨文档 View Transition：旧页面先记下方向（前进 / 后退），手机端据此决定横向切出的方向。
// 页面里的「返回」链接 / 按钮会先写 vt-direction-locked，优先于浏览器的 navigationType
window.addEventListener('pageswap', event => {
    if (!event.viewTransition) return;
    let locked = false;
    let lockedDirection = 'forward';
    try {
        locked = sessionStorage.getItem('vt-direction-locked') === '1';
        lockedDirection = sessionStorage.getItem('vt-direction') || 'forward';
    } catch (error) { /* 隐私模式 */ }
    const back = locked
        ? lockedDirection === 'back'
        : event.activation?.navigationType === 'traverse';
    document.documentElement.classList.toggle('vt-back', back);
    document.documentElement.classList.toggle('vt-forward', !back);
    try {
        sessionStorage.setItem('vt-direction', back ? 'back' : 'forward');
        // 不在这里删 vt-direction-locked：新页面的 head 脚本要用它决定
        // 无 VT 时的兜底方向，用完由新页面自己清掉
    } catch (error) { /* 隐私模式等读不到就按前进处理 */ }
});

// 新页面首次渲染前：接上方向、关掉页面自己的入场动画（见各 CSS 的 html.vt-reveal），
// 并把还藏着的文案先刷出来，避免过渡快照拍到半透明 / 中文占位
window.addEventListener('pagereveal', event => {
    if (!event.viewTransition) return;
    // 本次会话第一次看到首页 / 第一页：连跨文档过渡也不做，
    // 否则从别的页面（甚至外站）进首页时仍会被 VT 播一遍横滑
    if (window.__firstPageInSession || window.__firstHomeEntry) {
        try { event.viewTransition.skipTransition?.(); } catch (error) { /* 忽略 */ }
        if (document.documentElement.classList.contains(I18N_PENDING_CLASS)) applyI18n();
        return;
    }
    // 翻页（同页只改查询串）：仍做跨文档过渡，但用交叉淡化，不横向切入
    if (window.__samePathNav) document.documentElement.classList.add('vt-no-slide');
    let direction = '';
    try {
        direction = sessionStorage.getItem('vt-direction') || '';
    } catch (error) { /* 同上 */ }
    if (direction !== 'back' && direction !== 'forward') direction = window.__entryDirection || 'forward';
    const back = direction === 'back';
    // 先把方向和「关闭页面入场动画」定下来，后面 waitUntil 万一不被支持 / 抛错，
    // 也不会漏掉 vt-back / vt-forward 而退化成纯渐变
    document.documentElement.classList.toggle('vt-back', back);
    document.documentElement.classList.toggle('vt-forward', !back);
    document.documentElement.classList.add('vt-reveal');
    // 浏览器若跳过了这次跨文档过渡（ready 被拒绝），把 vt-reveal 摘掉，
    // 让上面的 nav-forward / nav-back 横向兜底接手，不要只剩淡入
    event.viewTransition.ready?.catch(() => {
        document.documentElement.classList.remove('vt-reveal');
    });
    // 异步页面由 __resolvePageReady 在渲染完后解除 nav-pending；VT 下再兜一层：
    // 最多 2.8s 把外壳露出来，避免数据慢时过渡快照还是隐藏的
    setTimeout(() => {
        document.documentElement.classList.remove('nav-pending');
        document.documentElement.classList.add('nav-ready');
    }, 2800);
    if (document.documentElement.classList.contains(I18N_PENDING_CLASS)) applyI18n();
    // 关卡包 / 关卡列表 / 搜索 / 关卡页会先挂 __pageReady；等它渲染完再切入，
    // 否则过渡动画播完了项目才出现（最多等 1.5s，慢网也不至于一直停在旧页）。
    // 如果这个浏览器根本没有 waitUntil，就不要让它先播一遍空快照：
    // 取消跨文档过渡，交给 nav-pending / nav-ready 的横向兜底。
    const asyncReady = !!window.__pageReady;
    const canWait = typeof event.viewTransition.waitUntil === 'function';
    if (asyncReady && !canWait) {
        try { event.viewTransition.skipTransition?.(); } catch (error) { /* 忽略 */ }
        document.documentElement.classList.remove('vt-reveal');
    } else if (asyncReady && canWait) {
        try {
            event.viewTransition.waitUntil(Promise.race([
                window.__pageReady,
                new Promise(resolve => setTimeout(resolve, 3000)),
            ]));
        } catch (error) {
            // 个别 WebView 的 waitUntil 会抛错：取消这次 VT，走同一套兜底
            try { event.viewTransition.skipTransition?.(); } catch (skipError) { /* 忽略 */ }
            document.documentElement.classList.remove('vt-reveal');
        }
    }
});

// 语义上的「返回」：站点返回链接 / 画板的 return-to-*、back-* 按钮。
// 浏览器历史后退由 pageswap 的 navigationType 判断；这里是给页面内返回入口补方向
document.addEventListener('click', event => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const link = target.closest('a[href]');
    const action = target.closest('[data-action]')?.dataset.action;
    const backLink = link && !link.target
        && (link.classList.contains('back-link') || link.classList.contains('subpage-brand') || link.hasAttribute('data-back'));
    const backAction = action && (action.startsWith('return-to-') || action.startsWith('back-'));
    if (!backLink && !backAction) return;
    try {
        sessionStorage.setItem('vt-direction', 'back');
        sessionStorage.setItem('vt-direction-locked', '1');
    } catch (error) { /* 忽略 */ }
}, true);
