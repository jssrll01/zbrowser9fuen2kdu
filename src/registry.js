export const screenLoaders = import.meta.glob('./screens/*.jsx');
export const overlayLoaders = import.meta.glob('./overlays/*.jsx');
export const hasScreen = (n) => !!screenLoaders['./screens/' + n + '.jsx'];
export const hasOverlay = (n) => !!overlayLoaders['./overlays/' + n + '.jsx'];
