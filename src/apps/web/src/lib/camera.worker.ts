self.onmessage = async ({ data: image }: MessageEvent<ImageBitmap>) => {
  try {
    const scale = 1600 / Math.max(image.width,image.height);
    const canvas = new OffscreenCanvas(Math.max(1,Math.round(image.width * scale)),
      Math.max(1,Math.round(image.height * scale)));
    const context = canvas.getContext('2d');
    if (!context) return self.postMessage(null);
    context.imageSmoothingQuality = 'high';
    context.fillStyle = 'white';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,0,0,canvas.width,canvas.height);
    self.postMessage(await canvas.convertToBlob({type:'image/webp',quality:0.84}));
  } catch { self.postMessage(null); }
  finally { image.close(); }
};
