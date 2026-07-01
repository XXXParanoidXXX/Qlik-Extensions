// JavaScript
/**
 * HEATMAP JHUAN V14 - Configuração do Painel de Propriedades (Accordion)
 */
define( [], function () {
    'use strict';

    // Regras rígidas para inserção de dimensões
    var dimensions = {
        uses: "dimensions",
        min: 3,
        max: 3,
        description: "Estrutura obrigatória: 1º ID/Chave do Risco, 2º Classificação Eixo X, 3º Classificação Eixo Y"
    };

    // Regras rígidas para inserção de medidas
    var measures = {
        uses: "measures",
        min: 1,
        max: 1,
        description: "Métrica agregada indicadora (Ex: Count(ID_Risco))"
    };

    var sorting = {
        uses: "sorting"
    };

    var addons = {
        uses: "addons",
        items: {
            dataHandling: {
                uses: "dataHandling"
            }
        }
    };

    // Controle de ativação/visibilidade da barra de ferramentas e tutorial
    var configTutorial = {
        type: "items",
        label: "Configuração do Tutorial",
        items: {
            showTutorialBtn: {
                ref: "vars.showTutorialBtn",
                label: "Exibir Botão de Guia/Tutorial",
                type: "boolean",
                component: "switch",
                options: [
                    { value: true, label: "Ativado" },
                    { value: false, label: "Desativado" }
                ],
                defaultValue: true
            }
        }
    };

    var uxSettings = {
        type: "items",
        label: "Interatividade e UX",
        items: {
            enableTooltip: {
                ref: "vars.enableTooltip",
                label: "Ativar Tooltip Dinâmico",
                type: "boolean",
                component: "switch",
                options: [ { value: true, label: "Ativado" }, { value: false, label: "Desativado" } ],
                defaultValue: true
            },
            tooltipHtml: {
                ref: "vars.tooltipHtml",
                label: "HTML Personalizado para o Tooltip (Opcional)",
                type: "string",
                component: "textarea",
                rows: 5,
                defaultValue: "",
                show: function(data) { return data.vars && data.vars.enableTooltip; },
                description: "Tokens mapeados: {xLabel}, {yLabel}, {riskName}, {qty}"
            },
            enableAnimations: {
                ref: "vars.enableAnimations",
                label: "Ativar Animações CSS",
                type: "boolean",
                component: "switch",
                options: [ { value: true, label: "Ativado" }, { value: false, label: "Desativado" } ],
                defaultValue: true
            }
        }
    };

    var configEixos = {
        type: "items",
        label: "Configuração dos Eixos",
        items: {
            labelX: { ref: "vars.labelX", label: "Texto do Eixo X", type: "string", expression: "optional", defaultValue: "Impacto" },
            labelY: { ref: "vars.labelY", label: "Texto do Eixo Y", type: "string", expression: "optional", defaultValue: "Probabilidade" },
            axisXPosition: {
                ref: "vars.axisXPosition",
                label: "Alinhamento do Eixo X",
                type: "string",
                component: "dropdown",
                options: [
                    { value: "bottom", label: "Inferior (Padrão)" },
                    { value: "top", label: "Superior" }
                ],
                defaultValue: "bottom"
            },
            axisYPosition: {
                ref: "vars.axisYPosition",
                label: "Alinhamento do Eixo Y",
                type: "string",
                component: "dropdown",
                options: [
                    { value: "left", label: "Esquerda (Padrão)" },
                    { value: "right", label: "Direita" }
                ],
                defaultValue: "left"
            }
        }
    };

    var configEstilos = {
        type: "items",
        label: "Estilos Gerais",
        items: {
            headerBgColor: { ref: "vars.headerBgColor", label: "Fundo dos Rótulos das Linhas/Colunas", type: "string", expression: "optional", defaultValue: "#eaeded" },
            headerFontColor: { ref: "vars.headerFontColor", label: "Texto dos Rótulos das Linhas/Colunas", type: "string", expression: "optional", defaultValue: "#555555" },
            colorAxis: { ref: "vars.colorAxis", label: "Cor dos Títulos Principais dos Eixos", type: "string", expression: "optional", defaultValue: "#2c3e50" },
            fontSizeAxis: { ref: "vars.fontSizeAxis", label: "Fonte dos Títulos dos Eixos (px)", type: "integer", defaultValue: 14 },
            fontSizeHeaders: { ref: "vars.fontSizeHeaders", label: "Fonte dos Rótulos (px)", type: "integer", defaultValue: 14 },
            fontSizeCells: { ref: "vars.fontSizeCells", label: "Fonte dos Valores das Células (px)", type: "integer", defaultValue: 22 },
            sizeMode: {
                ref: "vars.sizeMode",
                label: "Dimensionamento da Grade",
                type: "string",
                component: "dropdown",
                options: [
                    { value: "auto", label: "Automático (Responsivo)" },
                    { value: "manual", label: "Manual (Tamanho Fixo)" }
                ],
                defaultValue: "auto"
            },
            cellSize: {
                ref: "vars.cellSize",
                label: "Tamanho de Cada Quadrante (px)",
                type: "integer",
                defaultValue: 65,
                show: function(data) { return data.vars && data.vars.sizeMode === "manual"; }
            },
            gridSpacing: {
                ref: "vars.gridSpacing",
                label: "Espaçamento Interno Grid (px)",
                type: "number",
                component: "slider",
                min: 0,
                max: 30,
                step: 1,
                defaultValue: 6
            }
        }
    };

    var configCores = {
        type: "items",
        label: "Cores da Matriz",
        items: {
            colorLow: { ref: "vars.colorLow", label: "Cor - Risco Baixo", type: "string", expression: "optional", defaultValue: "#2ecc71" },
            colorMedium: { ref: "vars.colorMedium", label: "Cor - Risco Médio", type: "string", expression: "optional", defaultValue: "#f1c40f" },
            colorHigh: { ref: "vars.colorHigh", label: "Cor - Risco Alto", type: "string", expression: "optional", defaultValue: "#e67e22" },
            colorCritical: { ref: "vars.colorCritical", label: "Cor - Risco Crítico", type: "string", expression: "optional", defaultValue: "#e74c3c" }
        }
    };

    var configLegenda = {
        type: "items",
        label: "Bloco de Legenda",
        items: {
            showLegend: {
                ref: "vars.showLegend",
                label: "Ativar Bloco de Legenda",
                type: "boolean",
                defaultValue: true
            },
            legendPosition: {
                ref: "vars.legendPosition",
                label: "Posição da Legenda",
                type: "string",
                component: "dropdown",
                options: [
                    { value: "top", label: "Superior" },
                    { value: "bottom", label: "Inferior" },
                    { value: "right", label: "Direita" },
                    { value: "left", label: "Esquerda" }
                ],
                defaultValue: "top",
                show: function(data) { return data.vars && data.vars.showLegend; }
            },
            legendTitle: { ref: "vars.legendTitle", label: "Título do Card", type: "string", expression: "optional", defaultValue: "Classificação de Risco", show: function(data) { return data.vars && data.vars.showLegend; } },
            legendTextLow: { ref: "vars.legendTextLow", label: "Label - Risco Baixo", type: "string", expression: "optional", defaultValue: "Risco Baixo", show: function(data) { return data.vars && data.vars.showLegend; } },
            legendTextMedium: { ref: "vars.legendTextMedium", label: "Label - Risco Médio", type: "string", expression: "optional", defaultValue: "Risco Médio", show: function(data) { return data.vars && data.vars.showLegend; } },
            legendTextHigh: { ref: "vars.legendTextHigh", label: "Label - Risco Alto", type: "string", expression: "optional", defaultValue: "Risco Alto", show: function(data) { return data.vars && data.vars.showLegend; } },
            legendTextCritical: { ref: "vars.legendTextCritical", label: "Label - Risco Crítico", type: "string", expression: "optional", defaultValue: "Risco Crítico", show: function(data) { return data.vars && data.vars.showLegend; } }
        }
    };

    var appearanceSection = {
        uses: "settings",
        items: {
            configTutorial: configTutorial,
            uxSettings: uxSettings,
            configEixos: configEixos,
            configEstilos: configEstilos,
            configCores: configCores,
            configLegenda: configLegenda
        }
    };

    return {
        type: "items",
        component: "accordion",
        items: {
            dimensions: dimensions,
            measures: measures,
            sorting: sorting,
            addons: addons,
            appearance: appearanceSection
        }
    };
} );