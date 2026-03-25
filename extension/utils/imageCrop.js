(function () {
  const namespace = (window.QuickTaskCapture = window.QuickTaskCapture || {});

  namespace.cropImage = async function cropImage(dataUrl, rect, viewport) {
    const image = await loadImage(dataUrl);
    const scaleX = image.naturalWidth / viewport.viewportWidth;
    const scaleY = image.naturalHeight / viewport.viewportHeight;
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const cropWidth = Math.round(rect.width * scaleX);
    const cropHeight = Math.round(rect.height * scaleY);
    const sourceX = Math.round(rect.x * scaleX);
    const sourceY = Math.round(rect.y * scaleY);

    canvas.width = cropWidth;
    canvas.height = cropHeight;

    context.drawImage(
      image,
      sourceX,
      sourceY,
      cropWidth,
      cropHeight,
      0,
      0,
      cropWidth,
      cropHeight
    );

    return canvas.toDataURL("image/png");
  };

  function loadImage(dataUrl) {
    return new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Unable to decode screenshot data."));
      image.src = dataUrl;
    });
  }
})();