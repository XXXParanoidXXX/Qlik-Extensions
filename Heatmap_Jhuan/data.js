// JavaScript
/**
 * HEATMAP JHUAN V14 - Mecanismo Aggregator e Normalização de Dados Matriciais
 */
define( [], function () {
    'use strict';

    return {
        /**
         * Transforma as colunas brutas do HyperCube em chaves e mapas coordenados
         */
        process: function ( layout ) {
            var hc = layout.qHyperCube;
            
            if ( !hc || !hc.qDataPages || !hc.qDataPages[0] ) {
                return null;
            }
            
            var matrix = hc.qDataPages[0].qMatrix;
            if ( !matrix || matrix.length === 0 ) {
                return null;
            }

            var xMap = {}, yMap = {};
            var dataMap = {};

            matrix.forEach( function ( row ) {
                // Filtro sanitário: exige pelo menos as 3 dimensões e 1 medida populadas
                if (row.length < 4) { return; }
                
                var idDim = row[0];
                var xDim = row[1];
                var yDim = row[2];
                var mVal = row[3];

                // Identificadores de chave baseados no valor numérico (se houver) ou de texto
                var xKey = isNaN(xDim.qNum) ? xDim.qText : String(xDim.qNum);
                var yKey = isNaN(yDim.qNum) ? yDim.qText : String(yDim.qNum);

                if (!xMap[xKey]) {
                    xMap[xKey] = { text: xDim.qText, num: isNaN(xDim.qNum) ? 0 : xDim.qNum, elemNumbers: [] };
                }
                if (!yMap[yKey]) {
                    yMap[yKey] = { text: yDim.qText, num: isNaN(yDim.qNum) ? 0 : yDim.qNum, elemNumbers: [] };
                }

                // Armazenamento do número de elemento nativo do Qlik para seleção posterior
                if (xMap[xKey].elemNumbers.indexOf(xDim.qElemNumber) === -1) { xMap[xKey].elemNumbers.push(xDim.qElemNumber); }
                if (yMap[yKey].elemNumbers.indexOf(yDim.qElemNumber) === -1) { yMap[yKey].elemNumbers.push(yDim.qElemNumber); }

                // Criação da coordenada combinada da célula
                var cellKey = xKey + "||" + yKey;
                if (!dataMap[cellKey]) {
                    dataMap[cellKey] = {
                        num: 0,
                        xElemNumbers: [],
                        yElemNumbers: []
                    };
                }

                // Incremento do valor numérico agregado
                dataMap[cellKey].num += isNaN(mVal.qNum) ? 1 : mVal.qNum;
                
                if (dataMap[cellKey].xElemNumbers.indexOf(xDim.qElemNumber) === -1) { dataMap[cellKey].xElemNumbers.push(xDim.qElemNumber); }
                if (dataMap[cellKey].yElemNumbers.indexOf(yDim.qElemNumber) === -1) { dataMap[cellKey].yElemNumbers.push(yDim.qElemNumber); }
            } );

            // Ordenação estrita crescente para X (Impacto cresce da esquerda para a direita)
            var xAxisKeys = Object.keys(xMap).sort(function(a, b) { return xMap[a].num - xMap[b].num; });
            
            // Ordenação estrita decrescente para Y (Probabilidade decresce de cima para baixo)
            var yAxisKeys = Object.keys(yMap).sort(function(a, b) { return yMap[b].num - yMap[a].num; });

            return {
                xAxisKeys: xAxisKeys,
                yAxisKeys: yAxisKeys,
                xMap: xMap,
                yMap: yMap,
                map: dataMap
            };
        }
    };
} );