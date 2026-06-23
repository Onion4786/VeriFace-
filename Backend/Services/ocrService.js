const sharp = require("sharp");
const {
  createWorker
} = require("tesseract.js");

let workerPromise;

function getWorker() {
  if (!workerPromise) {
    workerPromise = createWorker("eng");
  }

  return workerPromise;
}

async function extractIdText(idCardSource) {
  const processedImage = await sharp(idCardSource)
    .rotate()
    .resize({
      width: 1800,
      withoutEnlargement: false
    })
    .grayscale()
    .normalize()
    .sharpen()
    .png()
    .toBuffer();

  const worker = await getWorker();
  const result = await worker.recognize(processedImage);

  return {
    text: result.data.text.trim(),
    confidence: result.data.confidence
  };
}

module.exports = {
  extractIdText
};
