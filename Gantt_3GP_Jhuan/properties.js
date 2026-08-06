/**
 * Arquivo do Painel de Configurações / Propriedades do Qlik Sense (V51)
 */
define([], function () {
    return {
        type: "items",
        component: "accordion",
        items: {
            dimensions: { 
                uses: "dimensions", 
                min: 1, 
                max: 5 
            },
            measures: { 
                uses: "measures", 
                min: 2, 
                max: 5 
            },
            sorting: { 
                uses: "sorting" 
            },
            appearance: {
                uses: "settings",
                items: {
                    ganttSettings: {
                        type: "items",
                        label: "Configurações do Gantt",
                        items: {
                            showToolbar: {
                                ref: "props.showToolbar",
                                type: "boolean",
                                label: "Exibir Cabeçalho (Ferramentas/Filtros)",
                                defaultValue: true
                            },
                            showTutorialButton: {
                                ref: "props.showTutorialButton",
                                type: "boolean",
                                label: "Exibir Botão de Tutorial Informativo",
                                defaultValue: false
                            },
                            enableEditing: {
                                ref: "props.enableEditing",
                                type: "boolean",
                                label: "Ativar Edição Dinâmica Interativa (Arrastar/Modal)",
                                defaultValue: true
                            },
                            showResetButton: {
                                ref: "props.showResetButton",
                                type: "boolean",
                                label: "Exibir Botão de Resetar Alterações",
                                defaultValue: true,
                                show: function (data) {
                                    return data.props && data.props.enableEditing !== false;
                                }
                            },
                            defaultZoom: {
                                ref: "props.defaultZoom",
                                type: "number",
                                component: "dropdown",
                                label: "Zoom Inicial Padrão",
                                options: [
                                    { value: 1, label: "Ultra Mínimo (Anos / Trimestres)" },
                                    { value: 2, label: "Mínimo (Anos / Meses)" },
                                    { value: 3, label: "Médio (Meses / Semanas)" },
                                    { value: 4, label: "Máximo (Dias e Meses Detalhados)" }
                                ],
                                defaultValue: 1
                            },
                            customMinDate: { ref: "props.customMinDate", label: "Data Limite Inicial (DD/MM/AAAA ou Expressão)", type: "string", expression: "optional", defaultValue: "" },
                            customMaxDate: { ref: "props.customMaxDate", label: "Data Limite Final (DD/MM/AAAA ou Expressão)", type: "string", expression: "optional", defaultValue: "" },
                            fontSizeTasks: { ref: "props.fontSizeTasks", type: "integer", label: "Tamanho da Fonte das Tarefas (px)", defaultValue: 12 },
                            hasProgress: { ref: "props.hasProgress", type: "boolean", label: "Possui Medida de Execução Real", defaultValue: true },
                            dashTodayLine: { ref: "props.dashTodayLine", type: "boolean", label: "Linha de Hoje Pontilhada (Vermelha)", defaultValue: false }
                        }
                    },
                    expectedLineSettings: {
                        type: "items",
                        label: "Configurações da Linha Esperada (%)",
                        items: {
                            showExpectedLine: { 
                                ref: "props.showExpectedLine", 
                                type: "boolean", 
                                label: "Exibir Linha do Percentual Esperado", 
                                defaultValue: true 
                            },
                            colorExpected: { 
                                ref: "props.colorExpected", 
                                label: "Cor da Linha Esperada (HEX ou Nome)", 
                                type: "string", 
                                defaultValue: "#ffeb3b",
                                show: function (data) {
                                    return data.props && data.props.showExpectedLine !== false;
                                }
                            },
                            widthExpected: { 
                                ref: "props.widthExpected", 
                                label: "Espessura da Linha (px)", 
                                type: "integer", 
                                defaultValue: 2,
                                show: function (data) {
                                    return data.props && data.props.showExpectedLine !== false;
                                }
                            },
                            styleExpected: {
                                ref: "props.styleExpected",
                                component: "dropdown",
                                label: "Estilo da Linha Esperada",
                                options: [
                                    { value: "solid", label: "Sólida / Lisa" },
                                    { value: "dashed", label: "Tracejada" },
                                    { value: "dotted", label: "Pontilhada" }
                                ],
                                defaultValue: "dashed",
                                show: function (data) {
                                    return data.props && data.props.showExpectedLine !== false;
                                }
                            }
                        }
                    },
                    dependencySettings: {
                        type: "items",
                        label: "Configurações de Dependência por Tipo",
                        items: {
                            headerTI: { component: "text", label: "--- Término ao Início (TI) ---" },
                            colorTI: { ref: "props.colorTI", label: "Cor da Seta TI", type: "string", defaultValue: "#ff5722" },
                            widthTI: { ref: "props.widthTI", label: "Espessura TI (px)", type: "integer", defaultValue: 2 },
                            styleTI: {
                                ref: "props.styleTI",
                                component: "dropdown",
                                label: "Estilo da Linha TI",
                                options: [{ value: "solid", label: "Sólida" }, { value: "dashed", label: "Tracejada" }],
                                defaultValue: "solid"
                            },
                            headerII: { component: "text", label: "--- Início ao Início (II) ---" },
                            colorII: { ref: "props.colorII", label: "Cor da Seta II", type: "string", defaultValue: "#33ff57" },
                            widthII: { ref: "props.widthII", label: "Espessura II (px)", type: "integer", defaultValue: 2 },
                            styleII: {
                                ref: "props.styleII",
                                component: "dropdown",
                                label: "Estilo da Linha II",
                                options: [{ value: "solid", label: "Sólida" }, { value: "dashed", label: "Tracejada" }],
                                defaultValue: "solid"
                            },
                            headerTT: { component: "text", label: "--- Término ao Término (TT) ---" },
                            colorTT: { ref: "props.colorTT", label: "Cor da Seta TT", type: "string", defaultValue: "#3357ff" },
                            widthTT: { ref: "props.widthTT", label: "Espessura TT (px)", type: "integer", defaultValue: 2 },
                            styleTT: {
                                ref: "props.styleTT",
                                component: "dropdown",
                                label: "Estilo da Linha TT",
                                options: [{ value: "solid", label: "Sólida" }, { value: "dashed", label: "Tracejada" }],
                                defaultValue: "solid"
                            },
                            headerIT: { component: "text", label: "--- Início ao Término (IT) ---" },
                            colorIT: { ref: "props.colorIT", label: "Cor da Seta IT", type: "string", defaultValue: "#f3ff33" },
                            widthIT: { ref: "props.widthIT", label: "Espessura IT (px)", type: "integer", defaultValue: 2 },
                            styleIT: {
                                ref: "props.styleIT",
                                component: "dropdown",
                                label: "Estilo da Linha IT",
                                options: [{ value: "solid", label: "Sólida" }, { value: "dashed", label: "Tracejada" }],
                                defaultValue: "solid"
                            }
                        }
                    },
                    colorSettings: {
                        type: "items",
                        label: "Configurações de Cores por Nível",
                        items: {
                            colorDim1: { ref: "props.colorDim1", type: "string", label: "Nível 1 - Cor Fixa HEX", defaultValue: "#1f4e78" },
                            colorExpDim1: { ref: "qHyperCubeDef.qDimensions.0.qAttributeExpressions.0.qExpression", label: "Nível 1 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" },
                            colorDim2: { ref: "props.colorDim2", type: "string", label: "Nível 2 - Cor Fixa HEX", defaultValue: "#2f75b5" },
                            colorExpDim2: { ref: "qHyperCubeDef.qDimensions.1.qAttributeExpressions.0.qExpression", label: "Nível 2 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" },
                            colorDim3: { ref: "props.colorDim3", type: "string", label: "Nível 3 - Cor Fixa HEX", defaultValue: "#5b9bd5" },
                            colorExpDim3: { ref: "qHyperCubeDef.qDimensions.2.qAttributeExpressions.0.qExpression", label: "Nível 3 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" },
                            colorDim4: { ref: "props.colorDim4", type: "string", label: "Nível 4 - Cor Fixa HEX", defaultValue: "#9bc2e6" },
                            colorExpDim4: { ref: "qHyperCubeDef.qDimensions.3.qAttributeExpressions.0.qExpression", label: "Nível 4 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" },
                            colorDim5: { ref: "props.colorDim5", type: "string", label: "Nível 5 - Cor Fixa HEX", defaultValue: "#d9e1f2" },
                            colorExpDim5: { ref: "qHyperCubeDef.qDimensions.4.qAttributeExpressions.0.qExpression", label: "Nível 5 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" }
                        }
                    },
                    tooltipSettings: {
                        type: "items",
                        label: "Configurações do Tooltip",
                        items: {
                            enableTooltip: { ref: "props.enableTooltip", type: "boolean", label: "Ativar Tooltip Geral", defaultValue: true },
                            tooltipTemplate: { ref: "props.tooltipTemplate", label: "Template HTML Customizado", type: "string", component: "textarea", expression: "optional", defaultValue: "<b>{{name}}</b><br/>Início: {{start}}<br/>Fim: {{end}}<br/>Execução Real: {{progress}}%<br/>Esperado: {{expected}}%" }
                        }
                    }
                }
            }
        }
    };
});