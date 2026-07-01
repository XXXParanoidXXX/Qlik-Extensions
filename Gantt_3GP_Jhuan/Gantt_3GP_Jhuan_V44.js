/**
 * Extensão de Gráfico de Gantt Customizado para Qlik Sense - Versão 44
 * Desenvolvido por: Sua Equipe / Jhuan
 * Recursos: Hierarquias dinâmicas, dependências em tempo de execução e controle condicional do tutorial.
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
        // Define as capacidades de captura nativas do Qlik para exportações nativas de relatórios e mashups
        support: {
            snapshot: true,
            export: true,
            exportData: true
        },
        // Método principal de renderização acionado a cada mudança de estado/filtro do Qlik Sense
        paint: function ($element, layout) {
            const self = this;
            const id = layout.qInfo.qId;
            const p = layout.props || {};
            
            // Definição da matriz de cores padrões utilizadas caso as expressões de cores não retornem valores válidos
            const dimensionColors = [
                p.colorDim1 || '#1f4e78', 
                p.colorDim2 || '#2f75b5', 
                p.colorDim3 || '#5b9bd5', 
                p.colorDim4 || '#9bc2e6', 
                p.colorDim5 || '#d9e1f2'
            ];

            // Inicialização de estados voláteis da extensão persistidos nos metadados do elemento HTML do jQuery
            if (typeof $element.data('current-zoom') === 'undefined') $element.data('current-zoom', p.defaultZoom || 1);
            if (typeof $element.data('collapsed-nodes') === 'undefined') $element.data('collapsed-nodes', []);
            if (typeof $element.data('search-term') === 'undefined') $element.data('search-term', '');

            /**
             * Converte o número de série de data do Qlik Sense (base de dias a partir de 1900) em um objeto Date do JavaScript
             */
            function parseQlikDate(qNum, qText) {
                if (qNum && !isNaN(qNum)) return new Date((qNum - 25569) * 86400 * 1000 + (new Date().getTimezoneOffset() * 60000));
                return new Date(qText);
            }

            /**
             * Realiza o parse estruturado de inputs textuais ou numéricos de datas customizadas passadas pelo painel de propriedades
             */
            function parseCustomDate(val) {
                if (!val) return null;
                if (!isNaN(val)) return new Date((parseFloat(val) - 25569) * 86400 * 1000 + (new Date().getTimezoneOffset() * 60000));
                let parts = val.split('/');
                if (parts.length === 3) return new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
                let d = new Date(val);
                return isNaN(d.getTime()) ? null : d;
            }

            /**
             * Retorna a quantidade exata de dias corridos existentes entre dois intervalos de datas distintos
             */
            function getDaysBetween(d1, d2) {
                let dt1 = new Date(d1.getFullYear(), d1.getMonth(), d1.getDate());
                let dt2 = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate());
                return (dt2 - dt1) / (1000 * 60 * 60 * 24);
            }

            /**
             * Desloca datas recorrentes caindo em finais de semana para dias úteis (Segunda-feira), respeitando a direção temporal
             */
            function shiftOffWeekend(date, direction) {
                let d = new Date(date.getTime());
                while (d.getDay() === 0 || d.getDay() === 6) {
                    d.setDate(d.getDate() + (direction || 1));
                }
                return d;
            }

            // Mapeamento e extração de metadados das dimensões e a matriz linear de dados brutos vinda do Qlik (HyperCube)
            const numDims = layout.qHyperCube.qDimensionInfo.length;
            const qMatrix = layout.qHyperCube.qDataPages[0].qMatrix;

            /**
             * ETAPA 1: Processamento e Limpeza da Matriz Linear de Dados do Qlik Sense
             */
            let leafItems = qMatrix.map((row, idx) => {
                let dims = [];
                let dimIndices = [];
                // Varre as dimensões para capturar o texto e o identificador numérico interno de seleção (qElemNumber)
                for (let i = 0; i < numDims; i++) {
                    dims.push((row[i] && row[i].qText) ? row[i].qText.trim() : "-");
                    dimIndices.push(row[i] ? row[i].qElemNumber : -1);
                }
                
                // Determina a profundidade real do nó eliminando ramificações nulas ou vazias na hierarquia
                let realDepth = 0;
                for (let i = numDims - 1; i >= 0; i--) { if (dims[i] !== "" && dims[i] !== "-") { realDepth = i; break; } }

                // Captura expressões de cores dinâmicas atribuídas nativamente nas propriedades de dimensão no Qlik
                let exprColors = [];
                for (let i = 0; i < numDims; i++) {
                    let colColor = null;
                    if (row[i] && row[i].qAttrExps && row[i].qAttrExps.qValues && row[i].qAttrExps.qValues[0]) {
                        let txt = row[i].qAttrExps.qValues[0].qText;
                        if (txt && txt !== "-" && txt !== "null") colColor = txt.trim();
                    }
                    exprColors.push(colColor);
                }

                // Extração condicional das medidas de controle cronológico, percentuais e predecessores textuais
                let hasRealProgress = !!(p.hasProgress && row[numDims+2] && row[numDims+2].qText !== undefined && row[numDims+2].qText !== "-" && row[numDims+2].qText !== "");
                let predecessorVal = (row[numDims+3] && row[numDims+3].qText) ? row[numDims+3].qText.trim() : "";

                return {
                    idx: idx, dims: dims, dimIndices: dimIndices, realDepth: realDepth, name: dims[realDepth],
                    start: parseQlikDate(row[numDims].qNum, row[numDims].qText),
                    end: parseQlikDate(row[numDims+1].qNum, row[numDims+1].qText),
                    progress: hasRealProgress ? parseFloat(row[numDims+2].qNum) * 100 : 0,
                    hasRealProgress: hasRealProgress, exprColors: exprColors, predecessor: predecessorVal
                };
            }).filter(t => t.name !== "-" && !isNaN(t.start.getTime()));

            /**
             * ETAPA 2: Construção da Estrutura de Árvore (Hierarquia de Nós Agrupadores Pais e Filhos)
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

            // Geração recursiva dos registros finais estruturando datas agregadas minimas/maximas para as linhas pai
            let rawTasks = [];
            function buildTree(pathKey) {
                let node = nodesMap[pathKey];
                let starts = node.leafReferences.map(l => l.start.getTime()), ends = node.leafReferences.map(l => l.end.getTime());
                let finalColor = node.leafReferences.find(l => l.exprColors[node.depth]) ? node.leafReferences.find(l => l.exprColors[node.depth]).exprColors[node.depth] : null;
                let parentHasRealProgress = node.leafReferences.some(l => l.hasRealProgress);
                let predText = node.leafReferences.map(l => l.predecessor).find(pr => pr !== "") || "";

                // Cálculo Inteligente Ponderado da Barra Mãe baseado na duração (dias) de cada atividade filha
                let weightedProgress = 0;
                if (parentHasRealProgress) {
                    let totalDaysWeight = 0;
                    let totalWeightedProgressSum = 0;
                    node.leafReferences.forEach(l => {
                        let duration = Math.max(getDaysBetween(l.start, l.end), 1);
                        totalDaysWeight += duration;
                        totalWeightedProgressSum += (l.progress * duration);
                    });
                    weightedProgress = totalDaysWeight > 0 ? (totalWeightedProgressSum / totalDaysWeight) : 0;
                }

                rawTasks.push({
                    name: node.name, depth: node.depth, pathKey: node.pathKey, isParent: node.isParent, dimIndex: node.dimIndex,
                    start: new Date(Math.min(...starts)), end: new Date(Math.max(...ends)),
                    progress: weightedProgress,
                    hasRealProgress: parentHasRealProgress, customColor: finalColor, visible: true, predecessor: predText
                });
                node.childKeys.forEach(buildTree);
            }
            orderedKeys.filter(k => nodesMap[k].depth === 0).forEach(buildTree);

            // Indexador ágil para mapeamento e busca rápida de vínculos predecessores
            let taskLookup = {};
            rawTasks.forEach(t => { taskLookup[t.name.toLowerCase().trim()] = t; });

            /**
             * ETAPA 3: Motor de Cálculo Cronológico (Resolução de Restrições TI, II, TT, IT)
             * Executa em passagens cíclicas iterativas para garantir propagação em cascata estável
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

            // Definição dos limites iniciais e finais globais de renderização da linha do tempo do calendário
            let minDate = parseCustomDate(p.customMinDate);
            let maxDate = parseCustomDate(p.customMaxDate);

            if (!minDate) {
                let computedMin = Math.min(...rawTasks.map(t => t.start.getTime()));
                minDate = new Date(isNaN(computedMin) ? new Date().getFullYear() : new Date(computedMin).getFullYear(), 0, 1);
            }
            if (!maxDate) {
                let computedMax = Math.max(...rawTasks.map(t => t.end.getTime()));
                maxDate = new Date(isNaN(computedMax) ? new Date().getFullYear() + 1 : new Date(computedMax).getFullYear() + 1, 11, 31);
            }

            // Emite um alerta nativo preventivo caso detectado conflito logístico forçado pelo motor em modo edição
            let hasAnyDependencies = rawTasks.some(t => t.predecessor && t.predecessor !== "");
            if (layout.qMode === 'E' && hasAnyDependencies) {
                if (!$element.data('v44-alerted-edit')) {
                    $element.data('v44-alerted-edit', true);
                    setTimeout(function() {
                        alert("Atenção: O motor de dependências da V44 calculou e moveu as barras operacionais em tempo de execução para respeitar as restrições.");
                    }, 150);
                }
            } else if (layout.qMode !== 'E') {
                $element.data('v44-alerted-edit', false);
            }

            /**
             * Sub-função interna responsável por calcular coordenadas, gerar o HTML e acionar listeners de UI
             */
            function renderGantt() {
                const zoom = $element.data('current-zoom');
                const searchTerm = ($element.data('search-term') || '').toLowerCase().trim();
                let collapsedNodes = $element.data('collapsed-nodes') || [];

                // Multiplicador do tamanho de píxeis por dia baseado no nível de zoom ativo
                let basePxPerDay = [0.45, 1.3, 6.0, 45.0][zoom - 1];
                let totalDays = Math.ceil(getDaysBetween(minDate, maxDate)) || 1;

                let rightPanelWidth = $element.find('.gantt-v44-right-panel').width() || ($element.width() - 440);
                if (rightPanelWidth > 0 && (totalDays * basePxPerDay) < rightPanelWidth) {
                    basePxPerDay = rightPanelWidth / totalDays;
                }
                const pxPerDay = basePxPerDay;
                const totalWidth = totalDays * pxPerDay;

                // Processamento e marcação de flags baseadas no filtro da caixa de busca superior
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

                // Avalia nós colapsados e ramos da hierarquia para determinar a visibilidade de exibição em tela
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
                
                // Mapeamento e montagem dos rótulos de tempo textuais das duas linhas do cabeçalho de calendário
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

                // CONTROLE DINÂMICO DE VISIBILIDADE DAS PROPRIEDADES DA BARRA DE FERRAMENTAS E DO NOVO BOTÃO DE TUTORIAL (V44)
                let toolbarStyle = p.showToolbar === false ? 'style="display: none !important;"' : '';
                let tutorialBtnStyle = p.showTutorialButton === true ? '' : 'style="display: none !important;"';

                // Início da montagem da estrutura HTML injetável na DOM
                let html = `
                    <div class="gantt-v44-container" id="gantt-${id}">
                        <div class="gantt-v44-toolbar" ${toolbarStyle}>
                            <button id="btn-out-${id}">Zoom Out (-)</button>
                            <button id="btn-in-${id}">Zoom In (+)</button>
                            <button id="btn-exp-${id}">Expandir Tudo</button>
                            <button id="btn-col-${id}">Recolher Tudo</button>
                            <button id="btn-tut-${id}" class="gantt-v44-btn-tutorial" ${tutorialBtnStyle}>Como Montar / Tutorial 📖</button>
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

                // Injeção sequencial das linhas de dados do painel esquerdo hierárquico
                tasks.forEach((t, idx) => {
                    let isCollapsed = collapsedNodes.indexOf(t.pathKey) !== -1;
                    html += `<div class="gantt-v44-task-row ${idx % 2 ? 'odd' : ''}" style="padding-left: ${t.depth * 18 + 10}px; font-size: ${p.fontSizeTasks || 12}px;" data-depth="${t.depth}" data-dimidx="${t.dimIndex}">
                                <span class="gantt-v44-arrow" data-key="${t.pathKey}">${t.isParent ? (isCollapsed ? "►" : "▼") : ""}</span>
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
                                                let bgCol = "";
                                                if (zoom === 4) {
                                                    bgCol = h.isWeekend ? '#cbd5e1' : '#ffffff';
                                                } else {
                                                    bgCol = hIdx % 2 === 0 ? '#ffffff' : '#f7f7f7';
                                                }
                                                let blockHtml = `<div class="gantt-v44-grid-block" style="left:${currentLeft}px; width:${cellWidth}px; background-color:${bgCol};"></div>`;
                                                currentLeft += cellWidth; return blockHtml;
                                            }).join('');
                                        })()}
                                    </div>
                `;

                // Renderiza a linha vermelha de marcação temporal indicando o dia atual (Hoje) se contido no escopo
                const today = new Date();
                if (today >= minDate && today <= maxDate) {
                    const todayLeft = getDaysBetween(minDate, today) * pxPerDay;
                    html += `<div class="gantt-v44-today-line" style="left: ${todayLeft}px; ${p.dashTodayLine ? 'border-left: 2px dashed #d9534f;' : 'width: 2px; background-color: #d9534f;'}"></div>`;
                }

                // Laço de criação dos retângulos flutuantes representando as barras gráficas na linha de tempo
                tasks.forEach((t, idx) => {
                    const startPos = getDaysBetween(minDate, t.start) * pxPerDay;
                    const bWidth = Math.max(getDaysBetween(t.start, t.end) * pxPerDay, 4);
                    const bColor = t.customColor || dimensionColors[t.depth] || '#777';
                    html += `
                        <div class="gantt-v44-chart-row ${idx % 2 ? 'odd' : ''}">
                            <div class="gantt-v44-bar ${t.isParent ? 'gantt-v44-bar-parent' : ''}" data-idx="${idx}" data-depth="${t.depth}" data-dimidx="${t.dimIndex}" style="left:${startPos}px; width:${bWidth}px; background-color:${bColor};">
                                ${t.isParent ? `<div class="gantt-v44-parent-tip-left" style="border-top-color:${bColor}; border-left-color:${bColor};"></div><div class="gantt-v44-parent-tip-right" style="border-top-color:${bColor}; border-right-color:${bColor};"></div>` : ''}
                                ${t.hasRealProgress ? `<div class="gantt-v44-progress" style="width:${t.progress}%"></div>` : ''}
                                ${t.hasRealProgress ? `<span class="gantt-v44-bar-text">${t.progress.toFixed(0)}%</span>` : ''}
                            </div>
                        </div>`;
                });

                // Injeção da árvore SVG reservada nativamente para desenho vetorial das setas de dependências estruturadas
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

                // Estrutura preservada da modal interna de documentação do tutorial
                html += `</div></div></div></div>
                    <div class="gantt-v44-tooltip" id="tt-${id}"></div>
                    
                    <div class="gantt-v44-tutorial-overlay" id="tut-panel-${id}" style="display: none;">
                        <div class="gantt-v44-tutorial-modal">
                            <div class="gantt-v44-tutorial-header">
                                <h2>Guia de Estruturação do Gráfico de Gantt (V44)</h2>
                                <button id="btn-close-tut-${id}" class="gantt-v44-tutorial-close">&times;</button>
                            </div>
                            <div class="gantt-v44-tutorial-body">
                                <h3>1. Configuração de Dimensões (Hierarquia)</h3>
                                <p>Insira de 1 a 5 dimensões em ordem estrita de ramificação (Ex: Nível 1 Macro, Nível 2 Sub-Ajuste, Nível 3 Operacional). O motor gerencia o colapso e expansão das setas de forma nativa.</p>
                                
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
                                            <td>Data padrão do Qlik ou no formato DD/MM/AAAA</td>
                                        </tr>
                                        <tr>
                                            <td><b>Medida 2</b></td>
                                            <td>Data de Término / Prazo Final</td>
                                            <td>Data padrão do Qlik ou no formato DD/MM/AAAA</td>
                                        </tr>
                                        <tr>
                                            <td><b>Medida 3</b></td>
                                            <td>Percentual de Execução Real</td>
                                            <td>Valor numérico decimal entre 0 e 1 (Ex: 0.75 = 75%)</td>
                                        </tr>
                                        <tr>
                                            <td><b>Medida 4</b></td>
                                            <td>Vínculos de Dependência Cronológica</td>
                                            <td>Texto plano estruturado como: <code>[NomePredecessora];[Tipo]</code></td>
                                        </tr>
                                    </tbody>
                                </table>

                                <h3>3. Regras de Tipos de Dependência</h3>
                                <ul>
                                    <li><b>TI (Término para Início):</b> A linha atual iniciará apenas após o término da predecessora + 1 dia útil.</li>
                                    <li><b>II (Início para Início):</b> A linha atual alinhará seu point inicial de start com o start da predecessora.</li>
                                    <li><b>TT (Término para Término):</b> O encerramento da linha atual fica travado ao encerramento da predecessora.</li>
                                    <li><b>IT (Início para Término):</b> O término da linha atual depende do início da atividade referenciada.</li>
                                </ul>

                                <h3>4. Cálculo de Execução Inteligente Ponderado</h3>
                                <p>A 4° medida calcula o percentual agregado dos agrupadores de forma ponderada. Atividades com prazos maiores (ex: 30 dias) possuem peso proporcionalmente superior na barra mãe quando comparadas a ações rápidas (ex: 3 dias).</p>
                            </div>
                        </div>
                    </div>
                </div>`;
                
                $element.html(html);

                /**
                 * Varre a árvore de conexões ativas para calcular vetores ortogonais e desenhar linhas dinâmicas de setas SVG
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

                                        // Mapeamento dinâmico de cores, larguras e estilos das setas baseado nas propriedades salvas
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
                                        // Desenha trajetórias lógicas ortogonais limpas, evitando cruzamento direto por cima de outras tarefas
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
                 * Força o alinhamento pixel por pixel em tempo de execução das alturas entre os painéis esquerdo e direito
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

                // Handler nativo de gerenciamento do botão de busca textual
                const triggerSearch = () => {
                    const val = document.getElementById(`search-in-${id}`).value;
                    $element.data('search-term', val);
                    renderGantt();
                };
                
                if(document.getElementById(`search-btn-${id}`)) document.getElementById(`search-btn-${id}`).onclick = triggerSearch;
                if(document.getElementById(`search-in-${id}`)) {
                    document.getElementById(`search-in-${id}`).onkeydown = (e) => { if (e.key === "Enter") triggerSearch(); };
                }

                // Captura evento de scroll de mouse com a tecla CTRL pressionada para acionar o zoom dinâmico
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

                // Vincula seleções nativas bidirecionais ao dar duplo clique ou clique simples nas barras e textos
                $element.find('.gantt-v44-task-row, .gantt-v44-bar').on('click', function(e) {
                    if ($(e.target).hasClass('gantt-v44-arrow')) return;
                    const dimIdx = parseInt($(this).attr('data-dimidx'));
                    const depth = parseInt($(this).attr('data-depth'));
                    if (dimIdx !== -1 && !isNaN(dimIdx)) { self.selectValues(depth, [dimIdx], true); }
                });

                // Amarração mecânica de sincronismo de rolagem XY simultânea entre os painéis independentes
                const rb = document.getElementById(`r-body-${id}`), rh = document.getElementById(`r-head-${id}`), lb = document.getElementById(`l-body-${id}`);
                rb.onscroll = () => { rh.scrollLeft = rb.scrollLeft; lb.scrollTop = rb.scrollTop; };

                // Listener de manipulação de cliques nas setas de expansão/colapso de nós da hierarquia
                $element.find('.gantt-v44-arrow').on('click', function() {
                    let key = $(this).data('key'); if (!key) return;
                    let c = $element.data('collapsed-nodes');
                    let i = c.indexOf(key); if (i === -1) c.push(key); else c.splice(i, 1);
                    $element.data('collapsed-nodes', c); renderGantt();
                });

                // Gerenciamento e injeção do componente dinâmico do Tooltip customizado
                if (p.enableTooltip) {
                    const tt = document.getElementById(`tt-${id}`);
                    $element.find('.gantt-v44-bar').on('mousemove', function(e) {
                        const t = tasks[$(this).data('idx')];
                        
                        let textPredecessors = "";
                        if (t.predecessor && t.predecessor.trim() !== "") {
                            textPredecessors = `<br/><span style="color:#a5f3fc;"><b>Vínculos:</b> ${t.predecessor.toUpperCase()}</span>`;
                        }

                        let generatedTemplate = p.tooltipTemplate || "";
                        
                        // Executa a substituição (replace) textual dos placeholders de tags dinâmicas parametrizadas
                        if (generatedTemplate.indexOf("{{name}}") !== -1 || generatedTemplate.indexOf("{{start}}") !== -1 || generatedTemplate.indexOf("{{end}}") !== -1) {
                            generatedTemplate = generatedTemplate
                                .replace("{{name}}", t.name)
                                .replace("{{start}}", t.start.toLocaleDateString('pt-BR'))
                                .replace("{{end}}", t.end.toLocaleDateString('pt-BR'))
                                .replace("{{progress}}", t.hasRealProgress ? t.progress.toFixed(1) + "%" : "0%");
                        }
                        
                        tt.innerHTML = generatedTemplate + textPredecessors;
                        tt.style.display = 'block'; 
                        tt.style.left = (e.clientX + 15) + 'px'; 
                        tt.style.top = (e.clientY + 15) + 'px';
                    }).on('mouseout', () => tt.style.display = 'none');
                }

                // Mapeamento condicional dos botões da barra de cabeçalho (Prevenção contra erros se elementos estiverem ocultos)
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
                
                // Triggers de abertura e fechamento da janela flutuante da Modal de Tutorial
                if (document.getElementById(`btn-tut-${id}`)) {
                    document.getElementById(`btn-tut-${id}`).onclick = () => { $element.find(`#tut-panel-${id}`).fadeIn(150); };
                }
                if (document.getElementById(`btn-close-tut-${id}`)) {
                    document.getElementById(`btn-close-tut-${id}`).onclick = () => { $element.find(`#tut-panel-${id}`).fadeOut(100); };
                }
            }

            // Dispara a primeira execução de renderização logo após as limpezas de dados do ciclo de pintura
            renderGantt();
        }
    };
});