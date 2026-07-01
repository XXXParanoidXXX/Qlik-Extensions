define([
    "qlik",
    "jquery",
    "text!./Controle_riscos_Jhuan_V6.css"
], function (qlik, $, cssContent) {
    'use strict';
    // Injeta o conteúdo CSS estrutural no head da página
    $("<style>").html(cssContent).appendTo("head");

    return {
        initialProperties: {
            qHyperCubeDef: {
                qDimensions: [],
                qInitialDataFetch: [{ qWidth: 6, qHeight: 1000 }]
            }
        },
        definition: {
            type: "items",
            component: "accordion",
            items: {
                dimensions: { uses: "dimensions", min: 5, max: 5 },
                settings: {
                    uses: "settings",
                    items: {
                        // --- NOVO ABA DE CONFIGURAÇÃO DO TUTORIAL (ESTILO GANTT) ---
                        tutorialTab: {
                            type: "items",
                            label: "Configuração do Tutorial",
                            items: {
                                showTutorial: {
                                    ref: "style.tutorial.show",
                                    label: "Exibir Botão de Tutorial",
                                    type: "boolean",
                                    component: "switch",
                                    defaultValue: true,
                                    options: [
                                        { value: true, label: "Ativado" },
                                        { value: false, label: "Desativado" }
                                    ]
                                }
                            }
                        },
                        labelsTab: {
                            type: "items",
                            label: "Rótulos das Etiquetas",
                            items: {
                                labelCausa: { ref: "style.labels.causa", label: "Texto - Causas", type: "string", defaultValue: "Causa" },
                                labelPrev: { ref: "style.labels.prev", label: "Texto - Barreira Preventiva", type: "string", defaultValue: "Controle Prev." },
                                labelTopo: { ref: "style.labels.topo", label: "Texto - Evento Central", type: "string", defaultValue: "Evento de Risco" },
                                labelReat: { ref: "style.labels.reat", label: "Texto - Barreira Reativa", type: "string", defaultValue: "Controle Reat." },
                                labelConseq: { ref: "style.labels.conseq", label: "Texto - Consequência", type: "string", defaultValue: "Consequência" }
                            }
                        },
                        colorsTab: {
                            type: "items",
                            label: "Configuração de Cores (Fundo)",
                            items: {
                                bgCausa: { ref: "style.colors.bgCausa", label: "Card Fundo - Causas", type: "string", defaultValue: "#ffffff" },
                                tagCausa: { ref: "style.colors.tagCausa", label: "Etiqueta Fundo - Causas", type: "string", defaultValue: "#3498db" },
                                bgBarreira: { ref: "style.colors.bgBarreira", label: "Card Fundo - Barreiras", type: "string", defaultValue: "#ffffff" },
                                tagBarreira: { ref: "style.colors.tagBarreira", label: "Etiqueta Fundo - Barreiras", type: "string", defaultValue: "#95a5a6" },
                                bgTopo: { ref: "style.colors.bgTopo", label: "Fundo - Evento Central", type: "string", defaultValue: "#e67e22" },
                                bgConseq: { ref: "style.colors.bgConseq", label: "Card Fundo - Consequências", type: "string", defaultValue: "#ffffff" },
                                tagConseq: { ref: "style.colors.tagConseq", label: "Etiqueta Fundo - Consequências", type: "string", defaultValue: "#c0392b" },
                                colorLinha: { ref: "style.colors.linha", label: "Cor das Linhas de Conexão", type: "string", defaultValue: "#bdc3c7" }
                            }
                        },
                        fontColorsTab: {
                            type: "items",
                            label: "Configuração de Cores (Texto)",
                            items: {
                                textCausaColor: { ref: "style.fontColors.textCausa", label: "Texto Card - Causas", type: "string", defaultValue: "#333333" },
                                tagCausaColor: { ref: "style.fontColors.tagCausa", label: "Texto Etiqueta - Causas", type: "string", defaultValue: "#ffffff" },
                                textBarreiraColor: { ref: "style.fontColors.textBarreira", label: "Texto Card - Barreiras", type: "string", defaultValue: "#333333" },
                                tagBarreiraColor: { ref: "style.fontColors.tagBarreira", label: "Texto Etiqueta - Barreiras", type: "string", defaultValue: "#ffffff" },
                                textTopoColor: { ref: "style.fontColors.textTopo", label: "Texto - Evento Central", type: "string", defaultValue: "#ffffff" },
                                tagTopoColor: { ref: "style.fontColors.tagTopo", label: "Texto Etiqueta - Evento", type: "string", defaultValue: "#ffffff" },
                                textConseqColor: { ref: "style.fontColors.textConseq", label: "Texto Card - Consequências", type: "string", defaultValue: "#333333" },
                                tagConseqColor: { ref: "style.fontColors.tagConseq", label: "Texto Etiqueta - Consequências", type: "string", defaultValue: "#ffffff" }
                            }
                        },
                        sizesTab: {
                            type: "items",
                            label: "Tamanho das Fontes (px)",
                            items: {
                                sizeTags: { ref: "style.sizes.tags", label: "Tamanho da Fonte das Etiquetas", type: "integer", defaultValue: 10 },
                                sizeCards: { ref: "style.sizes.cards", label: "Tamanho da Fonte dos Cards Laterais", type: "integer", defaultValue: 11 },
                                sizeCenter: { ref: "style.sizes.center", label: "Tamanho da Fonte do Nó Central", type: "integer", defaultValue: 13 }
                            }
                        }
                    }
                }
            }
        },
        paint: function ($element, layout) {
            var self = this;
            var hc = layout.qHyperCube;
            $element.empty();

            // Estrutura Base Decoupled: Container Geral da Extensão
            var $container = $("<div />", { class: "bowtie-v6-container" });
            
            // 1. CONSTRUÇÃO DA TOOLBAR SUPERIOR FIXA (Executada imediatamente independente dos dados)
            var $toolbar = $("<div />", { class: "bowtie-v6-toolbar" });
            var showTutorial = layout.style && layout.style.tutorial && layout.style.tutorial.show !== false;

            if (showTutorial) {
                var $tutBtn = $("<button />", { 
                    class: "v6-tutorial-btn", 
                    html: "<span class='v6-icon-book'>📚</span> Tutorial & Documentação" 
                });
                $toolbar.append($tutBtn);
            }
            $container.append($toolbar);

            // 2. CONSTRUÇÃO DA ÁREA DE CONTEÚDO OPERACIONAL (Abaixo da Toolbar)
            var $contentArea = $("<div />", { class: "bowtie-v6-content-area" });
            var $canvas = $("<canvas />", { class: "bowtie-v6-canvas" });
            var $wrapper = $("<div />", { class: "bowtie-v6-wrapper" });
            
            $contentArea.append($canvas, $wrapper);
            $container.append($contentArea);
            $element.append($container);

            // LÓGICA DO MODAL DE TUTORIAL E DOCUMENTAÇÃO INTERNA DETALHADA
            if (showTutorial) {
                $toolbar.on("click", ".v6-tutorial-btn", function () {
                    var $modal = $("<div />", { class: "v6-tutorial-modal" });
                    var $modalContent = $("<div />", { class: "v6-tutorial-modal-content" });
                    var $closeBtn = $("<span />", { class: "v6-tutorial-modal-close", html: "&times;" });

                    var docHtml = "" +
                        "<h2>📚 Guia Técnico - Diagrama de Riscos Bowtie V6</h2>" +
                        "<p>O Objeto Bowtie V6 foi desenvolvido para estruturar e gerenciar a visualização de cenários de riscos complexos de forma linear, correlacionando causas, controles e consequências em torno de um evento central.</p>" +
                        "<h3>1. Arquitetura de Dimensões (Obrigatório - 5 Campos)</h3>" +
                        "<p>Para que o motor de desenho relacione a malha corretamente, você deve inserir exatamente as 5 dimensões na seguinte ordem estrutural:</p>" +
                        "<ul>" +
                        "  <li><strong>Dimensão 1 (Causa):</strong> Fatores geradores ou gatilhos que podem desencadear o risco.</li>" +
                        "  <li><strong>Dimensão 2 (Controle Preventivo / Barreira):</strong> Ações ou salvaguardas que impedem a causa de originar o evento central.</li>" +
                        "  <li><strong>Dimensão 3 (Evento de Risco / Nó Central):</strong> O ponto crítico da análise (Perda de controle do processo).</li>" +
                        "  <li><strong>Dimensão 4 (Controle Reativo / Barreira):</strong> Ações mitigatórias tomadas após o evento acontecer para conter danos.</li>" +
                        "  <li><strong>Dimensão 5 (Consequência):</strong> Os impactos finais e perdas tangíveis ou intangíveis consolidadas.</li>" +
                        "</ul>" +
                        "<h3>2. Motor de Agrupamento Dinâmico Multirrisco</h3>" +
                        "<p>O motor V6 consolida o modelo de dados agrupando-o por cada <strong>Evento de Risco Central exclusivo</strong> encontrado nas seleções atuais. Dentro de cada bloco isolado de risco:</p>" +
                        "<ul>" +
                        "  <li>Gera combinações únicas das ramificações esquerdas (Causa &rarr; Preventiva).</li>" +
                        "  <li>Gera combinações únicas das ramificações direitas (Reativa &rarr; Consequência).</li>" +
                        "  <li>Trata de forma automática dados ausentes marcados como hífen (<code>-</code>), ocultando os nós de barreiras vazias e mantendo a integridade visual da linha de fluxo.</li>" +
                        "</ul>" +
                        "<h3>3. Interatividade e Filtragem Bidirecional</h3>" +
                        "<p>Qualquer elemento renderizado na tela (Cards laterais ou o Círculo Central) possui escuta de eventos nativa do Qlik Sense. Ao clicar em um card, a extensão aplica imediatamente a seleção no modelo associativo daquela dimensão específica, sincronizando os demais gráficos da folha.</p>" +
                        "<h3>4. Regra de Performance e Legibilidade</h3>" +
                        "<p>Para evitar superposição visual das linhas do Canvas e assegurar a renderização em tempo de execução ultra-rápida, a malha de desenho operacional bloqueia a exibição caso o modelo de dados ultrapasse o teto de <strong>30 linhas agregadas</strong>. Utilize os filtros nativos ou as dimensões laterais para segmentar sua árvore de risco se o aviso de limite aparecer.</p>";

                    $modalContent.append($closeBtn, docHtml);
                    $modal.append($modalContent);
                    $container.append($modal);

                    // Evento para fechar a janela modal
                    $closeBtn.on("click", function () {
                        $modal.remove();
                    });
                });
            }

            // --- TRATAMENTO DEFENSIVO DE ESTADOS DA EXTENSÃO (RENDERIZA DEBAIXO DA TOOLBAR) ---
            var hasData = hc && hc.qDataPages && hc.qDataPages[0] && hc.qDataPages[0].qMatrix;
            
            // Estado Inicial: Sem dimensões ou dados insuficientes
            if (!hasData || hc.qDataPages[0].qMatrix.length === 0) {
                $wrapper.append('<div class="v6-empty-state">Aguardando dados. Por favor, certifique-se de preencher as 5 dimensões mandatórias no painel lateral para construir o modelo Bowtie.</div>');
                return;
            }

            // Estado de Corte Preventivo por Volumetria
            if (hc.qDataPages[0].qMatrix.length > 30) {
                $wrapper.append('<div class="v6-empty-state">Por favor, utilize os filtros laterais para focar a análise em um conjunto menor de riscos. (Máximo recomendado: 30 linhas simultâneas).</div>');
                return;
            }

            // --- CARREGAMENTO DE ESTILOS E PARÂMETROS ---
            var s = layout.style || {};
            var lbl = s.labels || {};
            var col = s.colors || {};
            var fCol = s.fontColors || {};
            var siz = s.sizes || {};

            var conf = {
                labels: { t: lbl.causa || "Causa", b1: lbl.prev || "Controle Prev.", top: lbl.topo || "Evento de Risco", b2: lbl.reat || "Controle Reat.", c: lbl.conseq || "Consequência" },
                bg: { t: col.bgCausa || "#ffffff", tTag: col.tagCausa || "#3498db", b: col.bgBarreira || "#ffffff", bTag: col.tagBarreira || "#95a5a6", top: col.bgTopo || "#e67e22", c: col.bgConseq || "#ffffff", cTag: col.tagConseq || "#c0392b", line: col.linha || "#bdc3c7" },
                tx: { t: fCol.textCausa || "#333333", tTag: fCol.tagCausa || "#ffffff", b: fCol.textBarreira || "#333333", bTag: fCol.tagBarreira || "#ffffff", top: fCol.textTopo || "#ffffff", topTag: fCol.tagTopo || "#ffffff", c: fCol.textConseq || "#333333", cTag: fCol.tagConseq || "#ffffff" },
                sizes: { tags: siz.tags || 10, cards: siz.cards || 11, center: siz.center || 13 }
            };

            // --- REESTRUTURAÇÃO DO MAPEAMENTO DE DADOS (AGRUPADO POR RISCO CENTRAL) ---
            var riskGroups = {};

            hc.qDataPages[0].qMatrix.forEach(function (row) {
                var dCausa = row[0], dPrev = row[1], dTopo = row[2], dReat = row[3], dConseq = row[4];
                
                if (!dTopo.qText || dTopo.qText === "-") return;

                var riskKey = dTopo.qText;
                if (!riskGroups[riskKey]) {
                    riskGroups[riskKey] = {
                        info: dTopo,
                        leftRows: [],
                        rightRows: [],
                        seenLeft: {},
                        seenRight: {}
                    };
                }

                var g = riskGroups[riskKey];

                // Monta par Esquerdo único dentro deste risco específico
                var leftKey = (dCausa.qText || "-") + "||" + (dPrev.qText || "-");
                if (dCausa.qText && dCausa.qText !== "-" && !g.seenLeft[leftKey]) {
                    g.seenLeft[leftKey] = true;
                    g.leftRows.push({ causa: dCausa, prev: dPrev });
                }

                // Monta par Direito único dentro deste risco específico
                var rightKey = (dReat.qText || "-") + "||" + (dConseq.qText || "-");
                if (dConseq.qText && dConseq.qText !== "-" && !g.seenRight[rightKey]) {
                    g.seenRight[rightKey] = true;
                    g.rightRows.push({ reat: dReat, conseq: dConseq });
                }
            });

            // --- RENDERIZAÇÃO DOS BLOCOS OPERACIONAIS POR GRUPO ---
            Object.keys(riskGroups).forEach(function(key) {
                var group = riskGroups[key];

                var $groupBlock = $("<div />", { class: "v6-risk-group-block" });
                var $leftSide = $("<div />", { class: "v6-side-column left" });
                var $centerSide = $("<div />", { class: "v6-side-column center" });
                var $rightSide = $("<div />", { class: "v6-side-column right" });

                $groupBlock.append($leftSide, $centerSide, $rightSide);
                $wrapper.append($groupBlock);

                // 1. Renderiza Linhas da Esquerda
                group.leftRows.forEach(function(item) {
                    var $row = $("<div />", { class: "v6-flow-row" });
                    $row.append(createNode(item.causa.qText, conf.labels.t, conf.bg.tTag, conf.bg.t, conf.tx.tTag, conf.tx.t, conf.sizes, 0, item.causa.qElemNumber, self, "v6-causa"));
                    
                    if (item.prev.qText && item.prev.qText !== "-") {
                        $row.append(createNode(item.prev.qText, conf.labels.b1, conf.bg.bTag, conf.bg.b, conf.tx.bTag, conf.tx.b, conf.sizes, 1, item.prev.qElemNumber, self, "v6-prev"));
                    }
                    $leftSide.append($row);
                });

                // 2. Renderiza o Círculo Central do Risco do Grupo
                var $topContainer = $("<div class='v6-node-container v6-center-root' />");
                var $tag = $("<div class='v6-node-tag' />").text(conf.labels.top).css({ "background": conf.bg.top, "color": conf.tx.topTag, "font-size": conf.sizes.tags + "px" });
                var $circle = $("<div class='v6-topevent-circle' />").text(group.info.qText).css({ "background": conf.bg.top, "color": conf.tx.top, "font-size": conf.sizes.center + "px" });
                $topContainer.append($tag, $circle).on("click", function(){ self.selectValues(2, [group.info.qElemNumber], true); });
                $centerSide.append($topContainer);

                // 3. Renderiza Linhas da Direita
                group.rightRows.forEach(function(item) {
                    var $row = $("<div />", { class: "v6-flow-row" });
                    if (item.reat.qText && item.reat.qText !== "-") {
                        $row.append(createNode(item.reat.qText, conf.labels.b2, conf.bg.bTag, conf.bg.b, conf.tx.bTag, conf.tx.b, conf.sizes, 3, item.reat.qElemNumber, self, "v6-reat"));
                    }
                    $row.append(createNode(item.conseq.qText, conf.labels.c, conf.bg.cTag, conf.bg.c, conf.tx.cTag, conf.tx.c, conf.sizes, 4, item.conseq.qElemNumber, self, "v6-conseq"));
                    $rightSide.append($row);
                });
            });

            function createNode(text, label, tagBg, cardBg, tagColor, cardColor, sizes, dimIdx, elemIdx, ctx, className) {
                var $cont = $("<div />", { class: "v6-node-container " + className });
                var $tag = $("<div />", { class: "v6-node-tag", text: label }).css({ "background": tagBg, "color": tagColor, "font-size": sizes.tags + "px" });
                var $box = $("<div />", { class: "v6-node-content", text: text }).css({ "background": cardBg, "color": cardColor, "border-top": "3px solid " + tagBg, "font-size": sizes.cards + "px" });
                $cont.append($tag, $box).on("click", function(){ ctx.selectValues(dimIdx, [elemIdx], true); });
                return $cont;
            }

            // --- MOTOR DE REDE CANVAS DINÂMICO MULTI-RISCO V6 COM ORIENTAÇÃO POR ÁREA DE CONTEÚDO ---
            function drawV6Connections() {
                var ctx = $canvas[0].getContext("2d");
                var w = $contentArea.width();
                var h = $contentArea[0].scrollHeight; 
                
                $canvas.attr({ width: w, height: h });
                ctx.clearRect(0, 0, w, h);
                
                var cOff = $contentArea.offset();

                ctx.strokeStyle = conf.bg.line;
                ctx.lineWidth = 2;

                $wrapper.find(".v6-risk-group-block").each(function() {
                    var $block = $(this);
                    var $circle = $block.find(".v6-topevent-circle");
                    if (!$circle.length) return;

                    var circleOff = $circle.offset();
                    var tX = circleOff.left - cOff.left;
                    var tY = circleOff.top - cOff.top + $contentArea.scrollTop();
                    var tW = $circle.outerWidth();
                    var tH = $circle.outerHeight();

                    // Conexões da Esquerda internas
                    $block.find(".left .v6-flow-row").each(function() {
                        var $causa = $(this).find(".v6-causa .v6-node-content");
                        var $prev = $(this).find(".v6-prev .v6-node-content");

                        var outX, outY;

                        if ($prev.length) {
                            var cO = $causa.offset();
                            var pO = $prev.offset();

                            var cx = (cO.left - cOff.left) + $causa.outerWidth();
                            var cy = (cO.top - cOff.top) + ($causa.outerHeight() / 2) + $contentArea.scrollTop();
                            var px = pO.left - cOff.left;
                            var py = (pO.top - cOff.top) + ($prev.outerHeight() / 2) + $contentArea.scrollTop();

                            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(px, py); ctx.stroke();

                            outX = px + $prev.outerWidth();
                            outY = py;
                        } else {
                            var cO = $causa.offset();
                            outX = (cO.left - cOff.left) + $causa.outerWidth();
                            outY = (cO.top - cOff.top) + ($causa.outerHeight() / 2) + $contentArea.scrollTop();
                        }

                        ctx.beginPath(); ctx.moveTo(outX, outY); ctx.lineTo(tX, tY + (tH / 2)); ctx.stroke();
                    });

                    // Conexões da Direita internas
                    $block.find(".right .v6-flow-row").each(function() {
                        var $reat = $(this).find(".v6-reat .v6-node-content");
                        var $conseq = $(this).find(".v6-conseq .v6-node-content");

                        var inX, inY;

                        if ($reat.length) {
                            var rO = $reat.offset();
                            var cqO = $conseq.offset();

                            var rx = (rO.left - cOff.left) + $reat.outerWidth();
                            var ry = (rO.top - cOff.top) + ($reat.outerHeight() / 2) + $contentArea.scrollTop();
                            var cqx = cqO.left - cOff.left;
                            var cqy = (cqO.top - cOff.top) + ($conseq.outerHeight() / 2) + $contentArea.scrollTop();

                            ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(cqx, cqy); ctx.stroke();

                            inX = rO.left - cOff.left;
                            inY = (rO.top - cOff.top) + ($reat.outerHeight() / 2) + $contentArea.scrollTop();
                        } else {
                            var cqO = $conseq.offset();
                            inX = cqO.left - cOff.left;
                            inY = (cqO.top - cOff.top) + ($conseq.outerHeight() / 2) + $contentArea.scrollTop();
                        }

                        ctx.beginPath(); ctx.moveTo(tX + tW, tY + (tH / 2)); ctx.lineTo(inX, inY); ctx.stroke();
                    });
                });
            }

            // Recálculos de posicionamento do Canvas
            setTimeout(drawV6Connections, 350);
            $contentArea.off("scroll.v6").on("scroll.v6", drawV6Connections);
            $(window).off("resize.v6").on("resize.v6", drawV6Connections);
        }
    };
});