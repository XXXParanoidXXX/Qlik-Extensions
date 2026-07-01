// JavaScript
/**
 * HEATMAP JHUAN V14 - Ponte de Seleções e Filtros no Engine do Qlik Sense
 */
define( [], function () {
    'use strict';

    return {
        /**
         * Dispara uma seleção simultânea bi-dimensional no modelo associativo do Qlik
         */
        makeSelections: function ( self, xElems, yElems ) {
            // Aplica filtro associativo na Dimensão 2 (Índice 1 -> Eixo X)
            self.selectValues( 1, xElems, true );
            // Aplica filtro associativo na Dimensão 3 (Índice 2 -> Eixo Y)
            self.selectValues( 2, yElems, true );
        }
    };
} );