// Only the completed illustration crosses this boundary. The UI owns the
// object URL and terminates this worker on completion or departure.
self.onmessage = async ({ data: picture }) => {
  const surface = new OffscreenCanvas(picture.width, picture.height);
  surface.getContext('bitmaprenderer').transferFromImageBitmap(picture);
  const png = await surface.convertToBlob({type: 'image/png'}).catch(() => null);
  self.postMessage(png);
};
