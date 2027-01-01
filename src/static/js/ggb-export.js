/* ggb-export.js */
/**
 * 导出 GeoGebra 文档（gmt 文本 → .ggb）
 *
 * ggbImport.js 的逆向序列化器：把 parseGmt / geometry.js 的几何对象图写成
 * .ggb（仅含 geogebra.xml 的最小 ZIP，STORE 无压缩，纯 JS 无第三方依赖）。
 *
 * 关键口径与 ggbImport.js 对称：
 * 1. x_ggb = x_gmt，y_ggb = -y_gmt（gmt 画布 y 朝下，GeoGebra 数学坐标系 y 朝上）。
 * 2. <coords> 存实际位置而非 gmt 的路径参数：Linepoint 通过引擎运行时坐标写出，
 *    Intersect 按坐标匹配候选并换成 GeoGebra 的 1-based a2 编号。
 * 3. 几何运算在独立的 GeometryElementManager 上完成，不碰当前画布，并按
 *    ggbImport.refine 同样的办法修正 intersectionSiblingCount 的全局缓存口径。
 * 4. 圆用 <matrix A0..A5>（对称 3×3 上三角：A0 x² + A1 y² + A2 z² + 2A3 xy + 2A4 xz + 2A5 yz）。
 * 5. only EdgePoint / 两线角平分线等 gmt 无法往返表达的对象跳过并列出原因。
 */
(function () {
    'use strict';

    /* ===================== 工具 ===================== */

    // 保留完整双精度，避免 ggbImport 反解 Linepoint 参数时丢有效位
    const fmt = value => {
        if (!Number.isFinite(value)) return '0';
        const text = String(value);
        return text === '-0' ? '0' : text;
    };
    const esc = value => String(value)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

    // GeoGebra 内置常量 / 变量，不能直接当对象 label
    const RESERVED = new Set(['x', 'y', 'z', 'e', 'i', 'pi', 'true', 'false']);

    /** 在独立几何引擎上重建 gmt，并修正交点兄弟编号缓存（同 ggbImport.refine） */
    const makeManager = elements => {
        const manager = new GeometryElementManager();
        manager.loadStorage(elements);
        const globalTotal = typeof geometryManager !== 'undefined'
            && typeof geometryManager.getAllByOrder === 'function'
            ? geometryManager.getAllByOrder().length : -1;
        const seen = new Map();
        [...manager.getAllByOrder()].forEach(item => {
            const base = item.getBase?.();
            if (!base || base.type !== 'intersection' || !Array.isArray(base.bases)) return;
            const key = base.bases.slice(0, 2).map(entry => entry?.getId?.()).sort().join('|');
            const index = seen.get(key) || 0;
            seen.set(key, index + 1);
            base.siblingCount = index;
            base.siblingCountTotal = globalTotal;
            delete base.candidateIdentity;
            delete base.rawIndex;
            item.modifyBase?.('intersection', base.bases, base.value, base.exclude);
        });
        return manager;
    };

    /* ===================== 最小 STORE ZIP ===================== */

    const CRC_TABLE = (() => {
        const table = new Uint32Array(256);
        for (let i = 0; i < 256; i++) {
            let value = i;
            for (let j = 0; j < 8; j++) value = (value & 1) ? (0xedb88320 ^ (value >>> 1)) : (value >>> 1);
            table[i] = value >>> 0;
        }
        return table;
    })();

    const crc32 = bytes => {
        let crc = 0xffffffff;
        for (let i = 0; i < bytes.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
        return (crc ^ 0xffffffff) >>> 0;
    };

    /** entries: [{name, text}]，method=0（STORE），UTF-8 文件名标记置位 */
    const zipStore = entries => {
        const encoder = new TextEncoder();
        const chunks = [];
        const central = [];
        let offset = 0;
        entries.forEach(entry => {
            const name = encoder.encode(entry.name);
            const data = encoder.encode(entry.text);
            const crc = crc32(data);
            const local = new Uint8Array(30 + name.length);
            const lv = new DataView(local.buffer);
            lv.setUint32(0, 0x04034b50, true);
            lv.setUint16(4, 20, true);       // version needed
            lv.setUint16(6, 0x0800, true);   // UTF-8 filename
            lv.setUint16(8, 0, true);        // STORE
            lv.setUint16(10, 0, true);       // time
            lv.setUint16(12, 0, true);       // date
            lv.setUint32(14, crc, true);
            lv.setUint32(18, data.length, true);
            lv.setUint32(22, data.length, true);
            lv.setUint16(26, name.length, true);
            lv.setUint16(28, 0, true);
            local.set(name, 30);
            chunks.push(local, data);

            const dir = new Uint8Array(46 + name.length);
            const dv = new DataView(dir.buffer);
            dv.setUint32(0, 0x02014b50, true);
            dv.setUint16(4, 20, true);
            dv.setUint16(6, 20, true);
            dv.setUint16(8, 0x0800, true);
            dv.setUint16(10, 0, true);
            dv.setUint16(12, 0, true);
            dv.setUint16(14, 0, true);
            dv.setUint32(16, crc, true);
            dv.setUint32(20, data.length, true);
            dv.setUint32(24, data.length, true);
            dv.setUint16(28, name.length, true);
            dv.setUint16(30, 0, true);
            dv.setUint16(32, 0, true);
            dv.setUint16(34, 0, true);
            dv.setUint16(36, 0, true);
            dv.setUint32(38, 0, true);
            dv.setUint32(42, offset, true);
            dir.set(name, 46);
            central.push(dir);
            offset += local.length + data.length;
        });
        const dirSize = central.reduce((sum, part) => sum + part.length, 0);
        const eocd = new Uint8Array(22);
        const ev = new DataView(eocd.buffer);
        ev.setUint32(0, 0x06054b50, true);
        ev.setUint16(8, entries.length, true);
        ev.setUint16(10, entries.length, true);
        ev.setUint32(12, dirSize, true);
        ev.setUint32(16, offset, true);
        const parts = [...chunks, ...central, eocd];
        const total = parts.reduce((sum, part) => sum + part.length, 0);
        const out = new Uint8Array(total);
        let pos = 0;
        parts.forEach(part => { out.set(part, pos); pos += part.length; });
        return out.buffer;
    };

    /* ===================== XML 片段 ===================== */

    const commandXml = (name, inputs, outputs) => {
        const attrs = list => list.map((value, i) => ` a${i}="${esc(value)}"`).join('');
        return `<command name="${esc(name)}">\n\t<input${attrs(inputs)}/>\n\t<output${attrs(outputs)}/>\n</command>`;
    };

    /** 直线齐次系数 (a, b, c)：a*x + b*y + c = 0，输入为 ggb 坐标的两点 */
    const lineCoeffs = (p1, p2) => {
        const a = p1[1] - p2[1];
        const b = p2[0] - p1[0];
        const c = -(a * p1[0] + b * p1[1]);
        const norm = Math.hypot(a, b) || 1;
        return [a / norm, b / norm, c / norm];
    };

    /** 圆/弧的 <matrix A0..A5>（对称 3×3 上三角，ggb 坐标） */
    const circleMatrix = (center, radius) => [
        1, 1,
        center[0] * center[0] + center[1] * center[1] - radius * radius,
        0,
        -center[0],
        -center[1],
    ];

    const elementXml = (spec, view) => {
        const rows = [`<element type="${spec.type}" label="${esc(spec.label)}">`,
            `\t<show object="${spec.visible ? 'true' : 'false'}" label="${spec.showName ? 'true' : 'false'}"/>`,
            '\t<objColor r="28" g="28" b="31" alpha="0"/>',
            '\t<layer val="0"/>',
            '\t<labelMode val="0"/>'];
        if (spec.auxiliary) rows.push('\t<auxiliary val="true"/>');
        if (spec.type === 'point') {
            rows.push('\t<pointSize val="5"/>', '\t<pointStyle val="0"/>');
        } else {
            rows.push('\t<lineStyle thickness="5" type="0" typeHidden="1" opacity="204"/>');
            if (spec.type === 'angle') {
                rows.push(`\t<value val="${fmt(spec.angleValue || 0)}"/>`, '\t<arcSize val="30"/>');
            } else if (spec.type === 'line' || spec.type === 'segment' || spec.type === 'ray') {
                rows.push('\t<eqnStyle style="explicit"/>');
            } else {
                rows.push('\t<eqnStyle style="specific"/>',
                    '\t<eigenvectors x0="1" y0="0" z0="1" x1="0" y1="1" z1="1"/>');
            }
            if (spec.type === 'segment' || spec.type === 'ray' || spec.type === 'conicpart') {
                rows.push('\t<outlyingIntersections val="false"/>', '\t<keepTypeOnTransform val="true"/>');
            }
        }
        if (spec.matrix) {
            rows.push(`\t<matrix ${spec.matrix.map((v, i) => `A${i}="${fmt(v)}"`).join(' ')}/>`);
        } else if (spec.coords) {
            const z = spec.coords.length > 2 ? spec.coords[2] : 1;
            rows.push(`\t<coords x="${fmt(spec.coords[0])}" y="${fmt(spec.coords[1])}" z="${fmt(z)}"/>`);
            // 视图比例按实际渲染范围统计（忽略无穷远点等异常大坐标）
            if (spec.type === 'point') view.push(spec.coords[0], spec.coords[1]);
            else if (spec.type === 'line' || spec.type === 'segment' || spec.type === 'ray') {
                view.push(spec.endpoints[0][0], spec.endpoints[0][1], spec.endpoints[1][0], spec.endpoints[1][1]);
            }
        }
        rows.push('</element>');
        return rows.join('\n');
    };

    const expressionXml = (label, members) =>
        `<expression label="${esc(label)}" exp="{${members.map(esc).join(', ')}}"/>`;

    /* ===================== 主转换 ===================== */

    const buildResult = gmtText => {
        if (typeof window.parseGmt !== 'function') throw new Error('ggb export: parseGmt unavailable');
        if (typeof GeometryElementManager === 'undefined') throw new Error('ggb export: GeometryElementManager unavailable');
        const parsed = window.parseGmt(String(gmtText || ''));
        const manager = makeManager(parsed.elements);
        const all = manager.getAllByOrder();
        const byId = new Map(all.map(item => [item.getId(), item]));
        const shapeExtensions = new Map();
        const namedMembers = [];
        String(gmtText || '').split(/\r?\n/).forEach(raw => {
            const line = raw.trim();
            if (line.startsWith('#geom=')) {
                const body = line.slice(6);
                const at = body.indexOf(':');
                if (at > 0) shapeExtensions.set(body.slice(0, at).trim(), body.slice(at + 1).trim());
            } else if (line.startsWith('named=')) {
                namedMembers.push(...line.slice(6).split(',').map(item => item.trim()).filter(Boolean));
            }
        });
        const internalIds = new Set(parsed.elements.filter(item => item.internal).map(item => item.id));

        /* label 分配：保留 gmt 名字，避开 GeoGebra 内置常量 */
        const labelOf = new Map();
        const usedLabels = new Set();
        const claim = (preferred, unique) => {
            let candidate = preferred;
            if (RESERVED.has(candidate) || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(candidate)) candidate = 'g_' + candidate;
            candidate = candidate.replace(/[^A-Za-z0-9_]/g, '_');
            let final = candidate;
            let n = 2;
            while (usedLabels.has(final)) final = unique ? candidate + '_' + n++ : candidate;
            usedLabels.add(final);
            return final;
        };
        [...byId.keys()].forEach(id => labelOf.set(id, claim(id, false)));
        const label = id => labelOf.get(id) || '';
        let auxSeq = 0;
        const auxLabel = prefix => {
            let name;
            do { name = 'ggb' + prefix + (++auxSeq); } while (usedLabels.has(name));
            usedLabels.add(name);
            return name;
        };

        /* 坐标工具：gmt → ggb（y 取负） */
        const ggbPoint = coord => coord ? [coord[0], -coord[1]] : null;
        const ggbCenterRadius = item => {
            const coord = item?.getCoordinate?.();
            if (!Array.isArray(coord) || !Array.isArray(coord[0]) || !Array.isArray(coord[1])) return null;
            const center = [coord[0][0], -coord[0][1]];
            const radius = Math.hypot(coord[1][0] - coord[0][0], coord[1][1] - coord[0][1]);
            return {center, radius};
        };
        // ggb 坐标下把点 p 绕中心 c 逆时针转 angleRad
        const rotateAround = (p, c, angleRad) => {
            const cos = Math.cos(angleRad);
            const sin = Math.sin(angleRad);
            const dx = p[0] - c[0];
            const dy = p[1] - c[1];
            return [c[0] + dx * cos - dy * sin, c[1] + dx * sin + dy * cos];
        };
        const pointOf = id => ggbPoint(byId.get(id)?.getCoordinate?.());
        const lineEndpointsOf = id => {
            const coord = byId.get(id)?.getCoordinate?.();
            if (!Array.isArray(coord) || coord.length < 2 || !Array.isArray(coord[0]) || !Array.isArray(coord[1])) return null;
            return [ggbPoint(coord[0]), ggbPoint(coord[1])];
        };

        /* 跳过清单：EdgePoint / 两线角平分线等无法往返表达的对象及其下游 */
        const skipped = new Map();
        const dependents = new Map();
        all.forEach(item => {
            const deps = (item.getBase?.()?.bases || item.getBase?.()?.figure || []);
            deps.forEach(dep => {
                if (!dep?.getId) return;
                const key = dep.getId();
                if (!dependents.has(key)) dependents.set(key, []);
                dependents.get(key).push(item.getId());
            });
        });
        const markSkipped = (id, reason) => {
            if (!id || skipped.has(id)) return;
            skipped.set(id, {id, reason});
            (dependents.get(id) || []).forEach(child => markSkipped(child,
                '依赖的 ' + id + ' 无法导出'));
        };

        /* 显示状态：initial ∪ named 可见；named 显示标签 */
        const initialIds = new Set(parsed.lists.initial || []);
        const namedIds = new Set((parsed.lists.named || []).map(item => String(item).split('.')[0]));
        const visibleOf = id => initialIds.has(id) || namedIds.has(id);
        const showLabelOf = id => namedIds.has(id);

        const view = {xs: [], ys: []};
        const push = x => { if (Number.isFinite(x) && Math.abs(x) < 1e7) view.xs.push(x); };
        const pushY = y => { if (Number.isFinite(y) && Math.abs(y) < 1e7) view.ys.push(y); };
        const viewSink = {
            push: (x, y) => { push(x); pushY(y); },
        };

        const body = [];
        const emit = (commandName, inputs, outputs, spec) => {
            if (commandName) body.push(commandXml(commandName, inputs, outputs));
            body.push(elementXml(spec, viewSink));
        };

        /* 特殊：FixAngle[A,B,x] → Angle + Rotate + Ray */
        const emitFixAngle = (id, basesId, value) => {
            const [vertex, start] = basesId;
            const a = pointOf(vertex);
            const b = pointOf(start);
            const rad = Number(value || 0) * Math.PI / 180;
            const rotated = a && b ? rotateAround(b, a, rad) : null;
            const angleName = auxLabel('a');
            const pointName = auxLabel('p');
            // GeoGebra Angle(点, 顶点, 角) 把第一个点绕顶点逆时针转给定角：
            // gmt 以 A 为顶点、AB 为始边视觉逆时针 x°，y 取反后即数学逆时针 x°
            emit('Angle', [label(start), label(vertex), fmt(value || 0) + '°'], [angleName], {
                label: angleName, type: 'angle', angleValue: rad, visible: false, showName: false, auxiliary: true,
            });
            emit('Rotate', [label(start), angleName, label(vertex)], [pointName], {
                label: pointName, type: 'point', coords: rotated || [0, 0],
                visible: false, showName: false, auxiliary: true,
            });
            const ends = a && rotated ? [a, rotated] : [[0, 0], [1, 0]];
            emit('Ray', [label(vertex), pointName], [label(id)], {
                label: label(id), type: 'ray', coords: lineCoeffs(ends[0], ends[1]), endpoints: ends,
                visible: visibleOf(id), showName: showLabelOf(id),
                auxiliary: internalIds.has(id),
            });
        };

        /* 特殊：CopyAngle[A,B,C,D,E] → Angle + Rotate + Ray */
        const emitCopyAngle = (id, basesId) => {
            const [pA, pB, pC, pD, pE] = basesId;
            const a = pointOf(pA), b = pointOf(pB), c = pointOf(pC), d = pointOf(pD), e = pointOf(pE);
            let delta = 0;
            if (a && b && c) delta = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(a[1] - b[1], a[0] - b[0]);
            const rotated = d && e ? rotateAround(d, e, delta) : null;
            const angleName = auxLabel('a');
            const pointName = auxLabel('p');
            emit('Angle', [label(pA), label(pB), label(pC)], [angleName], {
                label: angleName, type: 'angle', angleValue: delta, visible: false, showName: false, auxiliary: true,
            });
            emit('Rotate', [label(pD), angleName, label(pE)], [pointName], {
                label: pointName, type: 'point', coords: rotated || [0, 0],
                visible: false, showName: false, auxiliary: true,
            });
            const ends = e && rotated ? [e, rotated] : [[0, 0], [1, 0]];
            emit('Ray', [label(pE), pointName], [label(id)], {
                label: label(id), type: 'ray', coords: lineCoeffs(ends[0], ends[1]), endpoints: ends,
                visible: visibleOf(id), showName: showLabelOf(id),
                auxiliary: internalIds.has(id),
            });
        };

        /* 特殊：ShiftSeg[A,B,C]（C′ = C + A − B）→ Vector + Translate + Segment */
        const emitShiftSeg = (id, basesId) => {
            const [pA, pB, pC] = basesId;
            const a = pointOf(pA), b = pointOf(pB), c = pointOf(pC);
            const shifted = a && b && c ? [c[0] + a[0] - b[0], c[1] + a[1] - b[1]] : null;
            const vectorName = auxLabel('v');
            const pointName = auxLabel('p');
            emit('Vector', [label(pB), label(pA)], [vectorName], {
                label: vectorName, type: 'vector', coords: a && b ? [a[0] - b[0], a[1] - b[1], 0] : [0, 0, 0],
                visible: false, showName: false, auxiliary: true,
            });
            emit('Translate', [label(pC), vectorName], [pointName], {
                label: pointName, type: 'point', coords: shifted || [0, 0],
                visible: false, showName: false, auxiliary: true,
            });
            const ends = c && shifted ? [c, shifted] : [[0, 0], [1, 0]];
            emit('Segment', [label(pC), pointName], [label(id)], {
                label: label(id), type: 'segment', coords: lineCoeffs(ends[0], ends[1]), endpoints: ends,
                visible: visibleOf(id), showName: showLabelOf(id),
                auxiliary: internalIds.has(id),
            });
        };

        /** 将两个对象在 GeoGebra 的 Intersect 序号（1/2）按候选坐标反解 */
        const intersectIndex = (item, aId, bId, target) => {
            let candidates = [];
            try { candidates = ToolsFunction.intersectionCandidates(byId.get(aId), byId.get(bId)) || []; } catch (e) { /* 退化 */ }
            if (candidates.length <= 1) return null;
            let best = 0;
            let bestError = Infinity;
            candidates.forEach(candidate => {
                const error = Math.hypot(candidate.x - target[0], candidate.y - target[1]);
                if (error < bestError) { bestError = error; best = candidate.index; }
            });
            return best + 1; // ggb 从 1 起
        };

        /** 按 ToolsFunction.updateLineCoordinate 的切线口径算出两支（ggb 坐标），供辅助对象写系数 */
        const tangentBranches = (targetItem, circleItem) => {
            const coord = circleItem?.getCoordinate?.();
            if (!Array.isArray(coord)) return [];
            const [cx, cy] = coord[0];
            const [px, py] = coord[1];
            const radius = Math.hypot(px - cx, py - cy);
            const fromPoint = (tx, ty, dx, dy) => {
                const norm = Math.hypot(dx, dy) || 1;
                const p1 = [tx, -ty];
                return [p1, [p1[0] + dx / norm * radius, p1[1] - dy / norm * radius]];
            };
            if (targetItem?.getType?.() === 'point') {
                const [ax, ay] = targetItem.getCoordinate();
                const distance = Math.hypot(ax - cx, ay - cy);
                if (distance <= radius + 1e-10) {
                    if (Math.abs(distance - radius) > 1e-10) return [];
                    return [0, 1].map(index => {
                        const sign = index ? -1 : 1;
                        return fromPoint(ax, ay, sign * (ay - cy), -sign * (ax - cx));
                    });
                }
                const offset = Math.acos(radius / distance);
                const base = Math.atan2(ay - cy, ax - cx);
                return [0, 1].map(index => {
                    const angle = base + (index ? offset : -offset);
                    const tx = cx + radius * Math.cos(angle);
                    const ty = cy + radius * Math.sin(angle);
                    return fromPoint(tx, ty, tx - ax, ty - ay);
                });
            }
            const lineCoord = targetItem?.getCoordinate?.();
            if (!Array.isArray(lineCoord)) return [];
            const [lx1, ly1] = lineCoord[0];
            const [lx2, ly2] = lineCoord[1];
            const length = Math.hypot(lx2 - lx1, ly2 - ly1) || 1;
            const normalX = -(ly2 - ly1) / length;
            const normalY = (lx2 - lx1) / length;
            return [0, 1].map(index => {
                const sign = index ? -1 : 1;
                return fromPoint(cx + sign * radius * normalX, cy + sign * radius * normalY,
                    lx2 - lx1, ly2 - ly1);
            });
        };

        /** Tangent[A,c] / Tangent[l,c]：输出两条切线，GMT 选中的那条作为主对象 */
        const emitTangent = (id, basesId, value) => {
            const [targetId, circleId] = basesId;
            const ends = lineEndpointsOf(id);
            const branches = tangentBranches(byId.get(targetId), byId.get(circleId));
            const index = Number(value || 0) === 1 ? 1 : 0;
            const wanted = ends || branches[index] || [[0, 0], [1, 0]];
            const spec = {
                label: label(id), type: 'line',
                coords: lineCoeffs(wanted[0], wanted[1]), endpoints: wanted,
                visible: visibleOf(id), showName: showLabelOf(id),
                auxiliary: internalIds.has(id),
            };
            // 点在圆上时 GeoGebra 只生成一条切线
            if (branches.length < 2) {
                emit('Tangent', [label(targetId), label(circleId)], [label(id)], spec);
                return;
            }
            const otherId = auxLabel('t');
            const otherEnds = branches[1 - index] || wanted;
            const other = {
                label: otherId, type: 'line',
                coords: lineCoeffs(otherEnds[0], otherEnds[1]), endpoints: otherEnds,
                visible: false, showName: false, auxiliary: true,
            };
            const outputs = index === 1 ? [otherId, label(id)] : [label(id), otherId];
            const first = index === 1 ? other : spec;
            const second = index === 1 ? spec : other;
            body.push(commandXml('Tangent', [label(targetId), label(circleId)], outputs));
            body.push(elementXml(first, viewSink));
            body.push(elementXml(second, viewSink));
        };

        /* 按声明顺序生成 ggb 构造 */
        all.forEach(item => {
            const id = item.getId();
            if (skipped.has(id)) return;
            const dict = item.getDict();
            const base = dict.base || {};
            const args = base.basesId || [];
            const value = base.value === undefined ? 0 : base.value;
            const type = item.getType();
            const specBase = {
                label: label(id),
                visible: visibleOf(id),
                showName: showLabelOf(id),
                auxiliary: internalIds.has(id),
            };
            // 无 GeoGebra 等价（或无法用 gmt 往返表达）
            if (base.type === 'edgePoint' || base.type === 'twoLineAngleBisector') {
                markSkipped(id, base.type === 'edgePoint' ? '无穷远点（EdgePoint）在 GeoGebra 中无对应对象'
                    : '两线角平分线在 gmt 中无对应语法');
                return;
            }

            if (type === 'point') {
                if (base.type === 'none') {
                    const coord = item.getCoordinate();
                    emit(null, [], [], Object.assign({}, specBase, {
                        type: 'point', coords: coord ? [coord[0], -coord[1], 1] : [0, 0, 1],
                    }));
                } else if (base.type === 'intersection') {
                    const coord = item.getCoordinate();
                    if (!coord) { markSkipped(id, '交点坐标无效'); return; }
                    const target = [coord[0], -coord[1]];
                    const index = intersectIndex(item, args[0], args[1], target);
                    const inputs = [label(args[0]), label(args[1])];
                    if (index) inputs.push(String(index));
                    emit('Intersect', inputs, [label(id)], Object.assign({}, specBase, {
                        type: 'point', coords: [target[0], target[1], 1],
                    }));
                } else if (base.type === 'online') {
                    const coord = item.getCoordinate();
                    emit('Point', [label(args[0])], [label(id)], Object.assign({}, specBase, {
                        type: 'point', coords: coord ? [coord[0], -coord[1], 1] : [0, 0, 1],
                    }));
                } else if (base.type === 'middlePoint') {
                    const coord = item.getCoordinate();
                    emit('Midpoint', [label(args[0]), label(args[1])], [label(id)], Object.assign({}, specBase, {
                        type: 'point', coords: coord ? [coord[0], -coord[1], 1] : [0, 0, 1],
                    }));
                } else if (base.type === 'center') {
                    const coord = item.getCoordinate();
                    emit('Center', [label(args[0])], [label(id)], Object.assign({}, specBase, {
                        type: 'point', coords: coord ? [coord[0], -coord[1], 1] : [0, 0, 1],
                    }));
                } else if (base.type === 'polarPoint') {
                    const coord = item.getCoordinate();
                    // GeoGebra Polar(线, 圆锥曲线) 返回极点
                    emit('Polar', [label(args[0]), label(args[1])], [label(id)], Object.assign({}, specBase, {
                        type: 'point', coords: coord ? [coord[0], -coord[1], 1] : [0, 0, 1],
                    }));
                } else {
                    markSkipped(id, '不支持的点类型：' + (base.type || 'none'));
                }
                return;
            }

            if (type === 'line') {
                const ends = lineEndpointsOf(id);
                const lineSpec = () => {
                    const typeName = dict.drawType === 'lineSegment' ? 'segment'
                        : dict.drawType === 'ray' ? 'ray' : 'line';
                    return Object.assign({}, specBase, {
                        type: typeName,
                        coords: ends ? lineCoeffs(ends[0], ends[1]) : [1, 0, 0],
                        endpoints: ends || [[0, 0], [1, 0]],
                    });
                };
                switch (base.type) {
                    case 'twoPoints': {
                        const name = dict.drawType === 'lineSegment' ? 'Segment'
                            : dict.drawType === 'ray' ? 'Ray' : 'Line';
                        emit(name, [label(args[0]), label(args[1])], [label(id)], lineSpec());
                        break;
                    }
                    case 'perpendicular':
                        emit('OrthogonalLine', [label(args[0]), label(args[1])], [label(id)], lineSpec());
                        break;
                    case 'parallel':
                        // GeoGebra 没有 ParallelLine 命令；Line[点, 直线] 即过该点的平行线
                        emit('Line', [label(args[0]), label(args[1])], [label(id)], lineSpec());
                        break;
                    case 'perpendicularBisector':
                        emit('LineBisector', [label(args[0]), label(args[1])], [label(id)], lineSpec());
                        break;
                    case 'threePointAngleBisector':
                        emit('AngularBisector', [label(args[0]), label(args[1]), label(args[2])], [label(id)], lineSpec());
                        break;
                    case 'polarLine':
                        emit('Polar', [label(args[0]), label(args[1])], [label(id)], lineSpec());
                        break;
                    case 'tangent':
                        emitTangent(id, args, value);
                        break;
                    case 'fixAngle':
                        emitFixAngle(id, args, value);
                        break;
                    case 'copyAngle':
                        emitCopyAngle(id, args);
                        break;
                    case 'shiftSeg':
                        emitShiftSeg(id, args);
                        break;
                    default:
                        markSkipped(id, '不支持的线类型：' + (base.type || 'none'));
                }
                return;
            }

            if (type === 'circle') {
                const cr = ggbCenterRadius(item);
                const matrix = cr ? circleMatrix(cr.center, cr.radius) : [1, 1, 0, 0, 0, 0];
                // 视图包围盒：圆的上下左右
                if (cr) {
                    viewSink.push(cr.center[0] - cr.radius, cr.center[1] - cr.radius);
                    viewSink.push(cr.center[0] + cr.radius, cr.center[1] + cr.radius);
                }
                const extension = shapeExtensions.get(id) || '';
                const arcMatch = extension.match(/^(SemiCircle|Arc|Arc3)\s*\[(.*)\]$/);
                if (arcMatch) {
                    const arcName = arcMatch[1];
                    const arcArgs = arcMatch[2].split(',').map(s => s.trim());
                    const commandName = arcName === 'SemiCircle' ? 'Semicircle'
                        : arcName === 'Arc' ? 'CircularArc' : 'CircumcircularArc';
                    // 半圆的 GMT 基础圆是 Circle[Midpoint[A,B], A]，GeoGebra 的 Semicircle[A,B]
                    // 不依赖中点对象；为了让 ggbImport 还原基础圆，补出隐藏的 Midpoint[A,B] 辅助点
                    if (arcName === 'SemiCircle' && arcArgs.length >= 2) {
                        const midName = auxLabel('m');
                        const midCoord = [0, 1].map(i => ((pointOf(arcArgs[0])?.[i] || 0) + (pointOf(arcArgs[1])?.[i] || 0)) / 2);
                        emit('Midpoint', [label(arcArgs[0]), label(arcArgs[1])], [midName], {
                            label: midName, type: 'point', coords: midCoord,
                            visible: false, showName: false, auxiliary: true,
                        });
                    }
                    emit(commandName, arcArgs.map(label), [label(id)], Object.assign({}, specBase, {
                        type: 'conicpart', matrix,
                    }));
                    return;
                }
                if (base.type === 'twoPoints') {
                    emit('Circle', [label(args[0]), label(args[1])], [label(id)], Object.assign({}, specBase, {
                        type: 'conic', matrix,
                    }));
                } else if (base.type === 'compass') {
                    emit('Circle', [label(args[2]), `Distance[${label(args[0])}, ${label(args[1])}]`], [label(id)],
                        Object.assign({}, specBase, {type: 'conic', matrix}));
                } else if (base.type === 'threePointCircle') {
                    emit('Circle', args.map(label), [label(id)], Object.assign({}, specBase, {
                        type: 'conic', matrix,
                    }));
                } else {
                    markSkipped(id, '不支持的圆类型：' + (base.type || 'none'));
                }
                return;
            }

            markSkipped(id, '不支持的几何对象：' + (type || 'unknown'));
        });

        /* ===================== 视图与表达式 ===================== */

        const W = 1000, H = 720, pad = 0.08;
        let minX = -100, maxX = 100, minY = -100, maxY = 100;
        if (view.xs.length) {
            minX = Math.min(...view.xs); maxX = Math.max(...view.xs);
            minY = Math.min(...view.ys); maxY = Math.max(...view.ys);
        }
        const spanX = Math.max(maxX - minX, 20);
        const spanY = Math.max(maxY - minY, 20);
        const scale = Math.max(0.05, Math.min(200, Math.min(W * (1 - 2 * pad) / spanX, H * (1 - 2 * pad) / spanY)));
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const xZero = W / 2 - cx * scale;
        const yZero = H / 2 + cy * scale;

        const lists = parsed.lists || {};
        const memberList = key => (lists[key] || []).map(id => label(id)).filter(Boolean);
        const expressions = [];
        const addList = (ggbKey, members) => { if (members.length) expressions.push(expressionXml(ggbKey, members)); };
        addList('initial', memberList('initial'));
        // named 保留原始的 `ID.标签名.角度` 扩展写法（parseGmt 的 lists.named 只存 ID）
        addList('named', (namedMembers.length ? namedMembers : (lists.named || [])).map(entry => {
            const parts = String(entry).split('.');
            const head = label(parts[0].trim());
            return head ? [head, ...parts.slice(1)].join('.') : '';
        }).filter(Boolean));
        addList('movepoints', memberList('movepoints'));
        const resultKeys = Object.keys(lists).filter(key => /^result\d*$/.test(key))
            .sort((a, b) => (Number(a.slice(6)) || 0) - (Number(b.slice(6)) || 0));
        resultKeys.forEach(key => {
            const suffix = key.slice(6);
            addList('result' + suffix, memberList(key));
            addList('display' + suffix, memberList('resultShown' + suffix));
        });
        addList('explore', memberList('explore'));

        const xml = [
            '<?xml version="1.0" encoding="utf-8"?>',
            '<geogebra format="5.0" version="5.4.929.3" app="geometry" platform="w" id="'
                + 'ggb-export" xsi:noNamespaceSchemaLocation="https://www.geogebra.org/apps/xsd/ggb.xsd"'
                + ' xmlns="" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">',
            '<gui>', '\t<window width="' + W + '" height="' + H + '"/>', '</gui>',
            '<euclidianView>',
            '\t<viewNumber viewNo="1"/>',
            `\t<size width="${W}" height="${H}"/>`,
            `\t<coordSystem xZero="${fmt(xZero)}" yZero="${fmt(yZero)}" scale="${fmt(scale)}" yscale="${fmt(scale)}"/>`,
            '\t<evSettings axes="false" grid="false" gridIsBold="false" pointCapturing="3" rightAngleStyle="1" checkboxSize="26" gridType="3"/>',
            '\t<bgColor r="255" g="255" b="255"/>',
            '\t<axesColor r="28" g="28" b="31"/>',
            '\t<gridColor r="180" g="179" b="186"/>',
            '\t<lineStyle axes="1" grid="0"/>',
            '\t<axis id="0" show="false" label="" unitLabel="" tickStyle="1" showNumbers="true"/>',
            '\t<axis id="1" show="false" label="" unitLabel="" tickStyle="1" showNumbers="true"/>',
            '</euclidianView>',
            '<kernel>',
            '\t<continuous val="false"/>',
            '\t<usePathAndRegionParameters val="true"/>',
            '\t<decimals val="1"/>',
            '\t<angleUnit val="degree"/>',
            '\t<algebraStyle val="1" spreadsheet="0"/>',
            '\t<coordStyle val="0"/>',
            '</kernel>',
            '<tableview min="0" max="0" step="0"/>',
            '<construction title="" author="" date="">',
            ...body,
            ...expressions,
            '</construction>',
            '</geogebra>',
            '',
        ].join('\n');

        return {xml, skipped: [...skipped.values()]};
    };

    /* ===================== 对外接口 ===================== */

    const convertXml = gmtText => buildResult(gmtText).xml;

    /** 返回 .ggb 的 ArrayBuffer（detailed 时附带 skipped 与 xml），与 ggbImport.convert 对称 */
    const convert = (gmtText, detailed) => {
        const result = buildResult(gmtText);
        const buffer = zipStore([{name: 'geogebra.xml', text: result.xml}]);
        return detailed
            ? {buffer, blob: new Blob([buffer], {type: 'application/octet-stream'}),
                skipped: result.skipped, xml: result.xml}
            : buffer;
    };

    const skipMessage = result => {
        const english = typeof currentLang === 'function' && currentLang() === 'en';
        const separator = english ? ', ' : '、';
        const labels = result.skipped.slice(0, 6)
            .map(entry => (entry.id || String(entry)) + '（' + (entry.reason || '') + '）');
        const list = labels.join(separator) + (result.skipped.length > labels.length ? '…' : '');
        const template = typeof t === 'function' ? t('board.ggbExportSkipped')
            : '已导出，但 {n} 个对象未能转换：{list}';
        return template.replace('{n}', String(result.skipped.length)).replace('{list}', list);
    };

    /** 从 gmt 文本导出并下载 .ggb；有跳过对象时 toast 提示 */
    const download = (gmtText, filename) => {
        const result = convert(gmtText, true);
        const name = String(filename || 'custom-level.ggb').replace(/\.gmt$/i, '') + '.ggb';
        const url = URL.createObjectURL(result.blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
        if (result.skipped.length) {
            const message = skipMessage(result);
            if (typeof window.boardToast === 'function') window.boardToast(message);
            else console.warn('[ggb export]', message, result.skipped);
        }
        return result;
    };

    window.ggbExport = {
        convert,
        convertXml,
        download,
        skipMessage,
    };
})();
