// JavaScript
// Definição das propriedades iniciais carregadas automaticamente ao instanciar a extensão no Qlik Sense
define([], function () {
    return {
        // Estrutura padrão do cubo de dados (HyperCube) para recebimento de dimensões e medidas
        qHyperCubeDef: {
            qDimensions: [],
            qMeasures: [],
            // Define o tamanho máximo inicial da página de dados (Largura máxima de colunas e limitação de 1000 linhas por carregamento)
            qInitialDataFetch: [{ qWidth: 10, qHeight: 1000 }]
        },
        // Valores padrões injetados no objeto 'props' caso nenhuma alteração seja feita pelo desenvolvedor no painel de propriedades
        props: {
            showToolbar: true,
            showTutorialButton: false, // Inicia como falso conforme solicitado na especificação da V44
            tooltipTemplate: "<b>{{name}}</b><br/>Início: {{start}}<br/>Fim: {{end}}<br/>Execução: {{progress}}%",
            dashTodayLine: false,
            customMinDate: "",
            customMaxDate: "",
            colorTI: "#ff5722",
            widthTI: 2,
            styleTI: "solid",
            colorII: "#33ff57",
            widthII: 2,
            styleII: "solid",
            colorTT: "#3357ff",
            widthTT: 2,
            styleTT: "solid",
            colorIT: "#f3ff33",
            widthIT: 2,
            styleIT: "solid"
        }
    };
});