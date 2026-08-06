/**
 * Arquivo de Inicialização de Propriedades Padrão da Extensão (V51)
 */
define([], function () {
    return {
        qHyperCubeDef: {
            qDimensions: [],
            qMeasures: [],
            qInitialDataFetch: [{ qWidth: 10, qHeight: 1000 }]
        },
        props: {
            showToolbar: true,
            showTutorialButton: false,
            enableEditing: true,
            showResetButton: true, // Nova propriedade da versão 51
            tooltipTemplate: "<b>{{name}}</b><br/>Início: {{start}}<br/>Fim: {{end}}<br/>Execução Real: {{progress}}%<br/>Esperado: {{expected}}%",
            dashTodayLine: false,
            showExpectedLine: true,
            colorExpected: "#ffeb3b",
            widthExpected: 2,
            styleExpected: "dashed",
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