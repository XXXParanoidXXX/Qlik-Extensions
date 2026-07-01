// JavaScript
// Definição do painel de propriedades da extensão (Módulo de Configuração Lateral do Qlik Sense)
define([], function () {
    return {
        // Define o tipo principal de componente como uma coleção de itens
        type: "items",
        // Renderiza o menu lateral utilizando o formato "accordion" (seções expansíveis)
        component: "accordion",
        items: {
            // Seção de Definição das Dimensões da Extensão (Hierarquia do Gantt de 1 a 5 níveis)
            dimensions: { 
                uses: "dimensions", 
                min: 1, 
                max: 5 
            },
            // Seção de Definição das Medidas da Extensão (Mínimo 2: Início e Fim. Máximo 5 para Progressão e Dependência)
            measures: { 
                uses: "measures", 
                min: 2, 
                max: 5 
            },
            // Habilita as propriedades nativas de ordenação do Qlik Sense
            sorting: { 
                uses: "sorting" 
            },
            // Seção de Configurações Visuais e de Aparência customizadas da Extensão
            appearance: {
                uses: "settings",
                items: {
                    // Agrupamento: Configurações Gerais do Comportamento do Gráfico
                    ganttSettings: {
                        type: "items",
                        label: "Configurações do Gantt",
                        items: {
                            // Chave liga/desliga para exibir ou ocultar toda a barra de ferramentas superior
                            showToolbar: {
                                ref: "props.showToolbar",
                                type: "boolean",
                                label: "Exibir Cabeçalho (Ferramentas/Filtros)",
                                defaultValue: true
                            },
                            // NOVA MELHORIA V44: Chave liga/desliga específica para o botão do Tutorial Interno
                            showTutorialButton: {
                                ref: "props.showTutorialButton",
                                type: "boolean",
                                label: "Exibir Botão de Tutorial Informativo",
                                defaultValue: false
                            },
                            // Menu dropdown para definir a escala padrão de visualização do tempo (Zoom inicial)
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
                            // Definição de limites de datas customizados via string estática ou expressão Qlik
                            customMinDate: { ref: "props.customMinDate", label: "Data Limite Inicial (DD/MM/AAAA ou Expressão)", type: "string", expression: "optional", defaultValue: "" },
                            customMaxDate: { ref: "props.customMaxDate", label: "Data Limite Final (DD/MM/AAAA ou Expressão)", type: "string", expression: "optional", defaultValue: "" },
                            // Ajuste do tamanho de texto das linhas de tarefas expostas no painel esquerdo
                            fontSizeTasks: { ref: "props.fontSizeTasks", type: "integer", label: "Tamanho da Fonte (px)", defaultValue: 12 },
                            // Habilita ou desabilita o desenho da barra interna de progresso (Percentual de execução)
                            hasProgress: { ref: "props.hasProgress", type: "boolean", label: "Possui Medida de Execução", defaultValue: true },
                            // Altera o comportamento visual da linha indicadora do dia atual (Hoje) para pontilhada
                            dashTodayLine: { ref: "props.dashTodayLine", type: "boolean", label: "Linha de Hoje Pontilhada (Vermelha)", defaultValue: false }
                        }
                    },
                    // Agrupamento: Customização de Cores e Estilos de Setas de Dependência Cronológica
                    dependencySettings: {
                        type: "items",
                        label: "Configurações de Dependência por Tipo",
                        items: {
                            // Configurações para Vínculo do tipo Término ao Início (TI)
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
                            // Configurações para Vínculo do tipo Início ao Início (II)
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
                            // Configurações para Vínculo do tipo Término ao Término (TT)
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
                            // Configurações para Vínculo do tipo Início ao Término (IT)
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
                    // Agrupamento: Definição de Paleta de Cores Estáticas vs Expressões por Nível Hierárquico
                    colorSettings: {
                        type: "items",
                        label: "Configurações de Cores por Nível",
                        items: {
                            // Nível 1 (Macro Agrupador Principal)
                            colorDim1: { ref: "props.colorDim1", type: "string", label: "Nível 1 - Cor Fixa HEX", defaultValue: "#1f4e78" },
                            colorExpDim1: { ref: "qHyperCubeDef.qDimensions.0.qAttributeExpressions.0.qExpression", label: "Nível 1 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" },
                            // Nível 2 (Sub-agrupadores secundários)
                            colorDim2: { ref: "props.colorDim2", type: "string", label: "Nível 2 - Cor Fixa HEX", defaultValue: "#2f75b5" },
                            colorExpDim2: { ref: "qHyperCubeDef.qDimensions.1.qAttributeExpressions.0.qExpression", label: "Nível 2 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" },
                            // Nível 3 (Demandas ou entregas intermediárias)
                            colorDim3: { ref: "props.colorDim3", type: "string", label: "Nível 3 - Cor Fixa HEX", defaultValue: "#5b9bd5" },
                            colorExpDim3: { ref: "qHyperCubeDef.qDimensions.2.qAttributeExpressions.0.qExpression", label: "Nível 3 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" },
                            // Nível 4 (Ações operacionais ou pacotes de trabalho)
                            colorDim4: { ref: "props.colorDim4", type: "string", label: "Nível 4 - Cor Fixa HEX", defaultValue: "#9bc2e6" },
                            colorExpDim4: { ref: "qHyperCubeDef.qDimensions.3.qAttributeExpressions.0.qExpression", label: "Nível 4 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" },
                            // Nível 5 (Sub-atividades ou detalhamentos mínimos)
                            colorDim5: { ref: "props.colorDim5", type: "string", label: "Nível 5 - Cor Fixa HEX", defaultValue: "#d9e1f2" },
                            colorExpDim5: { ref: "qHyperCubeDef.qDimensions.4.qAttributeExpressions.0.qExpression", label: "Nível 5 - Expressão de Cor", type: "string", component: "expression", expression: "always", defaultValue: "" }
                        }
                    },
                    // Agrupamento: Layout e Estrutura de Texto Exibido na Caixa Flutuante (Tooltip)
                    tooltipSettings: {
                        type: "items",
                        label: "Configurações do Tooltip",
                        items: {
                            // Chave liga/desliga geral para controle de mouseover nas barras
                            enableTooltip: { ref: "props.enableTooltip", type: "boolean", label: "Ativar Tooltip Geral", defaultValue: true },
                            // Template formatado em HTML nativo aceitando tags e interpolações estruturadas via placeholders
                            tooltipTemplate: { ref: "props.tooltipTemplate", label: "Template HTML Customizado ou Expressão", type: "string", component: "textarea", expression: "optional", defaultValue: "<b>{{name}}</b><br/>Início: {{start}}<br/>Fim: {{end}}<br/>Execução: {{progress}}%" }
                        }
                    }
                }
            }
        }
    };
});