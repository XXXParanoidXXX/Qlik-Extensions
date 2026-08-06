/**
 * Extensão de Gráfico de Gantt Customizado para Qlik Sense - Versão 52.0
 * Desenvolvido por: Jhuan
 * 
 * Novidades V52:
 * - Manutenção automática da folga de dias (lag) ao arrastar/editar atividades conectadas.
 * - Reformulação do modal de tutorial com espaçamento amplo, respiro visual e tipografia aprimorada.
 * - Conformidade mantida com diretrizes estritas de segurança (sem .html() em dados do Qlik, sanitização de tooltip, allowlist de CSS).
 */
define([
    "qlik",
    "jquery",
    "css!./style.css",
    "./properties",
    "./initialproperties"
], function (qlik, $, cssContent, props, initProps) {

    // Helper: Escape estrito de caracteres HTML
    function escapeHtml(str) {
        if (str === null || str === undefined) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    // Helper: Allowlist e Sanitização Rígida de Cores CSS
    function sanitizeColor(colorStr, defaultColor) {
        if (!colorStr || typeof colorStr !== 'string') return defaultColor;
        let trimmed = colorStr.trim();
        if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(trimmed)) return trimmed;
        if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*[\d\.]+\s*)?\)$/i.test(trimmed)) return trimmed;
        if (/^[a-zA-Z]{3,20}$/.test(trimmed)) return trimmed;
        return defaultColor;
    }

    // Helper: Validação e Restrição de Faixa Numérica
    function sanitizeNumber(val, defaultVal, minVal, maxVal) {
        let num = parseInt(val, 10);
        if (isNaN(num)) return defaultVal;
        minVal = minVal !== undefined ? minVal : 1;
        maxVal = maxVal !== undefined ? maxVal : 100;
        return Math.min(Math.max(num, minVal), maxVal);
    }

    // Helper: DOMPurify Nativo Simplificado para o Tooltip
    function safeSanitizeAndAppend(targetElement, htmlString) {
        targetElement.innerHTML = '';
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlString, 'text/html');
        const allowedTags = ['B', 'I', 'BR', 'SPAN', 'STRONG', 'EM'];
        const allowedAttributes = ['style'];

        function cleanNode(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                return document.createTextNode(node.textContent);
            }
            if (node.nodeType === Node.ELEMENT_NODE) {
                if (allowedTags.indexOf(node.tagName) !== -1) {
                    const cleanEl = document.createElement(node.tagName);
                    allowedAttributes.forEach(attr => {
                        if (node.hasAttribute(attr)) {
                            cleanEl.setAttribute(attr, node.getAttribute(attr));
                        }
                    });
                    node.childNodes.forEach(child => {
                        const cleanChild = cleanNode(child);
                        if (cleanChild) cleanEl.appendChild(cleanChild);
                    });
                    return cleanEl;
                } else {
                    const frag = document.createDocumentFragment();
                    node.childNodes.forEach(child => {
                        const cleanChild = cleanNode(child);
                        if (cleanChild) frag.appendChild(cleanChild);
                    });
                    return frag;
                }
            }
            return null;
        }

        doc.body.childNodes.forEach(child => {
            const cleanChild = cleanNode(child);
            if (cleanChild) targetElement.appendChild(cleanChild);
        });
    }

    return {
        definition: props,
        initialProperties: initProps,
        support: {
            snapshot: true,
            export: true,
            exportData: true
        },

        paint: function ($element, layout) {
            const self = this;
            const id = layout.qInfo.qId;
            const p = layout.props || {};
            
            const defaultDimColors = ['#1f4e78', '#2f75b5', '#5b9bd5', '#9bc2e6', '#d9e1f2'];
            const dimensionColors = [
                sanitizeColor(p.colorDim1, defaultDimColors[0]),
                sanitizeColor(p.colorDim2, defaultDimColors[1]),
                sanitizeColor(p.colorDim3, defaultDimColors[2]),
                sanitizeColor(p.colorDim4, defaultDimColors[3]),
                sanitizeColor(p.colorDim5, defaultDimColors[4])
            ];

            let totalRowsInServer = layout.qHyperCube.qSize.qcy;
            let currentLoadedRows = 0;
            layout.qHyperCube.qDataPages.forEach(function(page) {
                currentLoadedRows += page.qMatrix.length;
            });

            if (totalRowsInServer > currentLoadedRows) {
                let requestPage = [{
                    qTop: currentLoadedRows,
                    qLeft: 0,
                    qWidth: layout.qHyperCube.qSize.qcx,
                    qHeight: Math.min(1000, totalRowsInServer - currentLoadedRows)
                }];
                this.backendApi.getMoreData(requestPage).then(function () {
                    self.paint($element, layout);
                });
                return;
            }

            let qMatrix = [];
            layout.qHyperCube.qDataPages.forEach(function (page) {
                qMatrix = qMatrix.concat(page.qMatrix);
            });

            if (typeof $element.data('current-zoom') === 'undefined') $element.data('current-zoom', p.defaultZoom || 1);
            if (typeof $element.data('collapsed-nodes') === 'undefined') $element.data('collapsed-nodes', []);
            if (typeof $element.data('search-term') === 'undefined') $element.data('search-term', '');
            if (typeof $element.data('edited-tasks') === 'undefined') $element.data('edited-tasks', {});

            let editedTasksMap = $element.data('edited-tasks');

            function parseQlikDate(qNum, qText) {
                if (qNum && !isNaN(qNum)) return new Date((qNum - 25569) * 86400 * 1000 + (new Date().getTimezoneOffset() * 60000));
                return new Date(qText);
            }

            function parseCustomDate(val) {
                if (!val) return null;
                if (!isNaN(val)) return new Date((parseFloat(val) - 25569) * 86400 * 1000 + (new Date().getTimezoneOffset() * 60000));
                let parts = val.split('/');
                if (parts.length === 3) return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
                let d = new Date(val);
                return isNaN(d.getTime()) ? null : d;
            }

            function formatDateToInput(d) {
                if (!d || isNaN(d.getTime())) return "";
                let y = d.getFullYear();
                let m = String(d.getMonth() + 1).padStart(2, '0');
                let day = String(d.getDate()).padStart(2, '0');
                return `${y}-${m}-${day}`;
            }

            function getDaysBetween(d1, d2) {
                let dt1 = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate());
                let dt2 = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate());
                return Math.round((dt2 - dt1) / (1000 * 60 * 60 * 24));
            }

            function getTaskDuration(d1, d2) {
                return Math.max(getDaysBetween(d1, d2) + 1, 1);
            }

            function calculateExpectedProgress(startDate, endDate) {
                let today = new Date();
                today.setHours(0, 0, 0, 0);
                let start = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
                let end = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());

                if (today < start) return 0;
                if (today > end) return 100;

                let totalDuration = getTaskDuration(start, end);
                let elapsedDays = getTaskDuration(start, today);
                let pct = (elapsedDays / totalDuration) * 100;
                return Math.min(Math.max(pct, 0), 100);
            }

            function shiftOffWeekend(date, direction) {
                let d = new Date(date.getTime());
                while (d.getDay() === 0 || d.getDay() === 6) {
                    d.setDate(d.getDate() + (direction || 1));
                }
                return d;
            }

            const numDims = layout.qHyperCube.qDimensionInfo.length;

            /**
             * Mapeamento Inicial dos Dados
             */
            let leafItems = qMatrix.map((row, idx) => {
                let dims = [];
                let dimIndices = [];
                for (let i = 0; i < numDims; i++) {
                    dims.push((row[i] && row[i].qText) ? row[i].qText.trim() : "-");
                    dimIndices.push(row[i] ? row[i].qElemNumber : -1);
                }
                
                let realDepth = 0;
                for (let i = numDims - 1; i >= 0; i--) { 
                    if (dims[i] !== "" && dims[i] !== "-") { 
                        realDepth = i; 
                        break; 
                    } 
                }

                let exprColors = [];
                for (let i = 0; i < numDims; i++) {
                    let colColor = null;
                    if (row[i] && row[i].qAttrExps && row[i].qAttrExps.qValues && row[i].qAttrExps.qValues[0]) {
                        let txt = row[i].qAttrExps.qValues[0].qText;
                        if (txt && txt !== "-" && txt !== "null") colColor = sanitizeColor(txt.trim(), null);
                    }
                    exprColors.push(colColor);
                }

                let pathKey = dims.slice(0, realDepth + 1).join(" >> ");
                let localEdit = editedTasksMap[pathKey] || {};

                let hasRealProgress = !!(p.hasProgress && row[numDims+2] && row[numDims+2].qText !== undefined && row[numDims+2].qText !== "-" && row[numDims+2].qText !== "");
                
                let predecessorVal = localEdit.predecessor !== undefined ? localEdit.predecessor : ((row[numDims+3] && row[numDims+3].qText) ? row[numDims+3].qText.trim() : "");
                let typeVal = (row[numDims+4] && row[numDims+4].qText) ? row[numDims+4].qText.trim().toUpperCase() : "";

                if (predecessorVal !== "") {
                    if (typeVal !== "" && predecessorVal.indexOf(';') === -1) {
                        let krTokens = predecessorVal.split(',');
                        predecessorVal = krTokens.map(kr => kr.trim() + ';' + typeVal).join(',');
                    }
                }

                let originalStart = parseQlikDate(row[numDims].qNum, row[numDims].qText);
                let originalEnd = parseQlikDate(row[numDims+1].qNum, row[numDims+1].qText);

                let startDate = localEdit.start ? new Date(localEdit.start) : originalStart;
                let endDate = localEdit.end ? new Date(localEdit.end) : originalEnd;
                
                if (startDate && !isNaN(startDate.getTime()) && (!endDate || isNaN(endDate.getTime()))) {
                    endDate = new Date(startDate.getTime());
                }

                let progressVal = localEdit.progress !== undefined ? localEdit.progress : (hasRealProgress ? parseFloat(row[numDims+2].qNum) * 100 : 0);

                return {
                    idx: idx, dims: dims, dimIndices: dimIndices, realDepth: realDepth, name: dims[realDepth], pathKey: pathKey,
                    start: startDate, end: endDate,
                    originalStart: originalStart, originalEnd: originalEnd,
                    progress: progressVal,
                    hasRealProgress: hasRealProgress, exprColors: exprColors, predecessor: predecessorVal
                };
            }).filter(t => t.name !== "-" && t.start && !isNaN(t.start.getTime()) && t.end && !isNaN(t.end.getTime()));

            /**
             * Construção de Nós
             */
            let nodesMap = {}, orderedKeys = [];
            leafItems.forEach(leaf => {
                for (let d = 0; d <= leaf.realDepth; d++) {
                    let pathKey = leaf.dims.slice(0, d + 1).join(" >> ");
                    if (!nodesMap[pathKey]) {
                        nodesMap[pathKey] = { name: leaf.dims[d], depth: d, pathKey: pathKey, isParent: false, childKeys: [], leafReferences: [], dimIndex: leaf.dimIndices[d] };
                        orderedKeys.push(pathKey);
                    }
                    nodesMap[pathKey].leafReferences.push(leaf);
                    if (d > 0) {
                        let parentKey = leaf.dims.slice(0, d).join(" >> ");
                        if (nodesMap[parentKey]) {
                            nodesMap[parentKey].isParent = true;
                            if (nodesMap[parentKey].childKeys.indexOf(pathKey) === -1) nodesMap[parentKey].childKeys.push(pathKey);
                        }
                    }
                }
            });

            function naturalSortComparator(a, b) {
                return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
            }

            let rawTasks = [];
            function buildTree(pathKey) {
                let node = nodesMap[pathKey];
                let starts = node.leafReferences.map(l => l.start.getTime()).filter(n => !isNaN(n));
                let ends = node.leafReferences.map(l => l.end.getTime()).filter(n => !isNaN(n));
                let origStarts = node.leafReferences.map(l => l.originalStart ? l.originalStart.getTime() : NaN).filter(n => !isNaN(n));
                let origEnds = node.leafReferences.map(l => l.originalEnd ? l.originalEnd.getTime() : NaN).filter(n => !isNaN(n));

                let finalColor = node.leafReferences.find(l => l.exprColors[node.depth]) ? node.leafReferences.find(l => l.exprColors[node.depth]).exprColors[node.depth] : null;
                let parentHasRealProgress = node.leafReferences.some(l => l.hasRealProgress);

                let finalProgress = 0;
                if (node.isParent) {
                    if (parentHasRealProgress) {
                        let totalDaysWeight = 0;
                        let totalWeightedProgressSum = 0;
                        node.leafReferences.forEach(l => {
                            let duration = getTaskDuration(l.start, l.end);
                            totalDaysWeight += duration;
                            totalWeightedProgressSum += (l.progress * duration);
                        });
                        finalProgress = totalDaysWeight > 0 ? (totalWeightedProgressSum / totalDaysWeight) : 0;
                    }
                } else {
                    finalProgress = node.leafReferences[0] ? node.leafReferences[0].progress : 0;
                }

                let minStart = new Date(Math.min(...starts));
                let maxEnd = new Date(Math.max(...ends));
                let minOrigStart = origStarts.length ? new Date(Math.min(...origStarts)) : minStart;
                let maxOrigEnd = origEnds.length ? new Date(Math.max(...origEnds)) : maxEnd;

                let expProgress = calculateExpectedProgress(minStart, maxEnd);

                rawTasks.push({
                    name: node.name, depth: node.depth, pathKey: node.pathKey, isParent: node.isParent, dimIndex: node.dimIndex,
                    start: minStart, end: maxEnd,
                    originalStart: minOrigStart, originalEnd: maxOrigEnd,
                    progress: finalProgress,
                    expectedProgress: expProgress,
                    hasRealProgress: parentHasRealProgress, customColor: finalColor, visible: true, predecessor: node.leafReferences.map(l => l.predecessor).find(pr => pr !== "") || ""
                });

                node.childKeys.sort(naturalSortComparator);
                node.childKeys.forEach(buildTree);
            }

            let rootLevelKeys = orderedKeys.filter(k => nodesMap[k].depth === 0);
            rootLevelKeys.sort(naturalSortComparator);
            rootLevelKeys.forEach(buildTree);

            let taskLookup = {};
            rawTasks.forEach(t => { taskLookup[t.name.toLowerCase().trim()] = t; });

            /**
             * MANUTENÇÃO DA FOLGA (LAG) ENTRE TAREFAS CONECTADAS
             */
            function recalculateDependenciesWithLag() {
                for (let pass = 0; pass < 3; pass++) {
                    rawTasks.forEach(t => {
                        t.start = shiftOffWeekend(t.start, 1);
                        t.end = shiftOffWeekend(t.end, 1);

                        if (t.predecessor) {
                            let tokens = t.predecessor.split(',');
                            tokens.forEach(token => {
                                let parts = token.split(';');
                                let predString = parts[0].trim().toLowerCase();
                                let depType = (parts[1] || 'TI').trim().toUpperCase();

                                let predTask = taskLookup[predString] || rawTasks.find(tk => tk.name.toLowerCase().trim().startsWith(predString));
                                if (predTask) {
                                    let durationDays = getDaysBetween(t.start, t.end);

                                    // Cálculo do Lag (Folga em Dias) com base nos valores originais de projeto
                                    let lagDays = 0;
                                    if (depType === "TI") {
                                        lagDays = getDaysBetween(predTask.originalEnd, t.originalStart) - 1;
                                    } else if (depType === "II") {
                                        lagDays = getDaysBetween(predTask.originalStart, t.originalStart);
                                    } else if (depType === "TT") {
                                        lagDays = getDaysBetween(predTask.originalEnd, t.originalEnd);
                                    } else if (depType === "IT") {
                                        lagDays = getDaysBetween(predTask.originalStart, t.originalEnd) - 1;
                                    }

                                    if (depType === "TI") {
                                        let targetStart = new Date(predTask.end.getTime());
                                        targetStart.setDate(targetStart.getDate() + 1 + lagDays);
                                        targetStart = shiftOffWeekend(targetStart, 1);

                                        t.start = new Date(targetStart.getTime());
                                        t.end = new Date(t.start.getTime());
                                        t.end.setDate(t.end.getDate() + durationDays);
                                        t.end = shiftOffWeekend(t.end, 1);
                                    } else if (depType === "II") {
                                        let targetStart = new Date(predTask.start.getTime());
                                        targetStart.setDate(targetStart.getDate() + lagDays);
                                        targetStart = shiftOffWeekend(targetStart, 1);

                                        t.start = new Date(targetStart.getTime());
                                        t.end = new Date(t.start.getTime());
                                        t.end.setDate(t.end.getDate() + durationDays);
                                        t.end = shiftOffWeekend(t.end, 1);
                                    } else if (depType === "TT") {
                                        let targetEnd = new Date(predTask.end.getTime());
                                        targetEnd.setDate(targetEnd.getDate() + lagDays);
                                        targetEnd = shiftOffWeekend(targetEnd, 1);

                                        t.end = new Date(targetEnd.getTime());
                                        t.start = new Date(t.end.getTime());
                                        t.start.setDate(t.start.getDate() - durationDays);
                                        t.start = shiftOffWeekend(t.start, -1);
                                    } else if (depType === "IT") {
                                        let targetEnd = new Date(predTask.start.getTime());
                                        targetEnd.setDate(targetEnd.getDate() + 1 + lagDays);
                                        targetEnd = shiftOffWeekend(targetEnd, 1);

                                        t.end = new Date(targetEnd.getTime());
                                        t.start = new Date(t.end.getTime());
                                        t.start.setDate(t.start.getDate() - durationDays);
                                        t.start = shiftOffWeekend(t.start, -1);
                                    }
                                }
                            });
                        }
                    });
                }
            }

            function rollupParentDates() {
                if (!rawTasks || rawTasks.length === 0) return;
                let maxDepth = Math.max(...rawTasks.map(t => t.depth));
                for (let d = maxDepth - 1; d >= 0; d--) {
                    let parentTasks = rawTasks.filter(t => t.depth === d && t.isParent);
                    parentTasks.forEach(parent => {
                        let children = rawTasks.filter(t => t.pathKey.startsWith(parent.pathKey + " >> "));
                        if (children.length > 0) {
                            let validStarts = children.map(c => c.start ? c.start.getTime() : NaN).filter(n => !isNaN(n));
                            let validEnds = children.map(c => c.end ? c.end.getTime() : NaN).filter(n => !isNaN(n));
                            if (validStarts.length > 0) parent.start = new Date(Math.min(...validStarts));
                            if (validEnds.length > 0) parent.end = new Date(Math.max(...validEnds));
                            parent.expectedProgress = calculateExpectedProgress(parent.start, parent.end);
                        }
                    });
                }
            }

            recalculateDependenciesWithLag();
            rollupParentDates();

            let minDate = parseCustomDate(p.customMinDate);
            let maxDate = parseCustomDate(p.customMaxDate);

            if (!minDate) {
                let validStarts = rawTasks.map(t => t.start ? t.start.getTime() : NaN).filter(n => !isNaN(n));
                let computedMin = validStarts.length ? Math.min(...validStarts) : new Date().getTime();
                minDate = new Date(new Date(computedMin).getFullYear(), 0, 1);
            }
            if (!maxDate) {
                let validEnds = rawTasks.map(t => t.end ? t.end.getTime() : NaN).filter(n => !isNaN(n));
                let computedMax = validEnds.length ? Math.max(...validEnds) : new Date().getTime();
                maxDate = new Date(new Date(computedMax).getFullYear() + 1, 11, 31);
            }

            /**
             * Renderização Principal
             */
            function renderGantt() {
                const zoom = $element.data('current-zoom');
                const searchTerm = ($element.data('search-term') || '').toLowerCase().trim();
                let collapsedNodes = $element.data('collapsed-nodes') || [];

                let basePxPerDay = [0.45, 1.3, 6.0, 45.0][zoom - 1];
                let totalDays = Math.ceil(getDaysBetween(minDate, maxDate)) || 1;

                let rightPanelWidth = $element.find('.gantt-v51-right-panel').width() || ($element.width() - 440);
                if (rightPanelWidth > 0 && (totalDays * basePxPerDay) < rightPanelWidth) {
                    basePxPerDay = rightPanelWidth / totalDays;
                }
                const pxPerDay = basePxPerDay;
                const totalWidth = totalDays * pxPerDay;

                if (searchTerm !== '') {
                    let searchMatches = {};
                    rawTasks.forEach(t => { if (t.name.toLowerCase().indexOf(searchTerm) !== -1) searchMatches[t.pathKey] = true; });
                    rawTasks.forEach(t => {
                        let isMatch = false;
                        for (let matchedKey in searchMatches) {
                            if (t.pathKey === matchedKey || t.pathKey.indexOf(matchedKey + " >> ") === 0 || matchedKey.indexOf(t.pathKey + " >> ") === 0) {
                                isMatch = true; break;
                            }
                        }
                        t.matchesSearch = isMatch;
                    });
                } else {
                    rawTasks.forEach(t => t.matchesSearch = true);
                }

                let currentHiddenDepth = 99;
                rawTasks.forEach(t => {
                    if (!t.matchesSearch) {
                        t.visible = false;
                    } else {
                        if (t.depth >= currentHiddenDepth) t.visible = false;
                        else {
                            t.visible = true;
                            currentHiddenDepth = (t.isParent && collapsedNodes.indexOf(t.pathKey) !== -1) ? t.depth + 1 : 99;
                        }
                    }
                });

                let tasks = rawTasks.filter(t => t.visible);
                let topHeaders = [], bottomHeaders = [], curr = new Date(minDate);
                
                while (curr <= maxDate) {
                    let y = curr.getFullYear(), m = curr.getMonth(), q = Math.floor(m / 3) + 1;
                    let topLabel = zoom === 4 ? curr.toLocaleString('pt-BR', { month: 'long' }).toUpperCase() + " / " + y : y.toString();
                    if (!topHeaders.length || topHeaders[topHeaders.length - 1].label !== topLabel) topHeaders.push({ label: topLabel, days: 0 });
                    topHeaders[topHeaders.length - 1].days++;
                    let bLabel = zoom === 4 ? curr.getDate() + " " + curr.toLocaleString('pt-BR', { month: 'short' }).substring(0,3).toUpperCase() : (zoom === 1 ? "T" + q : curr.toLocaleString('pt-BR', { month: 'short' }).toUpperCase());
                    let bKey = zoom === 4 ? y + "_" + m + "_" + curr.getDate() : (zoom === 1 ? y + "_Q" + q : y + "_" + m);
                    
                    let isWk = (curr.getDay() === 0 || curr.getDay() === 6);

                    if (!bottomHeaders.length || bottomHeaders[bottomHeaders.length - 1].key !== bKey) {
                        bottomHeaders.push({ label: bLabel, key: bKey, days: 0, isWeekend: isWk });
                    }
                    bottomHeaders[bottomHeaders.length - 1].days++;
                    curr.setDate(curr.getDate() + 1);
                }

                const fontSizeTasks = sanitizeNumber(p.fontSizeTasks, 12, 8, 30);
                const expColor = sanitizeColor(p.colorExpected, "#ffeb3b");
                const expWidth = sanitizeNumber(p.widthExpected, 2, 1, 10);
                const expStyle = p.styleExpected === "solid" ? "solid" : (p.styleExpected === "dotted" ? "dotted" : "dashed");
                const isEditable = p.enableEditing !== false;
                const showResetButton = p.showResetButton !== false;

                const colorTI = sanitizeColor(p.colorTI, "#ff5722");
                const colorII = sanitizeColor(p.colorII, "#33ff57");
                const colorTT = sanitizeColor(p.colorTT, "#3357ff");
                const colorIT = sanitizeColor(p.colorIT, "#f3ff33");

                // Esqueleto do Modal do Tutorial Reformulado com amplos espaçamentos
                let staticSkeleton = `
                    <div class="gantt-v51-container" id="gantt-${id}">
                        <div class="gantt-v51-toolbar" id="toolbar-${id}" ${p.showToolbar === false ? 'style="display: none !important;"' : ''}></div>
                        <div class="gantt-v51-grid-wrapper">
                            <div class="gantt-v51-left-panel">
                                <div class="gantt-v51-corner">Estrutura de Linhas / Descrição</div>
                                <div class="gantt-v51-left-body" id="l-body-${id}"></div>
                            </div>
                            <div class="gantt-v51-right-panel">
                                <div class="gantt-v51-header-container" id="r-head-${id}">
                                    <div id="r-head-content-${id}" style="width: ${totalWidth}px; position: relative;">
                                        <div class="gantt-v51-header-row" id="h-top-${id}" style="height: 30px; line-height: 30px;"></div>
                                        <div class="gantt-v51-header-row" id="h-bot-${id}" style="height: 30px; line-height: 30px;"></div>
                                    </div>
                                </div>
                                <div class="gantt-v51-right-body" id="r-body-${id}">
                                    <div class="gantt-v51-timeline-wrapper" style="width: ${totalWidth}px;">
                                        <div class="gantt-v51-global-grid-container" id="g-grid-${id}" style="width:${totalWidth}px;"></div>
                                        <div id="today-line-container-${id}"></div>
                                        <div id="chart-rows-container-${id}"></div>
                                        <svg style="position:absolute; top:0; left:0; width:${totalWidth}px; height:100%; pointer-events:none; z-index:4;" id="svg-dep-${id}">
                                            <defs>
                                                <marker id="arrow-head-TI-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${colorTI}" />
                                                </marker>
                                                <marker id="arrow-head-II-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${colorII}" />
                                                </marker>
                                                <marker id="arrow-head-TT-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${colorTT}" />
                                                </marker>
                                                <marker id="arrow-head-IT-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${colorIT}" />
                                                </marker>
                                            </defs>
                                            <g id="svg-paths-${id}"></g>
                                        </svg>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="gantt-v51-tooltip" id="tt-${id}"></div>
                        <div id="modals-container-${id}">
                            <!-- Modal do Tutorial com Espaçamento Amplo -->
                            <div class="gantt-v51-tutorial-overlay" id="tut-panel-${id}" style="display: none;">
                                <div class="gantt-v51-tutorial-modal" style="max-width: 820px; padding: 32px; border-radius: 14px; font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; box-shadow: 0 20px 45px rgba(0,0,0,0.25); background: #ffffff;">
                                    
                                    <div class="gantt-v51-tutorial-header" style="display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #f1f5f9; padding-bottom: 20px; margin-bottom: 28px;">
                                        <div style="display: flex; align-items: center; gap: 12px;">
                                            <span style="font-size: 26px;">📊</span>
                                            <h2 style="margin: 0; font-size: 21px; font-weight: 700; color: #0f172a; letter-spacing: -0.3px;">Guia de Estruturação do Gráfico de Gantt (V52)</h2>
                                        </div>
                                        <button id="btn-close-tut-${id}" class="gantt-v51-tutorial-close" style="background: transparent; border: none; font-size: 26px; color: #94a3b8; cursor: pointer; line-height: 1; transition: color 0.2s;" onmouseover="this.style.color='#0f172a'" onmouseout="this.style.color='#94a3b8'">&times;</button>
                                    </div>

                                    <div style="max-height: 68vh; overflow-y: auto; padding-right: 12px;">
                                        
                                        <!-- Bloco 1: Dimensões -->
                                        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 20px; margin-bottom: 24px;">
                                            <h3 style="margin-top: 0; margin-bottom: 12px; font-size: 15px; font-weight: 600; color: #1e293b; display: flex; align-items: center; gap: 10px;">
                                                <span style="background: #2563eb; color: #fff; width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700;">1</span>
                                                Configuração de Dimensões (Hierarquia)
                                            </h3>
                                            <p style="margin: 0 0 16px 0; font-size: 13.5px; color: #475569; line-height: 1.6;">
                                                Insira de <b>1 a 5 dimensões</b> em ordem estrita de ramificação. O sistema consolida as ramificações em árvore automaticamente:
                                            </p>
                                            <div style="display: flex; gap: 10px; flex-wrap: wrap; align-items: center; background: #ffffff; padding: 12px 16px; border-radius: 8px; border: 1px dashed #cbd5e1;">
                                                <span style="background: #e0f2fe; color: #0369a1; padding: 5px 12px; border-radius: 6px; font-size: 12px; font-weight: 600;">Nível 1 Macro</span>
                                                <span style="color: #cbd5e1; font-size: 12px;">➔</span>
                                                <span style="background: #f0fdf4; color: #15803d; padding: 5px 12px; border-radius: 6px; font-size: 12px; font-weight: 600;">Nível 2 Sub-Ajuste</span>
                                                <span style="color: #cbd5e1; font-size: 12px;">➔</span>
                                                <span style="background: #fef3c7; color: #b45309; padding: 5px 12px; border-radius: 6px; font-size: 12px; font-weight: 600;">Nível 3 Operacional</span>
                                            </div>
                                        </div>

                                        <!-- Bloco 2: Edição Interativa -->
                                        <div style="margin-bottom: 28px;">
                                            <h3 style="margin-top: 0; margin-bottom: 14px; font-size: 15px; font-weight: 600; color: #1e293b; display: flex; align-items: center; gap: 10px;">
                                                <span style="background: #2563eb; color: #fff; width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700;">2</span>
                                                Edição Dinâmica Interativa
                                            </h3>
                                            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px;">
                                                <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                                                    <div style="font-size: 13.5px; font-weight: 600; color: #0f172a; margin-bottom: 6px;">🖐️ Arrastar Barras</div>
                                                    <span style="font-size: 12px; color: #64748b; line-height: 1.5; display: block;">Clique e arraste o corpo da barra para deslocar as datas mantendo folgas de dependência.</span>
                                                </div>
                                                <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                                                    <div style="font-size: 13.5px; font-weight: 600; color: #0f172a; margin-bottom: 6px;">📐 Redimensionar Duração</div>
                                                    <span style="font-size: 12px; color: #64748b; line-height: 1.5; display: block;">Arraste as alças laterais para alterar a data inicial ou o prazo final.</span>
                                                </div>
                                                <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; box-shadow: 0 2px 4px rgba(0,0,0,0.02);">
                                                    <div style="font-size: 13.5px; font-weight: 600; color: #0f172a; margin-bottom: 6px;">⚡ Duplo Clique Rápido</div>
                                                    <span style="font-size: 12px; color: #64748b; line-height: 1.5; display: block;">Dê duplo clique na barra ou linha para abrir o modal de alteração direta.</span>
                                                </div>
                                            </div>
                                        </div>

                                        <!-- Bloco 3: Medidas e Tabela -->
                                        <div>
                                            <h3 style="margin-top: 0; margin-bottom: 14px; font-size: 15px; font-weight: 600; color: #1e293b; display: flex; align-items: center; gap: 10px;">
                                                <span style="background: #2563eb; color: #fff; width: 24px; height: 24px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700;">3</span>
                                                Configuração de Medidas
                                            </h3>
                                            <table style="width: 100%; border-collapse: separate; border-spacing: 0; border: 1px solid #e2e8f0; border-radius: 10px; overflow: hidden; font-size: 12.5px;">
                                                <thead>
                                                    <tr style="background: #f8fafc; text-align: left; color: #334155;">
                                                        <th style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">Posição</th>
                                                        <th style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">Mapeamento Necessário</th>
                                                        <th style="padding: 12px 14px; border-bottom: 1px solid #e2e8f0; font-weight: 600;">Formato Esperado</th>
                                                    </tr>
                                                </thead>
                                                <tbody style="color: #475569;">
                                                    <tr style="border-bottom: 1px solid #f1f5f9;">
                                                        <td style="padding: 12px 14px; font-weight: 600; color: #0f172a;">Medida 1</td>
                                                        <td style="padding: 12px 14px;">Data de Início da Atividade</td>
                                                        <td style="padding: 12px 14px;"><code style="background: #f1f5f9; padding: 3px 6px; border-radius: 4px; color: #0f172a; font-size: 11.5px;">Data Qlik</code> / <code style="background: #f1f5f9; padding: 3px 6px; border-radius: 4px; color: #0f172a; font-size: 11.5px;">DD/MM/AAAA</code></td>
                                                    </tr>
                                                    <tr style="border-bottom: 1px solid #f1f5f9; background-color: #fafafa;">
                                                        <td style="padding: 12px 14px; font-weight: 600; color: #0f172a;">Medida 2</td>
                                                        <td style="padding: 12px 14px;">Data de Término / Prazo Final</td>
                                                        <td style="padding: 12px 14px;"><code style="background: #e2e8f0; padding: 3px 6px; border-radius: 4px; color: #0f172a; font-size: 11.5px;">Data Qlik</code> / <code style="background: #e2e8f0; padding: 3px 6px; border-radius: 4px; color: #0f172a; font-size: 11.5px;">DD/MM/AAAA</code></td>
                                                    </tr>
                                                    <tr style="border-bottom: 1px solid #f1f5f9;">
                                                        <td style="padding: 12px 14px; font-weight: 600; color: #0f172a;">Medida 3</td>
                                                        <td style="padding: 12px 14px;">Percentual de Execução Real</td>
                                                        <td style="padding: 12px 14px;"><span style="color: #2563eb; font-weight: 500;">Valor decimal entre 0 e 1</span> (Ex: <code style="background: #f1f5f9; padding: 2px 5px; border-radius: 4px;">0.75</code> = 75%)</td>
                                                    </tr>
                                                    <tr style="border-bottom: 1px solid #f1f5f9; background-color: #fafafa;">
                                                        <td style="padding: 12px 14px; font-weight: 600; color: #0f172a;">Medida 4</td>
                                                        <td style="padding: 12px 14px;">Código do KR / Predecessora</td>
                                                        <td style="padding: 12px 14px;">Texto (Ex: <code style="background: #e2e8f0; padding: 2px 5px; border-radius: 4px;">1.1.1.1</code> ou <code style="background: #e2e8f0; padding: 2px 5px; border-radius: 4px;">1.1.1.1;TI</code>)</td>
                                                    </tr>
                                                    <tr>
                                                        <td style="padding: 12px 14px; font-weight: 600; color: #0f172a;">Medida 5</td>
                                                        <td style="padding: 12px 14px;">Tipo de Precedência (Opcional)</td>
                                                        <td style="padding: 12px 14px;">Texto com o vínculo: <code style="background: #fee2e2; color: #dc2626; padding: 2px 6px; border-radius: 4px; font-weight: 600;">TI</code>, <code style="background: #dcfce7; color: #16a34a; padding: 2px 6px; border-radius: 4px; font-weight: 600;">II</code>, <code style="background: #dbeafe; color: #2563eb; padding: 2px 6px; border-radius: 4px; font-weight: 600;">TT</code> ou <code style="background: #fef9c3; color: #ca8a04; padding: 2px 6px; border-radius: 4px; font-weight: 600;">IT</code></td>
                                                    </tr>
                                                </tbody>
                                            </table>
                                        </div>

                                    </div>
                                </div>
                            </div>

                            <!-- Modal de Edição -->
                            <div class="gantt-v51-edit-overlay" id="edit-panel-${id}" style="display: none;">
                                <div class="gantt-v51-edit-modal">
                                    <div class="gantt-v51-edit-header">
                                        <h2>Editar Atividade / Cronograma</h2>
                                        <button id="btn-close-edit-${id}" class="gantt-v51-edit-close">&times;</button>
                                    </div>
                                    <div class="gantt-v51-edit-body">
                                        <input type="hidden" id="edit-task-key-${id}" value="" />
                                        <div class="gantt-v51-form-group">
                                            <label>Nome da Tarefa:</label>
                                            <input type="text" id="edit-task-name-${id}" disabled style="background:#e9ecef;" />
                                        </div>
                                        <div style="display: flex; gap: 15px;">
                                            <div class="gantt-v51-form-group" style="flex:1;">
                                                <label>Data de Início:</label>
                                                <input type="date" id="edit-task-start-${id}" />
                                            </div>
                                            <div class="gantt-v51-form-group" style="flex:1;">
                                                <label>Data de Término:</label>
                                                <input type="date" id="edit-task-end-${id}" />
                                            </div>
                                        </div>
                                        <div style="display: flex; gap: 15px;">
                                            <div class="gantt-v51-form-group" style="flex:1;">
                                                <label>Execução Real (%):</label>
                                                <input type="number" min="0" max="100" step="1" id="edit-task-progress-${id}" />
                                            </div>
                                            <div class="gantt-v51-form-group" style="flex:1;">
                                                <label>Dependência / Predecessora:</label>
                                                <input type="text" id="edit-task-pred-${id}" placeholder="Ex: 1.1.1.1;TI" />
                                            </div>
                                        </div>
                                    </div>
                                    <div class="gantt-v51-edit-footer">
                                        <button id="btn-cancel-edit-${id}" class="gantt-v51-btn-secondary">Cancelar</button>
                                        <button id="btn-save-edit-${id}" class="gantt-v51-btn-primary">Salvar Alterações</button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>`;
                
                $element.html(staticSkeleton);

                // Injeção dos Elementos via DOM/jQuery Seguro
                let $toolbar = $element.find(`#toolbar-${id}`);
                $toolbar.append($('<button>').attr('id', `btn-out-${id}`).text('Zoom Out (-)'));
                $toolbar.append($('<button>').attr('id', `btn-in-${id}`).text('Zoom In (+)'));
                $toolbar.append($('<button>').attr('id', `btn-exp-${id}`).text('Expandir Tudo'));
                $toolbar.append($('<button>').attr('id', `btn-col-${id}`).text('Recolher Tudo'));
                
                if (p.showTutorialButton !== false) {
                    $toolbar.append($('<button>').attr('id', `btn-tut-${id}`).addClass('gantt-v51-btn-tutorial').text('Como Montar / Tutorial 📖'));
                }

                if (isEditable && showResetButton) {
                    $toolbar.append($('<button>').attr('id', `btn-res-${id}`).addClass('gantt-v51-btn-reset').text('Resetar Alterações ↺'));
                }

                $toolbar.append($('<a>').attr({
                    'id': `btn-blob-export-${id}`,
                    'href': '#',
                    'download': 'Gantt_Visao_Completa_3GP.html'
                }).css({
                    'padding': '6px 14px', 'background': '#28a745', 'color': '#fff', 'border': '1px solid #218838', 'border-radius': '4px', 'font-weight': '600', 'font-size': '11px', 'text-decoration': 'none', 'display': 'inline-flex', 'align-items': 'center'
                }).text('Imprimir / Exportar Visão Completa 🖨️'));

                let $searchWrapper = $('<div>').addClass('gantt-v51-search-wrapper');
                let $searchInput = $('<input>').attr({'type': 'text', 'id': `search-in-${id}`, 'class': 'gantt-v51-search-input', 'placeholder': 'Buscar tarefa...'}).val($element.data('search-term') || '');
                let $searchBtn = $('<button>').attr({'id': `search-btn-${id}`, 'class': 'gantt-v51-search-btn', 'title': 'Buscar'}).text('🔍');
                $searchWrapper.append($searchInput, $searchBtn);
                $toolbar.append($searchWrapper);

                let $hTop = $element.find(`#h-top-${id}`);
                topHeaders.forEach(h => {
                    $hTop.append($('<div>').addClass('gantt-v51-header-cell').css('width', (h.days * pxPerDay) + 'px').text(h.label));
                });
                let $hBot = $element.find(`#h-bot-${id}`);
                bottomHeaders.forEach(h => {
                    $hBot.append($('<div>').addClass('gantt-v51-header-cell').css('width', (h.days * pxPerDay) + 'px').text(h.label));
                });

                let $gGrid = $element.find(`#g-grid-${id}`);
                let currentLeft = 0;
                bottomHeaders.forEach((h, hIdx) => {
                    let cellWidth = h.days * pxPerDay;
                    let bgCol = (zoom === 4) ? (h.isWeekend ? '#cbd5e1' : '#ffffff') : (hIdx % 2 === 0 ? '#ffffff' : '#f7f7f7');
                    $gGrid.append($('<div>').addClass('gantt-v51-grid-block').css({'left': currentLeft + 'px', 'width': cellWidth + 'px', 'background-color': bgCol}));
                    currentLeft += cellWidth;
                });

                const today = new Date();
                if (today >= minDate && today <= maxDate) {
                    const todayLeft = getDaysBetween(minDate, today) * pxPerDay;
                    let todayCss = {'left': todayLeft + 'px'};
                    if (p.dashTodayLine) { todayCss['border-left'] = '2px dashed #d9534f'; }
                    else { todayCss['width'] = '2px'; todayCss['background-color'] = '#d9534f'; }
                    $element.find(`#today-line-container-${id}`).append($('<div>').addClass('gantt-v51-today-line').css(todayCss));
                }

                let leftBodyArr = [], rightBodyArr = [];
                tasks.forEach((t, idx) => {
                    let isCollapsed = collapsedNodes.indexOf(t.pathKey) !== -1;
                    let $lRow = $('<div>').addClass(`gantt-v51-task-row ${idx % 2 ? 'odd' : ''}`)
                        .css({'padding-left': (t.depth * 18 + 10) + 'px', 'font-size': fontSizeTasks + 'px'})
                        .attr({'data-idx': idx, 'data-depth': t.depth, 'data-dimidx': t.dimIndex});
                    let $arrow = $('<span>').addClass('gantt-v51-arrow').attr('data-key', t.pathKey).text(t.isParent ? (isCollapsed ? "►" : "▼") : "");
                    let $nameText = $('<span>').css('font-weight', t.isParent ? '600' : '400').text(t.name);
                    $lRow.append($arrow, $nameText);
                    leftBodyArr.push($lRow);

                    const startPos = getDaysBetween(minDate, t.start) * pxPerDay;
                    const bWidth = Math.max(getDaysBetween(t.start, t.end) * pxPerDay, 4);
                    const bColor = sanitizeColor(t.customColor, dimensionColors[t.depth] || '#777');
                    
                    let showExpected = p.showExpectedLine !== false;
                    let expPct = Math.min(Math.max(t.expectedProgress || 0, 0), 100);
                    let expPosCalc = `calc(${expPct}% + ${(1 - (expPct / 100)) * expWidth}px)`;

                    let $rRow = $('<div>').addClass(`gantt-v51-chart-row ${idx % 2 ? 'odd' : ''}`);
                    let $bar = $('<div>').addClass(`gantt-v51-bar ${t.isParent ? 'gantt-v51-bar-parent' : ''} ${isEditable && !t.isParent ? 'is-editable' : ''}`)
                        .attr({'data-idx': idx, 'data-depth': t.depth, 'data-dimidx': t.dimIndex})
                        .css({'left': startPos + 'px', 'width': bWidth + 'px', 'background-color': bColor});

                    if (isEditable && !t.isParent) {
                        $bar.append($('<div>').addClass('gantt-v51-bar-handle gantt-v51-bar-handle-left').attr('title', 'Arrastar para alterar Início'));
                    }
                    if (t.isParent) {
                        $bar.append($('<div>').addClass('gantt-v51-parent-tip-left').css({'border-top-color': bColor, 'border-left-color': bColor}));
                        $bar.append($('<div>').addClass('gantt-v51-parent-tip-right').css({'border-top-color': bColor, 'border-right-color': bColor}));
                    }
                    if (t.hasRealProgress) {
                        $bar.append($('<div>').addClass('gantt-v51-progress').css('width', t.progress + '%'));
                    }
                    if (showExpected) {
                        $bar.append($('<div>').addClass('gantt-v51-expected-line').css({'left': expPosCalc, 'border-left': `${expWidth}px ${expStyle} ${expColor}`}).attr('title', `Deveria estar em: ${expPct.toFixed(1)}%`));
                    }
                    if (t.hasRealProgress) {
                        $bar.append($('<span>').addClass('gantt-v51-bar-text').text(`${t.progress.toFixed(0)}%`));
                    }
                    if (isEditable && !t.isParent) {
                        $bar.append($('<div>').addClass('gantt-v51-bar-handle gantt-v51-bar-handle-right').attr('title', 'Arrastar para alterar Término'));
                    }

                    $rRow.append($bar);
                    rightBodyArr.push($rRow);
                });
                
                $element.find(`#l-body-${id}`).append(leftBodyArr);
                $element.find(`#chart-rows-container-${id}`).append(rightBodyArr);

                function drawDependencies(rowYPositions) {
                    let taskIndexMap = {};
                    tasks.forEach((t, i) => {
                        let nameLower = t.name.toLowerCase().trim();
                        taskIndexMap[nameLower] = i;
                        let firstWord = nameLower.split(/\s+/)[0];
                        if (firstWord && firstWord.length > 1) { taskIndexMap[firstWord] = i; }
                    });

                    let $svgPaths = $element.find(`#svg-paths-${id}`);
                    $svgPaths.empty();
                    const svgNS = "http://www.w3.org/2000/svg";

                    tasks.forEach((t, idxB) => {
                        if (t.predecessor) {
                            let depTokens = t.predecessor.split(',');

                            depTokens.forEach(token => {
                                let parts = token.split(';');
                                let predString = parts[0].trim().toLowerCase();
                                let depType = (parts[1] || 'TI').trim().toUpperCase();

                                if (predString) {
                                    let idxA = taskIndexMap[predString] !== undefined ? taskIndexMap[predString] : tasks.findIndex(tk => tk.name.toLowerCase().trim().startsWith(predString));
                                    
                                    if (idxA !== -1 && idxA !== undefined && rowYPositions[idxA] !== undefined && rowYPositions[idxB] !== undefined) {
                                        let tA = tasks[idxA];
                                        let startPosA = getDaysBetween(minDate, tA.start) * pxPerDay;
                                        let bWidthA = Math.max(getDaysBetween(tA.start, tA.end) * pxPerDay, 4);
                                        let endXA = startPosA + bWidthA;
                                        let yA = rowYPositions[idxA];

                                        let startPosB = getDaysBetween(minDate, t.start) * pxPerDay;
                                        let bWidthB = Math.max(getDaysBetween(t.start, t.end) * pxPerDay, 4);
                                        let endXB = startPosB + bWidthB;
                                        let yB = rowYPositions[idxB];
                                        
                                        let strokeColor = colorTI, strokeWidth = 2, strokeDash = "";

                                        if (depType === "II") {
                                            strokeColor = colorII;
                                            strokeWidth = sanitizeNumber(p.widthII, 2, 1, 10);
                                            strokeDash = p.styleII === "dashed" ? "5,5" : "";
                                        } else if (depType === "TT") {
                                            strokeColor = colorTT;
                                            strokeWidth = sanitizeNumber(p.widthTT, 2, 1, 10);
                                            strokeDash = p.styleTT === "dashed" ? "5,5" : "";
                                        } else if (depType === "IT") {
                                            strokeColor = colorIT;
                                            strokeWidth = sanitizeNumber(p.widthIT, 2, 1, 10);
                                            strokeDash = p.styleIT === "dashed" ? "5,5" : "";
                                        } else {
                                            strokeColor = colorTI;
                                            strokeWidth = sanitizeNumber(p.widthTI, 2, 1, 10);
                                            strokeDash = p.styleTI === "dashed" ? "5,5" : "";
                                        }

                                        let origX = endXA, destX = startPosB;
                                        if (depType === "II") { origX = startPosA; destX = startPosB; }
                                        else if (depType === "TT") { origX = endXA; destX = endXB; }
                                        else if (depType === "IT") { origX = startPosA; destX = endXB; }

                                        let pathD = "";
                                        if (destX >= origX + 10) {
                                            let midX = origX + (destX - origX) / 2;
                                            pathD = `M ${origX} ${yA} L ${midX} ${yA} L ${midX} ${yB} L ${destX} ${yB}`;
                                        } else {
                                            let escapeX = origX + 12;
                                            if (depType === "II" || depType === "IT") escapeX = origX - 12;
                                            let backX = destX - 12;
                                            if (depType === "TT" || depType === "IT") backX = destX + 12;
                                            let midY = yA + (yB - yA) / 2;
                                            pathD = `M ${origX} ${yA} L ${escapeX} ${yA} L ${escapeX} ${midY} L ${backX} ${midY} L ${backX} ${yB} L ${destX} ${yB}`;
                                        }

                                        let pathNode = document.createElementNS(svgNS, "path");
                                        pathNode.setAttribute("d", pathD);
                                        pathNode.setAttribute("fill", "none");
                                        pathNode.setAttribute("stroke", strokeColor);
                                        pathNode.setAttribute("stroke-width", strokeWidth);
                                        if (strokeDash) pathNode.setAttribute("stroke-dasharray", strokeDash);
                                        pathNode.setAttribute("marker-end", `url(#arrow-head-${depType}-${id})`);
                                        pathNode.setAttribute("opacity", "0.85");
                                        
                                        $svgPaths.append(pathNode);
                                    }
                                }
                            });
                        }
                    });
                }

                function sync() {
                    const lRows = $element.find(`.gantt-v51-task-row`), rRows = $element.find(`.gantt-v51-chart-row`);
                    let h = 0;
                    let rowYPositions = [];
                    
                    lRows.each(function(i) {
                        let rh = $(this).outerHeight();
                        $(rRows[i]).css('height', rh + 'px');
                        rowYPositions[i] = h + (rh / 2);
                        h += rh;
                    });
                    
                    const vh = Math.max(h, $element.find(`#r-body-${id}`).height() || 0);
                    $element.find('.gantt-v51-timeline-wrapper, .gantt-v51-global-grid-container, .gantt-v51-today-line, #svg-dep-' + id).css('height', vh + 'px');
                    
                    drawDependencies(rowYPositions);
                }
                sync();

                function openEditModal(task) {
                    if (!isEditable || task.isParent) return;
                    $element.find(`#edit-task-key-${id}`).val(task.pathKey);
                    $element.find(`#edit-task-name-${id}`).val(task.name);
                    $element.find(`#edit-task-start-${id}`).val(formatDateToInput(task.start));
                    $element.find(`#edit-task-end-${id}`).val(formatDateToInput(task.end));
                    $element.find(`#edit-task-progress-${id}`).val(Math.round(task.progress));
                    $element.find(`#edit-task-pred-${id}`).val(task.predecessor || '');
                    $element.find(`#edit-panel-${id}`).fadeIn(150);
                }

                $element.find('.gantt-v51-bar, .gantt-v51-task-row').on('dblclick', function(e) {
                    e.stopPropagation();
                    let idx = $(this).data('idx');
                    if (idx !== undefined && tasks[idx]) {
                        openEditModal(tasks[idx]);
                    }
                });

                $element.find(`#btn-close-edit-${id}, #btn-cancel-edit-${id}`).on('click', function() {
                    $element.find(`#edit-panel-${id}`).fadeOut(100);
                });

                $element.find(`#btn-save-edit-${id}`).on('click', function() {
                    let key = $element.find(`#edit-task-key-${id}`).val();
                    let sVal = $element.find(`#edit-task-start-${id}`).val();
                    let eVal = $element.find(`#edit-task-end-${id}`).val();
                    let pVal = parseFloat($element.find(`#edit-task-progress-${id}`).val());
                    let predVal = String($element.find(`#edit-task-pred-${id}`).val() || '').trim();

                    if (key && sVal && eVal) {
                        let partsS = sVal.split('-'), partsE = eVal.split('-');
                        let newStart = new Date(parseInt(partsS[0]), parseInt(partsS[1]) - 1, parseInt(partsS[2]));
                        let newEnd = new Date(parseInt(partsE[0]), parseInt(partsE[1]) - 1, parseInt(partsE[2]));

                        if (newStart <= newEnd) {
                            editedTasksMap[key] = editedTasksMap[key] || {};
                            editedTasksMap[key].start = newStart;
                            editedTasksMap[key].end = newEnd;
                            editedTasksMap[key].progress = isNaN(pVal) ? 0 : Math.min(Math.max(pVal, 0), 100);
                            editedTasksMap[key].predecessor = predVal;

                            $element.data('edited-tasks', editedTasksMap);
                            $element.find(`#edit-panel-${id}`).fadeOut(100);
                            self.paint($element, layout);
                        } else {
                            alert("A data inicial não pode ser posterior à data final.");
                        }
                    }
                });

                if (isEditable) {
                    $element.find('.gantt-v51-bar').on('mousedown', function(e) {
                        if ($(e.target).hasClass('gantt-v51-expected-line')) return;
                        
                        let barElem = $(this);
                        let idx = barElem.data('idx');
                        let task = tasks[idx];
                        if (!task || task.isParent) return;

                        e.preventDefault();
                        e.stopPropagation();

                        let isHandleLeft = $(e.target).hasClass('gantt-v51-bar-handle-left');
                        let isHandleRight = $(e.target).hasClass('gantt-v51-bar-handle-right');
                        let isMove = !isHandleLeft && !isHandleRight;

                        let startX = e.clientX;
                        let initialStart = new Date(task.start.getTime());
                        let initialEnd = new Date(task.end.getTime());

                        $(document).on('mousemove.ganttDrag', function(moveEvt) {
                            let deltaX = moveEvt.clientX - startX;
                            let deltaDays = Math.round(deltaX / pxPerDay);

                            if (deltaDays !== 0) {
                                editedTasksMap[task.pathKey] = editedTasksMap[task.pathKey] || {};

                                if (isMove) {
                                    let nStart = new Date(initialStart.getTime());
                                    nStart.setDate(nStart.getDate() + deltaDays);
                                    let nEnd = new Date(initialEnd.getTime());
                                    nEnd.setDate(nEnd.getDate() + deltaDays);

                                    editedTasksMap[task.pathKey].start = nStart;
                                    editedTasksMap[task.pathKey].end = nEnd;
                                } else if (isHandleLeft) {
                                    let nStart = new Date(initialStart.getTime());
                                    nStart.setDate(nStart.getDate() + deltaDays);
                                    if (nStart <= task.end) {
                                        editedTasksMap[task.pathKey].start = nStart;
                                    }
                                } else if (isHandleRight) {
                                    let nEnd = new Date(initialEnd.getTime());
                                    nEnd.setDate(nEnd.getDate() + deltaDays);
                                    if (nEnd >= task.start) {
                                        editedTasksMap[task.pathKey].end = nEnd;
                                    }
                                }
                                $element.data('edited-tasks', editedTasksMap);
                                self.paint($element, layout);
                            }
                        });

                        $(document).on('mouseup.ganttDrag', function() {
                            $(document).off('mousemove.ganttDrag mouseup.ganttDrag');
                        });
                    });
                }

                const triggerSearch = () => {
                    const searchInput = document.getElementById(`search-in-${id}`);
                    const val = searchInput ? searchInput.value : '';
                    $element.data('search-term', val);
                    renderGantt();
                };
                
                if(document.getElementById(`search-btn-${id}`)) document.getElementById(`search-btn-${id}`).onclick = triggerSearch;
                if(document.getElementById(`search-in-${id}`)) {
                    document.getElementById(`search-in-${id}`).onkeydown = (e) => { if (e.key === "Enter") triggerSearch(); };
                }

                $element.find(`#r-body-${id}`).off('wheel.ganttZoom').on('wheel.ganttZoom', function (e) {
                    if (e.ctrlKey) {
                        e.preventDefault();
                        let currentZoom = $element.data('current-zoom') || 1;
                        if (e.originalEvent.deltaY < 0) {
                            if (currentZoom < 4) { $element.data('current-zoom', currentZoom + 1); renderGantt(); }
                        } else {
                            if (currentZoom > 1) { $element.data('current-zoom', currentZoom - 1); renderGantt(); }
                        }
                    }
                });

                $element.find('.gantt-v51-task-row').on('click', function(e) {
                    if ($(e.target).hasClass('gantt-v51-arrow')) return;
                    const dimIdx = parseInt($(this).attr('data-dimidx'));
                    const depth = parseInt($(this).attr('data-depth'));
                    if (dimIdx !== -1 && !isNaN(dimIdx)) { self.selectValues(depth, [dimIdx], true); }
                });

                const rb = document.getElementById(`r-body-${id}`), rh = document.getElementById(`r-head-${id}`), lb = document.getElementById(`l-body-${id}`);
                if (rb && rh && lb) {
                    rb.onscroll = () => { rh.scrollLeft = rb.scrollLeft; lb.scrollTop = rb.scrollTop; };
                }

                $element.find('.gantt-v51-arrow').on('click', function() {
                    let key = $(this).data('key'); if (!key) return;
                    let c = $element.data('collapsed-nodes');
                    let i = c.indexOf(key); if (i === -1) c.push(key); else c.splice(i, 1);
                    $element.data('collapsed-nodes', c); renderGantt();
                });

                if (p.enableTooltip) {
                    const tt = document.getElementById(`tt-${id}`);
                    $element.find('.gantt-v51-bar').on('mousemove', function(e) {
                        const t = tasks[$(this).data('idx')];
                        if (!t) return;
                        
                        let textPredecessors = "";
                        if (t.predecessor && t.predecessor.trim() !== "") {
                            textPredecessors = escapeHtml(t.predecessor.toUpperCase());
                        }

                        let template = p.tooltipTemplate || "";
                        let rawHtmlContent = template
                            .replace(/\{\{name\}\}/g, escapeHtml(t.name))
                            .replace(/\{\{start\}\}/g, escapeHtml(t.start.toLocaleDateString('pt-BR')))
                            .replace(/\{\{end\}\}/g, escapeHtml(t.end.toLocaleDateString('pt-BR')))
                            .replace(/\{\{progress\}\}/g, t.hasRealProgress ? escapeHtml(t.progress.toFixed(1) + "%") : "0%")
                            .replace(/\{\{expected\}\}/g, escapeHtml(t.expectedProgress.toFixed(1) + "%"));
                        
                        if (textPredecessors) {
                            rawHtmlContent += `<br/><span style="color:#a5f3fc;"><b>Dependência:</b> ${textPredecessors}</span>`;
                        }

                        safeSanitizeAndAppend(tt, rawHtmlContent);

                        tt.style.display = 'block'; 
                        tt.style.left = (e.clientX + 15) + 'px'; 
                        tt.style.top = (e.clientY + 15) + 'px';
                    }).on('mouseout', () => {
                        if (tt) tt.style.display = 'none';
                    });
                }

                if (document.getElementById(`btn-in-${id}`)) {
                    document.getElementById(`btn-in-${id}`).onclick = () => { if ($element.data('current-zoom') < 4) { $element.data('current-zoom', $element.data('current-zoom') + 1); renderGantt(); } };
                }
                if (document.getElementById(`btn-out-${id}`)) {
                    document.getElementById(`btn-out-${id}`).onclick = () => { if ($element.data('current-zoom') > 1) { $element.data('current-zoom', $element.data('current-zoom') - 1); renderGantt(); } };
                }
                if (document.getElementById(`btn-exp-${id}`)) {
                    document.getElementById(`btn-exp-${id}`).onclick = () => { $element.data('collapsed-nodes', []); renderGantt(); };
                }
                if (document.getElementById(`btn-col-${id}`)) {
                    document.getElementById(`btn-col-${id}`).onclick = () => {
                        let allParents = rawTasks.filter(t => t.isParent).map(t => t.pathKey);
                        $element.data('collapsed-nodes', allParents);
                        renderGantt();
                    };
                }
                if (document.getElementById(`btn-res-${id}`)) {
                    document.getElementById(`btn-res-${id}`).onclick = () => {
                        $element.data('edited-tasks', {});
                        self.paint($element, layout);
                    };
                }
                
                if (document.getElementById(`btn-tut-${id}`)) {
                    document.getElementById(`btn-tut-${id}`).onclick = () => { $element.find(`#tut-panel-${id}`).fadeIn(150); };
                }
                if (document.getElementById(`btn-close-tut-${id}`)) {
                    document.getElementById(`btn-close-tut-${id}`).onclick = () => { $element.find(`#tut-panel-${id}`).fadeOut(100); };
                }

                if (document.getElementById(`btn-blob-export-${id}`)) {
                    let gridWrapperClone = $element.find('.gantt-v51-grid-wrapper').clone();
                    
                    gridWrapperClone.find('.gantt-v51-left-body').css({ 'overflow-y': 'visible', 'max-height': 'none' });
                    gridWrapperClone.find('.gantt-v51-right-body').css({ 'overflow': 'visible', 'max-height': 'none' });
                    gridWrapperClone.find('.gantt-v51-timeline-wrapper').css({ 'width': totalWidth + 'px', 'overflow': 'visible' });
                    gridWrapperClone.find('.gantt-v51-right-panel').css({ 'width': totalWidth + 'px', 'overflow': 'visible' });
                    gridWrapperClone.find('.gantt-v51-header-container').css({ 'width': totalWidth + 'px', 'overflow': 'visible' });
                    gridWrapperClone.css({ 'overflow': 'visible', 'height': 'auto', 'width': 'max-content' });

                    let exportStyles = `
                    <style>
                        body { font-family: 'Segoe UI', Arial, sans-serif; margin: 20px; background: #ffffff; color: #333; overflow: auto; }
                        .gantt-v51-grid-wrapper { display: flex; border: 1px solid #ccc; width: max-content; }
                        .gantt-v51-left-panel { width: 440px; min-width: 440px; max-width: 440px; border-right: 2px solid #ccc; background: #fff; display: flex; flex-direction: column; }
                        .gantt-v51-corner { height: 60px; background: #f1f1f1; border-bottom: 2px solid #ccc; padding: 0 15px; font-weight: bold; display: flex; align-items: center; font-size: 13px; }
                        .gantt-v51-left-body { background: #fff; }
                        .gantt-v51-task-row { min-height: 38px; border-bottom: 1px solid #e5e5e5; display: flex; align-items: center; padding: 6px 15px 6px 0; box-sizing: border-box; }
                        .gantt-v51-task-row.odd { background-color: rgba(0, 0, 0, 0.015); }
                        .gantt-v51-arrow { display: inline-block; width: 14px; margin-right: 5px; text-align: center; font-size: 10px; color: #444; }
                        .gantt-v51-right-panel { display: flex; flex-direction: column; position: relative; }
                        .gantt-v51-header-container { height: 60px; background: #f1f1f1; border-bottom: 2px solid #ccc; }
                        .gantt-v51-header-row { display: flex; }
                        .gantt-v51-header-cell { border-right: 1px solid #cdcdcd; border-bottom: 1px solid #cdcdcd; text-align: center; box-sizing: border-box; font-size: 11px; color: #444; font-weight: 600; background: #f8f9fa; height: 30px; line-height: 30px; }
                        .gantt-v51-right-body { position: relative; }
                        .gantt-v51-timeline-wrapper { position: relative; }
                        .gantt-v51-global-grid-container { position: absolute; top: 0; left: 0; height: 100%; }
                        .gantt-v51-grid-block { position: absolute; top: 0; bottom: 0; height: 100%; border-right: 1px solid #e9e9e9; box-sizing: border-box; }
                        .gantt-v51-chart-row { min-height: 38px; border-bottom: 1px solid #e5e5e5; position: relative; box-sizing: border-box; display: flex; align-items: center; }
                        .gantt-v51-chart-row.odd { background-color: rgba(0, 0, 0, 0.015); }
                        .gantt-v51-bar { position: absolute; height: 22px; border-radius: 4px; display: flex; align-items: center; color: white; font-size: 10px; box-sizing: border-box; }
                        .gantt-v51-progress { height: 100%; background-color: rgba(0, 0, 0, 0.25); border-radius: 4px 0 0 4px; }
                        .gantt-v51-expected-line { position: absolute; top: 0; bottom: 0; width: 0; z-index: 6; }
                        .gantt-v51-bar-text { position: absolute; left: 8px; font-weight: bold; text-shadow: 0 1px 2px rgba(0,0,0,0.7); white-space: nowrap; }
                        .gantt-v51-today-line { position: absolute; top: 0; bottom: 0; width: 2px; background-color: #d9534f; }
                        @media print {
                            body { margin: 0; padding: 0; }
                            .gantt-v51-grid-wrapper { border: none; }
                            .gantt-v51-task-row, .gantt-v51-chart-row { page-break-inside: avoid !important; break-inside: avoid !important; }
                        }
                    </style>
                    `;

                    let fullStandaloneHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Gantt 3GP - Relatório Completo</title>${exportStyles}</head><body><h2 style="color:#1f4e78; margin-top:0;">Cronograma de Atividades Integrado</h2>${gridWrapperClone.prop('outerHTML')}</body></html>`;
                    
                    let exportBlob = new Blob([fullStandaloneHtml], { type: 'text/html;charset=utf-8;' });
                    let exportBlobUrl = URL.createObjectURL(exportBlob);
                    
                    document.getElementById(`btn-blob-export-${id}`).href = exportBlobUrl;
                }
            }

            renderGantt();
        }
    };
});