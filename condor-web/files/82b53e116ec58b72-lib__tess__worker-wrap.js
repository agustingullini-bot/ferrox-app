// Envoltorio del worker de OCR: entrega el idioma desde el propio paquete, sin red
importScripts('eng-data.js');
const condorFetch = self.fetch.bind(self);
self.fetch = (url, opts) => {
  if (String(url).endsWith('eng.traineddata.gz')) {
    const bin = atob(self.CONDOR_ENG_B64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return Promise.resolve(new Response(u, { status: 200 }));
  }
  return condorFetch(url, opts);
};
importScripts('worker.min.js');
