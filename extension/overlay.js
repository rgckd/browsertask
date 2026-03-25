(function () {
  const namespace = (window.QuickTaskCapture = window.QuickTaskCapture || {});
  const OVERLAY_ID = "quick-task-capture-overlay";
  const SELECTION_ID = "quick-task-capture-selection";
  const MIN_DRAG_PIXELS = 12;

  namespace.startOverlay = function startOverlay() {
    const existingOverlay = document.getElementById(OVERLAY_ID);

    if (existingOverlay) {
      return;
    }

    let dragStart = null;
    let isDragging = false;

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.className = "qtc-overlay";
    overlay.innerHTML = [
      '<div class="qtc-toolbar">',
      '  <div class="qtc-toolbar__title">Quick Task Capture</div>',
      '  <div class="qtc-toolbar__actions">',
      '    <button type="button" data-action="text-only">Text only</button>',
      '    <button type="button" data-action="cancel" class="qtc-button--ghost">Cancel</button>',
      "  </div>",
      "</div>",
      '<div class="qtc-hint">Drag to capture an area, or choose text only.</div>',
      `<div id="${SELECTION_ID}" class="qtc-selection" hidden></div>`
    ].join("");

    const selection = overlay.querySelector(`#${SELECTION_ID}`);

    const cleanup = () => {
      document.removeEventListener("keydown", onKeyDown, true);
      overlay.remove();
    };

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        cleanup();
      }
    };

    const openTextOnly = () => {
      cleanup();
      namespace.openComposer({ image: null });
    };

    const getRectFromEvent = (event) => {
      if (!dragStart) {
        return null;
      }

      const endX = Math.max(0, Math.min(event.clientX, window.innerWidth));
      const endY = Math.max(0, Math.min(event.clientY, window.innerHeight));

      return {
        x: Math.min(dragStart.x, endX),
        y: Math.min(dragStart.y, endY),
        width: Math.abs(dragStart.x - endX),
        height: Math.abs(dragStart.y - endY)
      };
    };

    const renderRect = (rect) => {
      selection.hidden = false;
      selection.style.left = `${rect.x}px`;
      selection.style.top = `${rect.y}px`;
      selection.style.width = `${rect.width}px`;
      selection.style.height = `${rect.height}px`;
    };

    const onPointerDown = (event) => {
      if (event.button !== 0) {
        return;
      }

      const action = event.target.closest("[data-action]");

      if (action) {
        return;
      }

      isDragging = true;
      dragStart = { x: event.clientX, y: event.clientY };
      renderRect({ x: event.clientX, y: event.clientY, width: 0, height: 0 });
      event.preventDefault();
    };

    const onPointerMove = (event) => {
      if (!isDragging) {
        return;
      }

      const rect = getRectFromEvent(event);

      if (!rect) {
        return;
      }

      renderRect(rect);
    };

    const onPointerUp = async (event) => {
      if (!isDragging) {
        return;
      }

      isDragging = false;

      const rect = getRectFromEvent(event);

      if (!rect) {
        cleanup();
        return;
      }

      if (rect.width === 0 || rect.height === 0) {
        openTextOnly();
        return;
      }

      if (rect.width < MIN_DRAG_PIXELS || rect.height < MIN_DRAG_PIXELS) {
        cleanup();
        return;
      }

      try {
        const captureResponse = await namespace.captureScreen();

        if (!captureResponse.ok) {
          throw new Error(captureResponse.error || "Unable to capture screen.");
        }

        const image = await namespace.cropImage(captureResponse.dataUrl, rect, {
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight
        });

        cleanup();
        namespace.openComposer({ image });
      } catch (error) {
        console.error("Quick Task Capture screenshot flow failed", error);
        cleanup();
        namespace.openComposer({
          image: null,
          notice: "Screenshot failed. Creating a text-only task instead."
        });
      }
    };

    overlay.addEventListener("click", (event) => {
      const button = event.target.closest("[data-action]");

      if (!button) {
        return;
      }

      const action = button.getAttribute("data-action");

      if (action === "text-only") {
        openTextOnly();
        return;
      }

      if (action === "cancel") {
        cleanup();
      }
    });

    overlay.addEventListener("pointerdown", onPointerDown);
    overlay.addEventListener("pointermove", onPointerMove);
    overlay.addEventListener("pointerup", onPointerUp);
    document.addEventListener("keydown", onKeyDown, true);
    document.documentElement.appendChild(overlay);
  };

  namespace.captureScreen = function captureScreen() {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: "CAPTURE_SCREEN" }, (response) => {
        resolve(response || { ok: false, error: "No response from background worker." });
      });
    });
  };
})();