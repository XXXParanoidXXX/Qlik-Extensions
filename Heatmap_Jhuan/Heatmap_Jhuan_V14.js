/**
 * HEATMAP JHUAN V14 - Script Principal de Entrada
 * Versão 14.0.0 - Arquitetura de Matriz de Risco
 */
define( [
    "qlik",
    "./properties",
    "./data",
    "./controller",
    "./view"
], function ( qlik, props, data, controller, view ) {
    'use strict';

    return {
        // Vinculação do painel de propriedades estendidas
        definition: props,
        
        // Definições padrões e volumetria inicial do HyperCube de dados
        initialProperties: {
            qHyperCubeDef: {
                qDimensions: [],
                qMeasures: [],
                qInitialDataFetch: [ {
                    qWidth: 4,
                    qHeight: 2500
                } ]
            }
        },
        
        // Recursos suportados nativamente pela visualização
        support: {
            snapshot: true,
            export: true,
            exportData: true
        },
        
        /**
         * Método Core de Pintura/Renderização do Qlik Sense
         */
        paint: function ( $element, layout ) {
            var self = this;
            
            // 1. Processamento e normalização matricial dos dados brutos
            var processedData = data.process( layout );
            
            // 2. Renderização visual completa da interface, grid e modal de tutorial
            view.render( $element, processedData, layout, self, controller );
            
            return qlik.Promise.resolve();
        }
    };
} );