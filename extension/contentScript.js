(function () {
  const namespace = window.QuickTaskCapture;

  if (!namespace || typeof namespace.startOverlay !== "function") {
    return;
  }

  namespace.startOverlay();
})();