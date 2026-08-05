/**
 * Extensão de Gráfico de Gantt Customizado para Qlik Sense - Versão 48.0
 * Desenvolvido por: Jhuan
 * 
 * Funcionalidades V48:
 * - Correção de renderização da Linha Esperada em 0% e 100% utilizando ajuste dinâmico de calc().
 * - Seção dedicada de propriedades para customizar a Linha de Progresso Esperado (Exibição, Cor, Espessura e Estilo).
 * - Recálculo ponderado de progresso físico acumulado por duração das sub-tarefas.
 * - Motor cronológico e renderização de conectores dinâmicos via SVG para dependências TI, II, TT, IT.
 * - Suporte a 1-5 dimensões hierárquicas e suporte completo a paginação do HyperCube.
 */
define([
    "qlik",
    "jquery",
    "css!./style.css",
    "./properties",
    "./initialproperties"
], function (qlik, $, cssContent, props, initProps) {

    return {
        definition: props,
        initialProperties: initProps,
        support: {
            snapshot: true,
            export: true,
            exportData: true
        },
        /**
         * Método Principal de Renderização (paint) do Qlik Sense
         */
        paint: function ($element, layout) {
            const self = this;
            const id = layout.qInfo.qId;
            const p = layout.props || {};
            
            // Cores das dimensões carregadas das propriedades
            const dimensionColors = [
                p.colorDim1 || '#1f4e78', 
                p.colorDim2 || '#2f75b5', 
                p.colorDim3 || '#5b9bd5', 
                p.colorDim4 || '#9bc2e6', 
                p.colorDim5 || '#d9e1f2'
            ];

            // Padrão de paginação do Qlik para carregar mais de 1000 linhas se necessário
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

            // Unificação de todas as matrizes de dados carregadas do HyperCube
            let qMatrix = [];
            layout.qHyperCube.qDataPages.forEach(function (page) {
                qMatrix = qMatrix.concat(page.qMatrix);
            });

            // Inicialização do estado de Zoom, Nós Recolhidos e Busca
            if (typeof $element.data('current-zoom') === 'undefined') $element.data('current-zoom', p.defaultZoom || 1);
            if (typeof $element.data('collapsed-nodes') === 'undefined') $element.data('collapsed-nodes', []);
            if (typeof $element.data('search-term') === 'undefined') $element.data('search-term', '');

            // Converte número serial de data do Qlik ou string para objeto Date do JavaScript
            function parseQlikDate(qNum, qText) {
                if (qNum && !isNaN(qNum)) return new Date((qNum - 25569) * 86400 * 1000 + (new Date().getTimezoneOffset() * 60000));
                return new Date(qText);
            }

            // Converte formatos customizados de texto (DD/MM/AAAA) para objeto Date
            function parseCustomDate(val) {
                if (!val) return null;
                if (!isNaN(val)) return new Date((parseFloat(val) - 25569) * 86400 * 1000 + (new Date().getTimezoneOffset() * 60000));
                let parts = val.split('/');
                if (parts.length === 3) return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
                let d = new Date(val);
                return isNaN(d.getTime()) ? null : d;
            }

            // Calcula o total de dias absolutos entre duas datas
            function getDaysBetween(d1, d2) {
                let dt1 = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate());
                let dt2 = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate());
                return Math.round((dt2 - dt1) / (1000 * 60 * 60 * 24));
            }

            // Calcula a duração em dias corridos de uma tarefa (inclusiva)
            function getTaskDuration(d1, d2) {
                return Math.max(getDaysBetween(d1, d2) + 1, 1);
            }

            // Calcula a porcentagem teórica que a atividade deveria estar concluída na data de hoje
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

            // Desloca datas que caem no fim de semana para o próximo dia útil
            function shiftOffWeekend(date, direction) {
                let d = new Date(date.getTime());
                while (d.getDay() === 0 || d.getDay() === 6) {
                    d.setDate(d.getDate() + (direction || 1));
                }
                return d;
            }

            const numDims = layout.qHyperCube.qDimensionInfo.length;

            /**
             * ETAPA 1: Mapeamento e Tratamento das Linhas de Dados do Qlik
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

                // Captura expressões de cores definidas por dimensão
                let exprColors = [];
                for (let i = 0; i < numDims; i++) {
                    let colColor = null;
                    if (row[i] && row[i].qAttrExps && row[i].qAttrExps.qValues && row[i].qAttrExps.qValues[0]) {
                        let txt = row[i].qAttrExps.qValues[0].qText;
                        if (txt && txt !== "-" && txt !== "null") colColor = txt.trim();
                    }
                    exprColors.push(colColor);
                }

                let hasRealProgress = !!(p.hasProgress && row[numDims+2] && row[numDims+2].qText !== undefined && row[numDims+2].qText !== "-" && row[numDims+2].qText !== "");
                
                // Mapeia o campo de predecessora / dependência (Medida 4 e Medida 5 se aplicável)
                let predecessorVal = (row[numDims+3] && row[numDims+3].qText) ? row[numDims+3].qText.trim() : "";
                let typeVal = (row[numDims+4] && row[numDims+4].qText) ? row[numDims+4].qText.trim().toUpperCase() : "";

                if (predecessorVal !== "") {
                    if (typeVal !== "" && predecessorVal.indexOf(';') === -1) {
                        let krTokens = predecessorVal.split(',');
                        predecessorVal = krTokens.map(kr => kr.trim() + ';' + typeVal).join(',');
                    }
                }

                let startDate = parseQlikDate(row[numDims].qNum, row[numDims].qText);
                let endDate = parseQlikDate(row[numDims+1].qNum, row[numDims+1].qText);
                
                if (startDate && !isNaN(startDate.getTime()) && (!endDate || isNaN(endDate.getTime()))) {
                    endDate = new Date(startDate.getTime());
                }

                return {
                    idx: idx, dims: dims, dimIndices: dimIndices, realDepth: realDepth, name: dims[realDepth],
                    start: startDate, end: endDate,
                    progress: hasRealProgress ? parseFloat(row[numDims+2].qNum) * 100 : 0,
                    hasRealProgress: hasRealProgress, exprColors: exprColors, predecessor: predecessorVal
                };
            }).filter(t => t.name !== "-" && t.start && !isNaN(t.start.getTime()) && t.end && !isNaN(t.end.getTime()));

            /**
             * ETAPA 2: Construção da Árvore de Nós e Hierarquias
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
                let finalColor = node.leafReferences.find(l => l.exprColors[node.depth]) ? node.leafReferences.find(l => l.exprColors[node.depth]).exprColors[node.depth] : null;
                let parentHasRealProgress = node.leafReferences.some(l => l.hasRealProgress);
                let predText = node.leafReferences.map(l => l.predecessor).find(pr => pr !== "") || "";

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
                let expProgress = calculateExpectedProgress(minStart, maxEnd);

                rawTasks.push({
                    name: node.name, depth: node.depth, pathKey: node.pathKey, isParent: node.isParent, dimIndex: node.dimIndex,
                    start: minStart, end: maxEnd,
                    progress: finalProgress,
                    expectedProgress: expProgress,
                    hasRealProgress: parentHasRealProgress, customColor: finalColor, visible: true, predecessor: predText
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
             * ETAPA 3: Motor Cronológico e Recálculo de Datas por Dependências
             */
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

                                if (depType === "TI") {
                                    let targetStart = new Date(predTask.end.getTime());
                                    targetStart.setDate(targetStart.getDate() + 1);
                                    targetStart = shiftOffWeekend(targetStart, 1);

                                    if (t.start < targetStart) {
                                        t.start = new Date(targetStart.getTime());
                                        t.end = new Date(t.start.getTime());
                                        t.end.setDate(t.end.getDate() + durationDays);
                                        t.end = shiftOffWeekend(t.end, 1);
                                    }
                                } else if (depType === "II") {
                                    let targetStart = shiftOffWeekend(predTask.start, 1);

                                    if (t.start < targetStart) {
                                        t.start = new Date(targetStart.getTime());
                                        t.end = new Date(t.start.getTime());
                                        t.end.setDate(t.end.getDate() + durationDays);
                                        t.end = shiftOffWeekend(t.end, 1);
                                    }
                                } else if (depType === "TT") {
                                    let targetEnd = shiftOffWeekend(predTask.end, 1);

                                    if (t.end < targetEnd) {
                                        t.end = new Date(targetEnd.getTime());
                                        t.start = new Date(t.end.getTime());
                                        t.start.setDate(t.start.getDate() - durationDays);
                                        t.start = shiftOffWeekend(t.start, -1);
                                    }
                                } else if (depType === "IT") {
                                    let targetEnd = new Date(predTask.start.getTime());
                                    targetEnd.setDate(targetEnd.getDate() + 1);
                                    targetEnd = shiftOffWeekend(targetEnd, 1);

                                    if (t.end < targetEnd) {
                                        t.end = new Date(targetEnd.getTime());
                                        t.start = new Date(t.end.getTime());
                                        t.start.setDate(t.start.getDate() - durationDays);
                                        t.start = shiftOffWeekend(t.start, -1);
                                    }
                                }
                            }
                        });
                    }
                });
            }

            // Definição dos Limites de Datas Inicial e Final da Visualização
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
             * ETAPA 4: Função de Renderização do HTML do Gantt e Gráficos
             */
            function renderGantt() {
                const zoom = $element.data('current-zoom');
                const searchTerm = ($element.data('search-term') || '').toLowerCase().trim();
                let collapsedNodes = $element.data('collapsed-nodes') || [];

                let basePxPerDay = [0.45, 1.3, 6.0, 45.0][zoom - 1];
                let totalDays = Math.ceil(getDaysBetween(minDate, maxDate)) || 1;

                let rightPanelWidth = $element.find('.gantt-v44-right-panel').width() || ($element.width() - 440);
                if (rightPanelWidth > 0 && (totalDays * basePxPerDay) < rightPanelWidth) {
                    basePxPerDay = rightPanelWidth / totalDays;
                }
                const pxPerDay = basePxPerDay;
                const totalWidth = totalDays * pxPerDay;

                // Filtragem por busca textual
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

                // Aplicação da colapsabilidade da árvore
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
                
                // Construção das Células do Cabeçalho de Datas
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

                let toolbarStyle = p.showToolbar === false ? 'style="display: none !important;"' : '';
                let tutorialBtnStyle = p.showTutorialButton === true ? '' : 'style="display: none !important;"';

                // Montagem do HTML Base
                let html = `
                    <div class="gantt-v44-container" id="gantt-${id}">
                        <div class="gantt-v44-toolbar" ${toolbarStyle}>
                            <button id="btn-out-${id}">Zoom Out (-)</button>
                            <button id="btn-in-${id}">Zoom In (+)</button>
                            <button id="btn-exp-${id}">Expandir Tudo</button>
                            <button id="btn-col-${id}">Recolher Tudo</button>
                            <button id="btn-tut-${id}" class="gantt-v44-btn-tutorial" ${tutorialBtnStyle}>Como Montar / Tutorial 📖</button>
                            <a id="btn-blob-export-${id}" style="padding: 6px 14px; background: #28a745; color: #fff; border: 1px solid #218838; border-radius: 4px; font-weight: 600; font-size: 11px; text-decoration: none; display: inline-flex; align-items: center;" href="#" download="Gantt_Visao_Completa_3GP.html">Imprimir / Exportar Visão Completa 🖨️</a>
                            <div class="gantt-v44-search-wrapper">
                                <input type="text" id="search-in-${id}" class="gantt-v44-search-input" placeholder="Buscar tarefa..." value="${$element.data('search-term') || ''}" />
                                <button id="search-btn-${id}" class="gantt-v44-search-btn" title="Buscar">🔍</button>
                            </div>
                        </div>
                        <div class="gantt-v44-grid-wrapper">
                            <div class="gantt-v44-left-panel">
                                <div class="gantt-v44-corner">Estrutura de Linhas / Descrição</div>
                                <div class="gantt-v44-left-body" id="l-body-${id}">
                `;

                // Renderização das Linhas no Painel Esquerdo
                tasks.forEach((t, idx) => {
                    let isCollapsed = collapsedNodes.indexOf(t.pathKey) !== -1;
                    let safePathKey = t.pathKey.replace(/"/g, '&quot;');
                    html += `<div class="gantt-v44-task-row ${idx % 2 ? 'odd' : ''}" style="padding-left: ${t.depth * 18 + 10}px; font-size: ${p.fontSizeTasks || 12}px;" data-depth="${t.depth}" data-dimidx="${t.dimIndex}">
                                <span class="gantt-v44-arrow" data-key="${safePathKey}">${t.isParent ? (isCollapsed ? "►" : "▼") : ""}</span>
                                <span style="font-weight: ${t.isParent ? '600' : '400'}">${t.name}</span>
                             </div>`;
                });

                html += `</div></div><div class="gantt-v44-right-panel">
                            <div class="gantt-v44-header-container" id="r-head-${id}">
                                <div style="width: ${totalWidth}px; position: relative;">
                                    <div class="gantt-v44-header-row" style="height: 30px; line-height: 30px;">
                                        ${topHeaders.map(h => `<div class="gantt-v44-header-cell" style="width:${h.days * pxPerDay}px;">${h.label}</div>`).join('')}
                                    </div>
                                    <div class="gantt-v44-header-row" style="height: 30px; line-height: 30px;">
                                        ${bottomHeaders.map(h => `<div class="gantt-v44-header-cell" style="width:${h.days * pxPerDay}px;">${h.label}</div>`).join('')}
                                    </div>
                                </div>
                            </div>
                            <div class="gantt-v44-right-body" id="r-body-${id}">
                                <div class="gantt-v44-timeline-wrapper" style="width: ${totalWidth}px;">
                                    <div class="gantt-v44-global-grid-container" style="width:${totalWidth}px;">
                                        ${(function() {
                                            let currentLeft = 0;
                                            return bottomHeaders.map((h, hIdx) => {
                                                let cellWidth = h.days * pxPerDay;
                                                let bgCol = (zoom === 4) ? (h.isWeekend ? '#cbd5e1' : '#ffffff') : (hIdx % 2 === 0 ? '#ffffff' : '#f7f7f7');
                                                let blockHtml = `<div class="gantt-v44-grid-block" style="left:${currentLeft}px; width:${cellWidth}px; background-color:${bgCol};"></div>`;
                                                currentLeft += cellWidth; return blockHtml;
                                            }).join('');
                                        })()}
                                    </div>
                `;

                // Linha Indicadora de Hoje
                const today = new Date();
                if (today >= minDate && today <= maxDate) {
                    const todayLeft = getDaysBetween(minDate, today) * pxPerDay;
                    html += `<div class="gantt-v44-today-line" style="left: ${todayLeft}px; ${p.dashTodayLine ? 'border-left: 2px dashed #d9534f;' : 'width: 2px; background-color: #d9534f;'}"></div>`;
                }

                // Estilos para a Linha de Progresso Esperado (V48 Fix)
                let expColor = p.colorExpected || "#ffeb3b";
                let expWidth = (p.widthExpected !== undefined && p.widthExpected !== null) ? p.widthExpected : 2;
                let expStyle = p.styleExpected === "solid" ? "solid" : (p.styleExpected === "dotted" ? "dotted" : "dashed");

                // Renderização das Barras de Tarefas
                tasks.forEach((t, idx) => {
                    const startPos = getDaysBetween(minDate, t.start) * pxPerDay;
                    const bWidth = Math.max(getDaysBetween(t.start, t.end) * pxPerDay, 4);
                    const bColor = t.customColor || dimensionColors[t.depth] || '#777';
                    
                    let showExpected = p.showExpectedLine !== false;
                    let expPct = Math.min(Math.max(t.expectedProgress || 0, 0), 100);

                    // Cálculo preciso para manter a linha visível entre 0% e 100% sem ser cortada por overflow
                    let expPosCalc = `calc(${expPct}% + ${(1 - (expPct / 100)) * expWidth}px)`;

                    html += `
                        <div class="gantt-v44-chart-row ${idx % 2 ? 'odd' : ''}">
                            <div class="gantt-v44-bar ${t.isParent ? 'gantt-v44-bar-parent' : ''}" data-idx="${idx}" data-depth="${t.depth}" data-dimidx="${t.dimIndex}" style="left:${startPos}px; width:${bWidth}px; background-color:${bColor};">
                                ${t.isParent ? `<div class="gantt-v44-parent-tip-left" style="border-top-color:${bColor}; border-left-color:${bColor};"></div><div class="gantt-v44-parent-tip-right" style="border-top-color:${bColor}; border-right-color:${bColor};"></div>` : ''}
                                ${t.hasRealProgress ? `<div class="gantt-v44-progress" style="width:${t.progress}%"></div>` : ''}
                                ${showExpected ? `<div class="gantt-v44-expected-line" style="left:${expPosCalc}; border-left: ${expWidth}px ${expStyle} ${expColor};" title="Deveria estar em: ${expPct.toFixed(1)}%"></div>` : ''}
                                ${t.hasRealProgress ? `<span class="gantt-v44-bar-text">${t.progress.toFixed(0)}%</span>` : ''}
                            </div>
                        </div>`;
                });

                // Definição dos Marcadores das Setas SVG de Dependência
                html += `<svg style="position:absolute; top:0; left:0; width:${totalWidth}px; height:100%; pointer-events:none; z-index:4;" id="svg-dep-${id}">
                            <defs>
                                <marker id="arrow-head-TI-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${p.colorTI || "#ff5722"}" />
                                </marker>
                                <marker id="arrow-head-II-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${p.colorII || "#33ff57"}" />
                                </marker>
                                <marker id="arrow-head-TT-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${p.colorTT || "#3357ff"}" />
                                </marker>
                                <marker id="arrow-head-IT-${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                                    <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="${p.colorIT || "#f3ff33"}" />
                                </marker>
                            </defs>
                            <g id="svg-paths-${id}"></g>
                        </svg>`;

                html += `</div></div></div></div>
                    <div class="gantt-v44-tooltip" id="tt-${id}"></div>
                    
                    <!-- Modal do Tutorial de Estruturação -->
                    <div class="gantt-v44-tutorial-overlay" id="tut-panel-${id}" style="display: none;">
                        <div class="gantt-v44-tutorial-modal">
                            <div class="gantt-v44-tutorial-header">
                                <h2>Guia de Estruturação do Gráfico de Gantt (V48)</h2>
                                <button id="btn-close-tut-${id}" class="gantt-v44-tutorial-close">&times;</button>
                            </div>
                            <div class="gantt-v44-tutorial-body">
                                <h3>1. Configuração de Dimensões (Hierarquia)</h3>
                                <p>Insira de 1 a 5 dimensões em ordem estrita de ramificação (Ex: Nível 1 Macro, Nível 2 Sub-Ajuste, Nível 3 Operacional).</p>
                                
                                <h3>2. Configuração de Medidas</h3>
                                <table class="gantt-v44-tutorial-table">
                                    <thead>
                                        <tr>
                                            <th>Posição</th>
                                            <th>Mapeamento Necessário</th>
                                            <th>Formato Esperado</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td><b>Medida 1</b></td>
                                            <td>Data de Início da Atividade</td>
                                            <td>Data padrão do Qlik ou formato DD/MM/AAAA</td>
                                        </tr>
                                        <tr>
                                            <td><b>Medida 2</b></td>
                                            <td>Data de Término / Prazo Final</td>
                                            <td>Data padrão do Qlik ou formato DD/MM/AAAA</td>
                                        </tr>
                                        <tr>
                                            <td><b>Medida 3</b></td>
                                            <td>Percentual de Execução Real</td>
                                            <td>Valor numérico decimal entre 0 e 1 (Ex: 0.75 = 75%)</td>
                                        </tr>
                                        <tr>
                                            <td><b>Medida 4</b></td>
                                            <td>Código do KR / Predecessora</td>
                                            <td>Texto com código do KR dependente (Ex: <code>1.1.1.1</code> ou <code>1.1.1.1;TI</code>)</td>
                                        </tr>
                                        <tr>
                                            <td><b>Medida 5</b></td>
                                            <td>Tipo de Precedência (Opcional)</td>
                                            <td>Texto com o tipo do vínculo: <code>TI</code>, <code>II</code>, <code>TT</code> ou <code>IT</code></td>
                                        </tr>
                                    </tbody>
                                </table>

                                <h3>3. Regras de Tipos de Dependência</h3>
                                <ul>
                                    <li><b>TI (Término para Início):</b> A linha atual iniciará após o término da predecessora + 1 dia útil.</li>
                                    <li><b>II (Início para Início):</b> A linha atual alinhará seu ponto inicial de start com a predecessora.</li>
                                    <li><b>TT (Término para Término):</b> O encerramento da linha atual fica travado ao encerramento da predecessora.</li>
                                    <li><b>IT (Início para Término):</b> O término da linha atual depende do início da atividade referenciada.</li>
                                </ul>

                                <h3>4. Indicador do Percentual Esperado (Devido)</h3>
                                <p>A linha vertical interna na barra indica onde a atividade já deveria estar concluída em relação à data atual (Hoje). Na seção <b>"Configurações da Linha Esperada (%)"</b> das propriedades, você pode alterar sua visualização, cor, espessura e estilo (sólida, tracejada ou pontilhada).</p>
                            </div>
                        </div>
                    </div>
                </div>`;
                
                $element.html(html);

                /**
                 * Desenha Conectores SVG das Dependências
                 */
                function drawDependencies(rowYPositions) {
                    let taskIndexMap = {};
                    tasks.forEach((t, i) => {
                        let nameLower = t.name.toLowerCase().trim();
                        taskIndexMap[nameLower] = i;
                        let firstWord = nameLower.split(/\s+/)[0];
                        if (firstWord && firstWord.length > 1) { taskIndexMap[firstWord] = i; }
                    });

                    let pathsHtml = "";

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
                                        
                                        let strokeColor = "#ff5722", strokeWidth = 2, strokeDash = "";

                                        if (depType === "II") {
                                            strokeColor = p.colorII || "#33ff57";
                                            strokeWidth = p.widthII || 2;
                                            strokeDash = p.styleII === "dashed" ? "5,5" : "";
                                        } else if (depType === "TT") {
                                            strokeColor = p.colorTT || "#3357ff";
                                            strokeWidth = p.widthTT || 2;
                                            strokeDash = p.styleTT === "dashed" ? "5,5" : "";
                                        } else if (depType === "IT") {
                                            strokeColor = p.colorIT || "#f3ff33";
                                            strokeWidth = p.widthIT || 2;
                                            strokeDash = p.styleIT === "dashed" ? "5,5" : "";
                                        } else {
                                            strokeColor = p.colorTI || "#ff5722";
                                            strokeWidth = p.widthTI || 2;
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
                                        pathsHtml += `<path d="${pathD}" fill="none" stroke="${strokeColor}" stroke-width="${strokeWidth}" stroke-dasharray="${strokeDash}" marker-end="url(#arrow-head-${depType}-${id})" opacity="0.85" />`;
                                    }
                                }
                            });
                        }
                    });
                    $element.find(`#svg-paths-${id}`).html(pathsHtml);
                }

                /**
                 * Sincronização de Alturas e Posição das Linhas
                 */
                function sync() {
                    const lRows = $element.find(`.gantt-v44-task-row`), rRows = $element.find(`.gantt-v44-chart-row`);
                    let h = 0;
                    let rowYPositions = [];
                    
                    lRows.each(function(i) {
                        let rh = $(this).outerHeight();
                        $(rRows[i]).css('height', rh + 'px');
                        rowYPositions[i] = h + (rh / 2);
                        h += rh;
                    });
                    
                    const vh = Math.max(h, $element.find(`#r-body-${id}`).height() || 0);
                    $element.find('.gantt-v44-timeline-wrapper, .gantt-v44-global-grid-container, .gantt-v44-today-line, #svg-dep-' + id).css('height', vh + 'px');
                    
                    drawDependencies(rowYPositions);
                }
                sync();

                /**
                 * Eventos e Interatividades DOM
                 */
                const triggerSearch = () => {
                    const val = document.getElementById(`search-in-${id}`).value;
                    $element.data('search-term', val);
                    renderGantt();
                };
                
                if(document.getElementById(`search-btn-${id}`)) document.getElementById(`search-btn-${id}`).onclick = triggerSearch;
                if(document.getElementById(`search-in-${id}`)) {
                    document.getElementById(`search-in-${id}`).onkeydown = (e) => { if (e.key === "Enter") triggerSearch(); };
                }

                // Zoom no Scroll da Roda do Mouse (Ctrl + Scroll)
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

                // Seleções no Qlik ao Clicar nas Linhas ou Barras
                $element.find('.gantt-v44-task-row, .gantt-v44-bar').on('click', function(e) {
                    if ($(e.target).hasClass('gantt-v44-arrow')) return;
                    const dimIdx = parseInt($(this).attr('data-dimidx'));
                    const depth = parseInt($(this).attr('data-depth'));
                    if (dimIdx !== -1 && !isNaN(dimIdx)) { self.selectValues(depth, [dimIdx], true); }
                });

                // Sincronização de Scroll Vertical e Horizontal
                const rb = document.getElementById(`r-body-${id}`), rh = document.getElementById(`r-head-${id}`), lb = document.getElementById(`l-body-${id}`);
                if (rb && rh && lb) {
                    rb.onscroll = () => { rh.scrollLeft = rb.scrollLeft; lb.scrollTop = rb.scrollTop; };
                }

                // Expandir / Recolher Nós da Árvore
                $element.find('.gantt-v44-arrow').on('click', function() {
                    let key = $(this).data('key'); if (!key) return;
                    let c = $element.data('collapsed-nodes');
                    let i = c.indexOf(key); if (i === -1) c.push(key); else c.splice(i, 1);
                    $element.data('collapsed-nodes', c); renderGantt();
                });

                // Comportamento do Tooltip
                if (p.enableTooltip) {
                    const tt = document.getElementById(`tt-${id}`);
                    $element.find('.gantt-v44-bar').on('mousemove', function(e) {
                        const t = tasks[$(this).data('idx')];
                        
                        let textPredecessors = "";
                        if (t.predecessor && t.predecessor.trim() !== "") {
                            textPredecessors = `<br/><span style="color:#a5f3fc;"><b>Dependência:</b> ${t.predecessor.toUpperCase()}</span>`;
                        }

                        let generatedTemplate = p.tooltipTemplate || "";
                        
                        if (generatedTemplate.indexOf("{{name}}") !== -1 || generatedTemplate.indexOf("{{start}}") !== -1 || generatedTemplate.indexOf("{{end}}") !== -1) {
                            generatedTemplate = generatedTemplate
                                .replace("{{name}}", t.name)
                                .replace("{{start}}", t.start.toLocaleDateString('pt-BR'))
                                .replace("{{end}}", t.end.toLocaleDateString('pt-BR'))
                                .replace("{{progress}}", t.hasRealProgress ? t.progress.toFixed(1) + "%" : "0%")
                                .replace("{{expected}}", t.expectedProgress.toFixed(1) + "%");
                        }
                        
                        tt.innerHTML = generatedTemplate + textPredecessors;
                        tt.style.display = 'block'; 
                        tt.style.left = (e.clientX + 15) + 'px'; 
                        tt.style.top = (e.clientY + 15) + 'px';
                    }).on('mouseout', () => tt.style.display = 'none');
                }

                // Botões do Cabeçalho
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
                
                if (document.getElementById(`btn-tut-${id}`)) {
                    document.getElementById(`btn-tut-${id}`).onclick = () => { $element.find(`#tut-panel-${id}`).fadeIn(150); };
                }
                if (document.getElementById(`btn-close-tut-${id}`)) {
                    document.getElementById(`btn-close-tut-${id}`).onclick = () => { $element.find(`#tut-panel-${id}`).fadeOut(100); };
                }

                // Geração do Arquivo HTML Completo para Exportação / Impressão
                if (document.getElementById(`btn-blob-export-${id}`)) {
                    let gridWrapperClone = $element.find('.gantt-v44-grid-wrapper').clone();
                    
                    gridWrapperClone.find('.gantt-v44-left-body').css({ 'overflow-y': 'visible', 'max-height': 'none' });
                    gridWrapperClone.find('.gantt-v44-right-body').css({ 'overflow': 'visible', 'max-height': 'none' });
                    gridWrapperClone.find('.gantt-v44-timeline-wrapper').css({ 'width': totalWidth + 'px', 'overflow': 'visible' });
                    gridWrapperClone.find('.gantt-v44-right-panel').css({ 'width': totalWidth + 'px', 'overflow': 'visible' });
                    gridWrapperClone.find('.gantt-v44-header-container').css({ 'width': totalWidth + 'px', 'overflow': 'visible' });
                    gridWrapperClone.css({ 'overflow': 'visible', 'height': 'auto', 'width': 'max-content' });

                    let exportStyles = `
                    <style>
                        body { font-family: 'Segoe UI', Arial, sans-serif; margin: 20px; background: #ffffff; color: #333; overflow: auto; }
                        .gantt-v44-grid-wrapper { display: flex; border: 1px solid #ccc; width: max-content; }
                        .gantt-v44-left-panel { width: 440px; min-width: 440px; max-width: 440px; border-right: 2px solid #ccc; background: #fff; display: flex; flex-direction: column; }
                        .gantt-v44-corner { height: 60px; background: #f1f1f1; border-bottom: 2px solid #ccc; padding: 0 15px; font-weight: bold; display: flex; align-items: center; font-size: 13px; }
                        .gantt-v44-left-body { background: #fff; }
                        .gantt-v44-task-row { min-height: 38px; border-bottom: 1px solid #e5e5e5; display: flex; align-items: center; padding: 6px 15px 6px 0; box-sizing: border-box; }
                        .gantt-v44-task-row.odd { background-color: rgba(0, 0, 0, 0.015); }
                        .gantt-v44-arrow { display: inline-block; width: 14px; margin-right: 5px; text-align: center; font-size: 10px; color: #444; }
                        .gantt-v44-right-panel { display: flex; flex-direction: column; position: relative; }
                        .gantt-v44-header-container { height: 60px; background: #f1f1f1; border-bottom: 2px solid #ccc; }
                        .gantt-v44-header-row { display: flex; }
                        .gantt-v44-header-cell { border-right: 1px solid #cdcdcd; border-bottom: 1px solid #cdcdcd; text-align: center; box-sizing: border-box; font-size: 11px; color: #444; font-weight: 600; background: #f8f9fa; height: 30px; line-height: 30px; }
                        .gantt-v44-right-body { position: relative; }
                        .gantt-v44-timeline-wrapper { position: relative; }
                        .gantt-v44-global-grid-container { position: absolute; top: 0; left: 0; height: 100%; }
                        .gantt-v44-grid-block { position: absolute; top: 0; bottom: 0; height: 100%; border-right: 1px solid #e9e9e9; box-sizing: border-box; }
                        .gantt-v44-chart-row { min-height: 38px; border-bottom: 1px solid #e5e5e5; position: relative; box-sizing: border-box; display: flex; align-items: center; }
                        .gantt-v44-chart-row.odd { background-color: rgba(0, 0, 0, 0.015); }
                        .gantt-v44-bar { position: absolute; height: 22px; border-radius: 4px; display: flex; align-items: center; color: white; font-size: 10px; box-sizing: border-box; }
                        .gantt-v44-progress { height: 100%; background-color: rgba(0, 0, 0, 0.25); border-radius: 4px 0 0 4px; }
                        .gantt-v44-expected-line { position: absolute; top: 0; bottom: 0; width: 0; z-index: 6; }
                        .gantt-v44-bar-text { position: absolute; left: 8px; font-weight: bold; text-shadow: 0 1px 2px rgba(0,0,0,0.7); white-space: nowrap; }
                        .gantt-v44-today-line { position: absolute; top: 0; bottom: 0; width: 2px; background-color: #d9534f; }
                        @media print {
                            body { margin: 0; padding: 0; }
                            .gantt-v44-grid-wrapper { border: none; }
                            .gantt-v44-task-row, .gantt-v44-chart-row { page-break-inside: avoid !important; break-inside: avoid !important; }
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