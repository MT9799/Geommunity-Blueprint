(function () {
  const params = new URLSearchParams(location.search);
  const pack = params.get('pack');
  const id = params.get('id');
  // 跨文档页面过渡：等关卡数据 / 图形画完再让新页面切入
  // （head 里已经先挂了 promise；这里不要覆盖，否则 pagereveal 等的是永远不 resolve 的那个）
  if (!window.__pageReady) {
    window.__pageReady = new Promise(resolve => { window.__resolvePageReady = resolve; });
  }
  if (!pack || !id) {
    window.__resolvePageReady?.();
    return;
  }
  const titleSuffix = ' | Geommunity Blueprint';
  // 兜底标题（按当前语言），关卡数据回来后立刻换成「关卡标题 · 包名」
  document.title = (typeof t === 'function' ? t('level.pageTitle') : '关卡游玩') + titleSuffix;
  let levelInfo;
  let packInfo;
  // defer 脚本虽保序，但这里发起的异步 fetch 回调可能抢在后续 defer 脚本（board-tools
  // 提供 parseGmt / boardGmt、playPage 的 resizeCanvas）执行前触发，导致「parseGmt is not
  // defined」或画幅按未就绪的画布尺寸算偏（偶发空关卡 / 画幅变大）。等 DOMContentLoaded
  // 时所有 defer 脚本就位、画布尺寸已定，再开始加载，彻底消除顺序竞态。
  const start = () => loadLevelsData().then(({ packs, levels }) => {
    packInfo = packs.find(item => item.id === pack);
    levelInfo = levels.find(item => item.id === id && item.pack === pack);
    if (!levelInfo) throw new Error(`Level not found: ${pack}/${id}`);
    // 工具限制在 levels.json 回来时就能确定：先应用，别等 gmt 下载完再刷新工具栏
    // （工具栏在 DOMLoaded 里先藏起来，见 index.css 的 tools-pending）
    window.levelTools = levelInfo.tools || null;
    if (typeof refreshToolLimit === 'function') refreshToolLimit();
    // 标题随关卡走：先用 levels.json 的标题，不必等 gmt 下载完
    document.title = `${levelInfo.title || id}${packInfo ? ' · ' + packInfo.name : ''}${titleSuffix}`;
    return fetch(`../data/${levelInfo.file}`).then(response => response.text());
  }).then(text => {
    // 关卡原始 gmt 文本留一份：载入旧记录时要用它比对「预绘制部分」是否被版本更新改过
    // （见 recordPanel.js 的 rebuildRecordGmt）
    window.__levelGmtText = text;
    // gmt -> 画板几何对象（解析器与画板的「导入 gmt」共用，见 board-tools.js 的 parseGmt）
    const { elements, lists, resultGroups, grid } = parseGmt(text);
    // result 的分组：判定对象 + 判定成功后要显示的图形（试玩/关卡共用）
    window.gmtResultGroups = resultGroups || [];
    sessionStorage.setItem('elements', JSON.stringify(elements));
    sessionStorage.setItem('geometryElementLists', JSON.stringify(lists));
    // 缩略图与页面标题的文案全部来自 levels.json（可用 levels.meta.json 覆盖）
    sessionStorage.setItem('thumbnail', JSON.stringify({ title_input: levelInfo?.title || id, body_input: levelInfo?.subtitle || (typeof t === 'function' ? t('level.gmtLoaded') : 'GMT 已加载'), bottom_input: levelInfo?.targetSteps || '', pictureData: levelInfo?.diagram ? `../data/${levelInfo.diagram}` : null }));

    // 关卡限定工具（levels.json 的 tools 字段）：straightedge = 单尺、compass = 单规
    window.levelTools = levelInfo.tools || null;
    if (typeof geometryManagerResult !== 'undefined') {
      Object.entries(lists).forEach(([key, value]) => { geometryElementLists[key] = new Set(value); });
      // 缩略图（点开卡片后可见）：标题 / 说明 / 本关目标 L/E 与示意图
      // 文案来自 levels.json，可用 levels.meta.json 覆盖
      // （带 pack 参数时 playStartDataLoad 会提前返回，所以这里必须自己填）
      const titleInf = document.getElementById('title_inf');
      if (titleInf && levelInfo) titleInf.textContent = levelInfo.title || id;
      const bodyInf = document.getElementById('body_inf');
      if (bodyInf && levelInfo?.subtitle) bodyInf.textContent = levelInfo.subtitle;
      const bottomInf = document.getElementById('bottom_inf');
      // 「5L / 6E」里的斜杠换成空格（缩略图那行更紧凑，也不会看着像分数）。
      // 打个标记：这行是「目标步数」，达成情况由 refreshLevelStatus 按 L / E 分别上色
      if (bottomInf && levelInfo?.targetSteps) {
        bottomInf.dataset.goalSteps = '1';
        bottomInf.textContent = levelInfo.targetSteps.replace(/\s*\/\s*/g, ' ');
      }
      loadGeometryElementsStorage();
      // 与试玩 / 清空重开一致：正常载入关卡时只留给定图形可见，预绘制的解先藏起来
      // （从制题器 / 求解器返回时按备份原样还原，这里不动）
      if (!playBackupRestored && typeof showInitialOnly === 'function') showInitialOnly();
      // 网格关卡（gmt 头部的 #grid=）：必须等图形载入之后再登记 ——
      // setGridMeta 要按当前 geometryManager 里的 g* 对象收集 ids，
      // 提前调用只会拿到空集合，之后网格就当普通图形了
      if (grid && typeof window.boardGmt?.setGridFromGmt === 'function') window.boardGmt.setGridFromGmt(grid);
      if (typeof fitInitialView === 'function') fitInitialView();
      drawContent();
      const image = document.getElementById('thumbnail-picture');
      if (levelInfo?.diagram && !image) {
        const picture = document.createElement('img');
        picture.id = 'thumbnail-picture';
        picture.src = `../data/${levelInfo.diagram}`;
        picture.alt = id;
        document.getElementById('thumbnail-middle').appendChild(picture);
      }
      // 从制题器 / 求解器返回：这份存档是要接着玩的，已经挣到的步数与达成记录都得留着
      const restoredPlay = typeof playBackupRestored !== 'undefined' && playBackupRestored;
      // 撤销 / 重做历史随备份一起回来了（里面本来就有关卡初始图形那一格）：别再清成「当前状态」一格，
      // 否则玩家去求解器 / 制题器之前作的图形全撤不回来
      const restoredHistory = restoredPlay && typeof playBackupHistoryRestored !== 'undefined' && playBackupHistoryRestored;
      // 关卡初始图形成为撤销/重做的新起点，避免撤销把 initial 撤掉（返回时步数不清零）
      if (!restoredHistory && typeof resetStorageHistory === 'function') resetStorageHistory(restoredPlay);
      // 缩略图下方的目标与达成情况（初始全灰；换关卡时清掉上一关的达成记录，
      // 缩略图的钩是「点亮过就不熄灭」的，所以也要在这里复位）
      if (!restoredPlay) {
        if (typeof resetLevelProgress === 'function') resetLevelProgress();
        if (typeof resetThumbnailTicks === 'function') resetThumbnailTicks();
      }
      if (typeof refreshLevelStatus === 'function') refreshLevelStatus();
      // 记下这一刻的对象集合：游玩模式下画布上只有关卡自带的这些对象时不算「作了图形」，
      // 加号（保存记录）不该亮（见 recordPanel.js 的 markBaseline / hasFigures）
      if (typeof window.recordPanelMarkBaseline === 'function') window.recordPanelMarkBaseline();
      // 本关以前有达到目标的记录：缩略图的目标也标金（要放在 resetThumbnailTicks / refreshLevelStatus 之后）
      if (typeof applyRecordTargets === 'function') applyRecordTargets();
      // 工具栏按本关的工具限制重建（探索模式不受限）
      if (typeof refreshToolLimit === 'function') refreshToolLimit();
    }
    // 关卡已经画到画布上，可以切入
    window.__resolvePageReady?.();
  }).catch(error => {
    console.error('GMT load failed', error);
    // 加载失败也要把工具栏放出来，不然一直停在隐藏状态
    document.body.classList.remove('tools-pending');
    window.__resolvePageReady?.();
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once: true});
  else start();
})();