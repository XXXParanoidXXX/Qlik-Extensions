// JavaScript
/**
 * HEATMAP JHUAN V14 - Mecanismo de Renderização e Interface Visual (DOM)
 */
define( [ "jquery" ], function ( $ ) {
    'use strict';

    return {
        render: function ( $element, processedData, layout, self, controller ) {
            $element.empty();

            // Mapeamento e fallback seguro de configurações do usuário
            var vars = layout.vars || {};
            var showTutorialBtn = vars.showTutorialBtn !== false;
            var labelX = vars.labelX || "Impacto";
            var labelY = vars.labelY || "Probabilidade";
            var axisXPosition = vars.axisXPosition || "bottom";
            var axisYPosition = vars.axisYPosition || "left";
            var fSizeAxis = vars.fontSizeAxis || 14;
            var colorAxis = vars.colorAxis || "#2c3e50";
            var hBg = vars.headerBgColor || "#eaeded";
            var hFont = vars.headerFontColor || "#555555";
            var fSizeHeaders = vars.fontSizeHeaders || 14;
            var sizeMode = vars.sizeMode || "auto";
            var manualCellSize = vars.cellSize || 65;
            var fSizeCells = vars.fontSizeCells || 22;
            var gridSpacing = vars.gridSpacing !== undefined ? vars.gridSpacing : 6;
            var halfGap = gridSpacing / 2;
            var cLow = vars.colorLow || "#2ecc71";
            var cMed = vars.colorMedium || "#f1c40f";
            var cHigh = vars.colorHigh || "#e67e22";
            var cCrit = vars.colorCritical || "#e74c3c";
            var enableTooltip = vars.enableTooltip !== false; 
            var tooltipHtmlConfig = vars.tooltipHtml || "";
            var enableAnimations = vars.enableAnimations !== false;
            var showLegend = vars.showLegend || false;
            var legendPosition = vars.legendPosition || "top";
            var legendTitle = vars.legendTitle || "Classificação de Risco";
            var txtLow = vars.legendTextLow || "Risco Baixo";
            var txtMed = vars.legendTextMedium || "Risco Médio";
            var txtHigh = vars.legendTextHigh || "Risco Alto";
            var txtCrit = vars.legendTextCritical || "Risco Crítico";

            // Criação centralizada do elemento singleton de Tooltip Flutuante na página
            var idExt = layout.qInfo.qId;
            var $tooltip = $('#rm-v14-tooltip');
            if (enableTooltip && $tooltip.length === 0) {
                $('body').append('<div id="rm-v14-tooltip" style="position:fixed; display:none; background:rgba(15, 23, 42, 0.95); color:#fff; padding:12px 16px; border-radius:6px; font-family:\'Segoe UI\', sans-serif; font-size:13px; z-index:99999; pointer-events:none; box-shadow:0 10px 15px -3px rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1); line-height: 1.5;"></div>');
                $tooltip = $('#rm-v14-tooltip');
            }

            // Geração de folha de estilo inline e regras de layout desacopladas
            var html = "";
            html += "<style>";
            html += "  .v14-wrapper-" + idExt + " { display: flex; flex-direction: column; width: 100%; height: 100%; font-family: 'Segoe UI', Arial, sans-serif; box-sizing: border-box; overflow: hidden; position: relative; }";
            html += "  .v14-toolbar { display: flex; align-items: center; justify-content: flex-end; padding: 6px 12px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; min-height: 38px; box-sizing: border-box; gap: 10px; }";
            html += "  .v14-btn-tut { background: #1e293b; color: #ffffff; border: none; padding: 5px 12px; border-radius: 4px; font-size: 11px; font-weight: 600; cursor: pointer; transition: background 0.2s ease; display: flex; align-items: center; gap: 5px; }";
            html += "  .v14-btn-tut:hover { background: #334155; }";
            html += "  .v14-main-content { flex: 1; width: 100%; overflow: auto; display: flex; justify-content: center; align-items: center; position: relative; box-sizing: border-box; }";
            html += "  .rm-outer-wrapper { display: flex; box-sizing: border-box; width: 100%; height: 100%; padding: 15px; align-items: center; justify-content: center; gap: 20px; }";
            html += "  .rm-container { box-sizing: border-box; display: flex; justify-content: center; align-items: center; }";
            html += "  .rm-table { border-collapse: collapse; border-spacing: 0; table-layout: fixed; width: auto; height: auto; }";
            html += "  .rm-cell-wrapper, .rm-hdr-col-wrapper, .rm-hdr-row-wrapper { padding: " + halfGap + "px; box-sizing: border-box; }";
            html += "  .rm-axis-title-x { text-align: center; font-weight: 700; font-size: " + fSizeAxis + "px; color: " + colorAxis + "; padding: 4px; text-transform: uppercase; letter-spacing: 0.5px; }";
            html += "  .rm-axis-title-y-rotated { transform: translate(-50%, -50%) rotate(-90deg); white-space: nowrap; display: inline-block; position: absolute; top: 50%; left: 50%; text-transform: uppercase; letter-spacing: 0.5px; }";
            html += "  .rm-axis-title-y { position: relative; width: " + Math.max(35, fSizeAxis + 12) + "px; height: 100%; min-height: 50px; font-weight: 700; font-size: " + fSizeAxis + "px; color: " + colorAxis + "; }";
            html += "  .rm-hdr-col, .rm-hdr-row { width: " + manualCellSize + "px; height: " + manualCellSize + "px; font-size: " + fSizeHeaders + "px; font-weight: 700; border-radius: 4px; display: flex; align-items: center; justify-content: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background-color: " + hBg + "; color: " + hFont + "; box-sizing: border-box; }";
            html += "  .rm-cell { width: " + manualCellSize + "px; height: " + manualCellSize + "px; border-radius: 6px; position: relative; box-shadow: inset 0 0 10px rgba(0,0,0,0.06); display: flex; align-items: center; justify-content: center; overflow: hidden; box-sizing: border-box; " + (enableAnimations ? "transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s;" : "") + " }";
            html += "  .rm-clickable { cursor: pointer; }";
            html += "  .rm-clickable:hover { transform: scale(1.1); z-index: 10; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.15), 0 4px 6px -4px rgba(0,0,0,0.15); }";
            html += "  .rm-text-value { font-size: " + fSizeCells + "px; font-weight: 800; color: #ffffff; text-shadow: 0 1px 3px rgba(0,0,0,0.3); pointer-events: none; }";
            html += "  .rm-legend-box { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 6px; padding: 12px 16px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); min-width: 160px; box-sizing: border-box; }";
            html += "  .rm-legend-box-title { font-weight: 700; font-size: 11px; color: #64748b; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px; }";
            html += "  .rm-legend-item { display: flex; align-items: center; gap: 8px; font-size: 12px; font-weight: 500; color: #334155; padding: 2px 0; }";
            html += "  .rm-legend-color { width: 16px; height: 16px; border-radius: 4px; flex-shrink: 0; box-shadow: inset 0 0 2px rgba(0,0,0,0.1); }";
            
            // Folha CSS da Janela Modal Suspensa de Ajuda
            html += "  .v14-modal-overlay { position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(15, 23, 42, 0.6); z-index: 100000; display: none; align-items: center; justify-content: center; backdrop-filter: blur(2px); }";
            html += "  .v14-modal-card { background: #ffffff; width: 560px; max-width: 92%; border-radius: 8px; box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25); display: flex; flex-direction: column; max-height: 85%; overflow: hidden; border: 1px solid #e2e8f0; }";
            html += "  .v14-modal-header { padding: 14px 20px; background: #1e293b; color: #ffffff; display: flex; justify-content: space-between; align-items: center; }";
            html += "  .v14-modal-title { font-size: 14px; font-weight: 700; letter-spacing: 0.3px; display: flex; align-items: center; gap: 6px; }";
            html += "  .v14-modal-close { background: transparent; border: none; color: #94a3b8; font-size: 22px; cursor: pointer; line-height: 1; }";
            html += "  .v14-modal-close:hover { color: #ffffff; }";
            html += "  .v14-modal-body { padding: 20px; overflow-y: auto; font-size: 13px; color: #334155; line-height: 1.6; }";
            html += "  .v14-modal-section { margin-bottom: 16px; }";
            html += "  .v14-modal-section-title { font-weight: 700; color: #0f172a; margin-bottom: 6px; font-size: 13px; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px; text-transform: uppercase; letter-spacing: 0.3px; }";
            html += "  .v14-table-tut { width: 100%; border-collapse: collapse; margin: 8px 0; }";
            html += "  .v14-table-tut th, .v14-table-tut td { border: 1px solid #e2e8f0; padding: 6px 10px; text-align: left; }";
            html += "  .v14-table-tut th { background: #f8fafc; font-weight: 600; color: #475569; }";
            html += "</style>";

            html += "<div class='v14-wrapper-" + idExt + "'>";
            
            // Barra de ferramentas superior
            html += "  <div class='v14-toolbar'>";
            if ( showTutorialBtn ) {
                html += "    <button class='v14-btn-tut' id='btn-open-tut-" + idExt + "'>⚠️ Guia de Uso & Configuração</button>";
            }
            html += "  </div>";

            html += "  <div class='v14-main-content'>";

            // Renderização do Estado de Alerta/Incompleto caso faltem dimensões ou medidas
            if ( !processedData || !layout.qHyperCube || layout.qHyperCube.qDimensionInfo.length !== 3 || layout.qHyperCube.qMeasureInfo.length !== 1 ) {
                html += "    <div style='padding: 30px; color: #64748b; text-align: center; font-size: 13px;'>";
                html += "      <b style='font-size:14px; color:#1e293b;'>Configuração do HyperCube Inválida ou Pendente</b><br><br>";
                html += "      A extensão <b>Heatmap Jhuan V14</b> requer obrigatoriamente a seguinte ordem estrutural:<br><br>";
                html += "      <table class='v14-table-tut' style='max-width:400px; margin: 0 auto; font-size:12px;'>";
                html += "        <tr><th>Tipo</th><th>Posição</th><th>Descrição</th></tr>";
                html += "        <tr><td>Dimensão 1</td><td>1ª Posição</td><td>ID / Chave Primária do Risco</td></tr>";
                html += "        <tr><td>Dimensão 2</td><td>2ª Posição</td><td>Eixo X (Ex: Impacto Numérico)</td></tr>";
                html += "        <tr><td>Dimensão 3</td><td>3ª Posição</td><td>Eixo Y (Ex: Probabilidade Numérica)</td></tr>";
                html += "        <tr><td>Medida 1</td><td>1ª Métrica</td><td>Métrica de Cálculo (Ex: <code>Count(ID)</code>)</td></tr>";
                html += "      </table>";
                html += "    </div>";
                html += "  </div>"; // Fechamento v14-main-content
                html += buildTutorialModalHtml(idExt, labelX, labelY, txtLow, txtMed, txtHigh, txtCrit);
                html += "</div>"; // Fechamento v14-wrapper

                $element.append( html );
                bindTutorialEvents($element, idExt);
                return;
            }

            // Motor de Dimensionamento Dinâmico Automático
            if ( sizeMode === "auto" ) {
                var countCols = processedData.xAxisKeys.length + 2; 
                var countRows = processedData.yAxisKeys.length + 2; 
                var spaceCompensationW = showLegend ? (legendPosition === "left" || legendPosition === "right" ? 240 : 60) : 60;
                var spaceCompensationH = 40 + (showLegend && (legendPosition === "top" || legendPosition === "bottom") ? 100 : 40);

                var usableWidth = $element.width() - spaceCompensationW;
                var usableHeight = $element.height() - spaceCompensationH;

                var optimalSizeX = Math.floor((usableWidth - (countCols * gridSpacing)) / countCols);
                var optimalSizeY = Math.floor((usableHeight - (countRows * gridSpacing)) / countRows);
                
                var dynamicSize = Math.min(optimalSizeX, optimalSizeY); 
                if (dynamicSize < 32) { dynamicSize = 32; } 

                html += "<style>";
                html += " .v14-wrapper-" + idExt + " .rm-hdr-col, .v14-wrapper-" + idExt + " .rm-hdr-row, .v14-wrapper-" + idExt + " .rm-cell { width: " + dynamicSize + "px !important; height: " + dynamicSize + "px !important; }";
                html += "</style>";
            }

            // Gerenciamento da orientação estrutural baseado na legenda
            var wrapperFlexDirection = "column";
            if ( showLegend ) {
                if ( legendPosition === "left" ) wrapperFlexDirection = "row-reverse";
                if ( legendPosition === "right" ) wrapperFlexDirection = "row";
                if ( legendPosition === "top" ) wrapperFlexDirection = "column-reverse";
                if ( legendPosition === "bottom" ) wrapperFlexDirection = "column";
            }

            html += "<div class='rm-outer-wrapper' style='flex-direction: " + wrapperFlexDirection + ";'>";
            html += "<div class='rm-container'>";
            html += "<table class='rm-table'>";

            var rowTitleX = "<tr>";
            var rowHeaderX = "<tr>";

            if ( axisYPosition === "left" ) {
                rowTitleX += "<th colspan='2' style='background: transparent; border: none;'></th>";
                rowHeaderX += "<th style='background: transparent; border: none;'></th><th style='background: transparent; border: none;'></th>";
            }
            rowTitleX += "<th class='rm-axis-title-x' colspan='" + processedData.xAxisKeys.length + "'>" + labelX + "</th>";
            
            processedData.xAxisKeys.forEach( function ( xKey, idxX ) {
                var labelTextX = processedData.xMap[xKey].text;
                var colIdentifier = "col-" + idxX;
                rowHeaderX += "<th class='rm-hdr-col-wrapper' data-col='" + colIdentifier + "'>";
                rowHeaderX += "  <div class='rm-hdr-col' title='" + labelTextX + "'>" + labelTextX + "</div>";
                rowHeaderX += "</th>";
            } );
            
            if ( axisYPosition === "right" ) {
                rowTitleX += "<th colspan='2' style='background: transparent; border: none;'></th>";
                rowHeaderX += "<th style='background: transparent; border: none;'></th><th style='background: transparent; border: none;'></th>";
            }
            rowTitleX += "</tr>";
            rowHeaderX += "</tr>";

            if ( axisXPosition === "top" ) {
                html += "<thead>" + rowTitleX + rowHeaderX + "</thead>";
            }

            html += "<tbody>";

            processedData.yAxisKeys.forEach( function ( yKey, idxY ) {
                var rowIdentifier = "row-" + idxY;
                html += "<tr class='rm-data-row' data-row='" + rowIdentifier + "'>";
                
                if ( axisYPosition === "left" ) {
                    if ( idxY === 0 ) {
                        html += "<td class='rm-axis-title-y-wrapper' rowspan='" + processedData.yAxisKeys.length + "'>";
                        html += "  <div class='rm-axis-title-y'><span class='rm-axis-title-y-rotated'>" + labelY + "</span></div>";
                        html += "</td>";
                    }
                    var labelTextY = processedData.yMap[yKey].text;
                    html += "<td class='rm-hdr-row-wrapper' data-row='" + rowIdentifier + "'>";
                    html += "  <div class='rm-hdr-row' title='" + labelTextY + "'>" + labelTextY + "</div>";
                    html += "</td>";
                }

                processedData.xAxisKeys.forEach( function ( xKey, idxX ) {
                    var labelTextX = processedData.xMap[xKey].text;
                    var labelTextY = processedData.yMap[yKey].text;
                    var primaryCellKey = xKey + "||" + yKey;
                    var specificCellData = processedData.map[primaryCellKey];
                    var colIdentifier = "col-" + idxX;

                    var coordinateXNum = parseFloat(processedData.xMap[xKey].num);
                    var coordinateYNum = parseFloat(processedData.yMap[yKey].num);
                    
                    var targetBgColor = cLow;
                    var calculatedRiskId = "low";
                    var currentRiskLabel = txtLow;

                    // Cálculo algorítmico da distribuição dos quadrantes por severidade
                    if ( !isNaN( coordinateXNum ) && !isNaN( coordinateYNum ) ) {
                        var aggregateRiskScore = coordinateXNum + coordinateYNum;
                        if ( aggregateRiskScore <= 4 ) { targetBgColor = cLow; calculatedRiskId = "low"; currentRiskLabel = txtLow; }
                        else if ( aggregateRiskScore <= 6 ) { targetBgColor = cMed; calculatedRiskId = "med"; currentRiskLabel = txtMed; }
                        else if ( aggregateRiskScore <= 8 ) { targetBgColor = cHigh; calculatedRiskId = "high"; currentRiskLabel = txtHigh; }
                        else { targetBgColor = cCrit; calculatedRiskId = "crit"; currentRiskLabel = txtCrit; }
                    }

                    var standardTitleTooltip = enableTooltip ? "" : " title='" + labelTextX + " x " + labelTextY + " &#10;Risco: " + currentRiskLabel + " &#10;Total: " + (specificCellData ? specificCellData.num : 0) + "'";
                    var cellMetadataAttrs = " data-risk='" + calculatedRiskId + "' data-riskname='" + currentRiskLabel + "' data-xlabel='" + labelTextX + "' data-ylabel='" + labelTextY + "' data-qty='" + (specificCellData ? specificCellData.num : 0) + "'";

                    html += "<td class='rm-cell-wrapper' data-col='" + colIdentifier + "' data-row='" + rowIdentifier + "'>";
                    if ( specificCellData ) {
                        var parseXJson = JSON.stringify(specificCellData.xElemNumbers).replace(/"/g, '&quot;');
                        var parseYJson = JSON.stringify(specificCellData.yElemNumbers).replace(/"/g, '&quot;');
                        html += "  <div class='rm-cell rm-clickable' data-xtext='" + parseXJson + "' data-ytext='" + parseYJson + "'" + cellMetadataAttrs + standardTitleTooltip + " style='background-color: " + targetBgColor + ";'>";
                        html += "    <span class='rm-text-value'>" + specificCellData.num + "</span>";
                        html += "  </div>";
                    } else {
                        html += "  <div class='rm-cell' " + cellMetadataAttrs + standardTitleTooltip + " style='background-color: " + targetBgColor + "; opacity: 0.85;'>";
                        html += "    <span class='rm-text-value' style='color: rgba(255,255,255,0.25); font-size: 14px;'>-</span>";
                        html += "  </div>";
                    }
                    html += "</td>";
                } );

                if ( axisYPosition === "right" ) {
                    var labelTextY = processedData.yMap[yKey].text;
                    html += "<td class='rm-hdr-row-wrapper' data-row='" + rowIdentifier + "'>";
                    html += "  <div class='rm-hdr-row' title='" + labelTextY + "'>" + labelTextY + "</div>";
                    html += "</td>";
                    if ( idxY === 0 ) {
                        html += "<td class='rm-axis-title-y-wrapper' rowspan='" + processedData.yAxisKeys.length + "'>";
                        html += "  <div class='rm-axis-title-y'><span class='rm-axis-title-y-rotated'>" + labelY + "</span></div>";
                        html += "</td>";
                    }
                }

                html += "</tr>";
            } );

            html += "</tbody>";

            if ( axisXPosition === "bottom" ) {
                html += "<tfoot>" + rowHeaderX + rowTitleX + "</tfoot>";
            }

            html += "</table>";
            html += "</div>";

            // Montagem condicional do card de legenda externa
            if ( showLegend ) {
                var legendIsHorizontal = (legendPosition === "top" || legendPosition === "bottom");
                var blockLayoutStyles = legendIsHorizontal ? "display: flex; flex-direction: row; gap: 18px; justify-content: center;" : "display: flex; flex-direction: column; gap: 6px;";
                
                html += "<div class='rm-legend-box'>";
                html += "  <div class='rm-legend-box-title' style='" + (legendIsHorizontal ? "text-align: center;" : "") + "'>" + legendTitle + "</div>";
                html += "  <div style='" + blockLayoutStyles + "'>";
                html += "    <div class='rm-legend-item'><div class='rm-legend-color' style='background-color:" + cLow + ";'></div><span>" + txtLow + "</span></div>";
                html += "    <div class='rm-legend-item'><div class='rm-legend-color' style='background-color:" + cMed + ";'></div><span>" + txtMed + "</span></div>";
                html += "    <div class='rm-legend-item'><div class='rm-legend-color' style='background-color:" + cHigh + ";'></div><span>" + txtHigh + "</span></div>";
                html += "    <div class='rm-legend-item'><div class='rm-legend-color' style='background-color:" + cCrit + ";'></div><span>" + txtCrit + "</span></div>";
                html += "  </div>";
                html += "</div>";
            }

            html += "</div>"; // Fechamento de rm-outer-wrapper
            html += "</div>"; // Fechamento de v14-main-content
            
            // Injeção do bloco DOM oculto da janela de tutorial
            html += buildTutorialModalHtml(idExt, labelX, labelY, txtLow, txtMed, txtHigh, txtCrit);
            html += "</div>"; // Fechamento de v14-wrapper

            $element.append( html );

            // Vinculação de eventos ativos via JQuery para controle de janelas e filtros
            bindTutorialEvents($element, idExt);

            $element.find( '.rm-clickable' ).on( 'click', function () {
                var arrayXElems = JSON.parse( $( this ).attr( 'data-xtext' ) );
                var arrayYElems = JSON.parse( $( this ).attr( 'data-ytext' ) );
                controller.makeSelections( self, arrayXElems, arrayYElems );
            } );

            // Escuta ativa de mouse para posicionamento milimétrico do tooltip customizado
            if (enableTooltip) {
                $element.find('.rm-cell').on('mouseenter', function(ev) {
                    var metaX = $(this).attr('data-xlabel');
                    var metaY = $(this).attr('data-ylabel');
                    var metaRiskName = $(this).attr('data-riskname');
                    var metaQty = $(this).attr('data-qty');
                    
                    var finalTooltipHtml = "";
                    if (tooltipHtmlConfig.trim() !== "") {
                        finalTooltipHtml = tooltipHtmlConfig
                            .replace(/\{xLabel\}/g, metaX)
                            .replace(/\{yLabel\}/g, metaY)
                            .replace(/\{riskName\}/g, metaRiskName)
                            .replace(/\{qty\}/g, metaQty);
                    } else {
                        finalTooltipHtml += "<div style='margin-bottom:3px;'><span style='color:#94a3b8;'>" + labelX + ":</span> <b>" + metaX + "</b></div>";
                        finalTooltipHtml += "<div style='margin-bottom:5px;'><span style='color:#94a3b8;'>" + labelY + ":</span> <b>" + metaY + "</b></div>";
                        finalTooltipHtml += "<div style='margin-bottom:5px; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:4px;'><span style='color:#94a3b8;'>Classificação:</span> <b>" + metaRiskName + "</b></div>";
                        finalTooltipHtml += "<div style='font-size: 13px;'><span style='color:#38bdf8;'>Quantidade:</span> <b>" + metaQty + "</b></div>";
                    }

                    $tooltip.html(finalTooltipHtml);
                    $tooltip.css({ top: ev.clientY + 12, left: ev.clientX + 12, display: 'block', opacity: 1 });
                }).on('mousemove', function(ev) {
                    var computedLeft = ev.clientX + 12;
                    // Prevenção de estouro lateral da janela de visualização do navegador
                    if (computedLeft + $tooltip.outerWidth() > $(window).width()) { 
                        computedLeft = ev.clientX - $tooltip.outerWidth() - 8; 
                    }
                    $tooltip.css({ top: ev.clientY + 12, left: computedLeft });
                }).on('mouseleave', function() {
                    $tooltip.css({ opacity: 0 });
                    setTimeout(function() { if ($tooltip.css('opacity') == 0) $tooltip.css({display: 'none'}); }, 140);
                });
            }

            // Construtor HTML Isolado para o Painel de Tutorial Interno
            function buildTutorialModalHtml(id, lx, ly, tl, tm, th, tc) {
                var m = "";
                m += "<div class='v14-modal-overlay' id='modal-tut-" + id + "'>";
                m += "  <div class='v14-modal-card'>";
                m += "    <div class='v14-modal-header'>";
                m += "      <span class='v14-modal-title'>ℹ️ Documentação Interna - Heatmap V14</span>";
                m += "      <button class='v14-modal-close' id='modal-close-" + id + "'>&times;</button>";
                m += "    </div>";
                m += "    <div class='v14-modal-body'>";
                m += "      <div class='v14-modal-section'>";
                m += "        <div class='v14-modal-section-title'>1. Requisitos do Modelo de Dados</div>";
                m += "        Para o correto funcionamento do grid matricial responsivo, configure exatamente:<br>";
                m += "        • <b>Dimensão 1:</b> ID/Chave identificadora exclusiva do registro de risco.<br>";
                m += "        • <b>Dimensão 2:</b> Rótulo do Eixo X (Mapeado para " + lx + ").<br>";
                m += "        • <b>Dimensão 3:</b> Rótulo do Eixo Y (Mapeado para " + ly + ").<br>";
                m += "        • <b>Medida 1:</b> Expressão de contagem ou cálculo (Exemplo: <code>Count([ID Risco])</code>).";
                m += "      </div>";
                m += "      <div class='v14-modal-section'>";
                m += "        <div class='v14-modal-section-title'>2. Regra Matemática de Distribuição</div>";
                m += "        A criticidade e coloração de fundo das células obedecem à soma aritmética dos valores numéricos contidos nos eixos (Soma = Valor Numérico X + Valor Numérico Y):<br>";
                m += "        • <b>Soma &le; 4:</b> " + tl + " (Verde)<br>";
                m += "        • <b>Soma &le; 6:</b> " + tm + " (Amarelo)<br>";
                m += "        • <b>Soma &le; 8:</b> " + th + " (Laranja)<br>";
                m += "        • <b>Soma &gt; 8:</b> " + tc + " (Vermelho)";
                m += "      </div>";
                m += "      <div class='v14-modal-section'>";
                m += "        <div class='v14-modal-section-title'>3. Filtros Associativos Dinâmicos</div>";
                m += "        Ao clicar em qualquer quadrante populado, o motor associativo efetua seleções lógicas simultâneas nas duas dimensões correspondentes (Eixo X e Eixo Y), filtrando nativamente todo o painel Qlik Sense.";
                m += "      </div>";
                m += "    </div>";
                m += "  </div>";
                m += "</div>";
                return m;
            }

            // Gerenciador de eventos e escutas locais para abertura/fechamento do Modal
            function bindTutorialEvents($ctx, id) {
                $ctx.find('#btn-open-tut-' + id).on('click', function() {
                    $ctx.find('#modal-tut-' + id).css('display', 'flex');
                });
                $ctx.find('#modal-close-' + id).on('click', function() {
                    $ctx.find('#modal-tut-' + id).css('display', 'none');
                });
                $ctx.find('#modal-tut-' + id).on('click', function(e) {
                    if ($(e.target).hasClass('v14-modal-overlay')) {
                        $(this).css('display', 'none');
                    }
                });
            }
        }
    };
} );