/** Definición de escenarios (separada para evitar dependencias circulares) */
export const STAGES = [
  { key: 'eclipse-volcan', file: 'fondos/eclipse-volcan.webp', name: 'ECLIPSE DE VOLCÁN', col: '#ff7a2a', col2: '#ffd86b', flash: '#ffcf7a', ambCount: 56,
    ambCols: ['#ffb21a', '#ff6a2a', '#ffe9a0', '#ff4a1a'], ambVy: [-30, -10], ambVx: [-6, 10], ambSize: [1, 3], focus: [.63, .23] },
  { key: 'rios-lava', file: 'fondos/rios-lava.webp', name: 'RÍOS DE LAVA', col: '#ff5a1a', col2: '#ffd23a', flash: '#ff9a3a', ambCount: 62,
    ambCols: ['#ffd23a', '#ff7a1a', '#ffe9a0', '#ff3a08'], ambVy: [-38, -14], ambVx: [-4, 12], ambSize: [1, 3], focus: [.5, .3] },
  { key: 'canon-atardecer', file: 'fondos/canon-atardecer.webp', name: 'CAÑÓN DEL ATARDECER', col: '#ffb21a', col2: '#ffd86b', flash: '#ffe0a0', ambCount: 46,
    ambCols: ['#ffd86b', '#ffb21a', '#ffe9a0', '#ff8a2b'], ambVy: [-4, 8], ambVx: [-18, 18], ambSize: [1, 2], focus: [.5, .2] },
  { key: 'castillo-purpura', file: 'fondos/castillo-purpura.webp', name: 'CASTILLO PÚRPURA', col: '#b79cff', col2: '#ff6fb5', flash: '#d9c8ff', ambCount: 50,
    ambCols: ['#b79cff', '#d9c8ff', '#7c5cf0', '#ff6fb5'], ambVy: [-7, 5], ambVx: [-12, 12], ambSize: [1, 3], focus: [.5, .28],
    wins: [[.31, .41, 3, 4], [.36, .44, 4, 3], [.42, .38, 3, 5], [.48, .46, 4, 4], [.55, .4, 3, 4], [.61, .45, 4, 3], [.66, .39, 3, 4], [.71, .44, 3, 5], [.45, .55, 5, 3], [.58, .56, 4, 3]] }
];