const fs = require("fs");
const axios = require("axios");
const FormData = require("form-data");

const DEFAULT_COMPREFACE_URL = "http://localhost:8000";
const DEFAULT_MATCH_THRESHOLD = 0.8;

async function compareFaces(selfiePath, idCardPath) {
  const baseUrl = process.env.COMPREFACE_URL || DEFAULT_COMPREFACE_URL;
  const apiKey = process.env.COMPREFACE_API_KEY;
  const threshold = Number(process.env.COMPREFACE_MATCH_THRESHOLD || DEFAULT_MATCH_THRESHOLD);

  if (!apiKey) {
    throw new Error("COMPREFACE_API_KEY is not configured.");
  }

  const formData = new FormData();
  formData.append("source_image", fs.createReadStream(selfiePath));
  formData.append("target_image", fs.createReadStream(idCardPath));

  const response = await axios.post(
    `${baseUrl}/api/v1/verification/verify`,
    formData,
    {
      headers: {
        ...formData.getHeaders(),
        "x-api-key": apiKey
      },
      params: {
        limit: 1,
        det_prob_threshold: 0.8
      },
      timeout: 30000
    }
  );

  const firstResult = response.data?.result?.[0];
  const bestMatch = firstResult?.face_matches?.[0];
  const similarity = bestMatch?.similarity ?? 0;
  const match = similarity >= threshold;

  return {
    match,
    similarity,
    threshold,
    sourceFaceDetected: Boolean(firstResult?.source_image_face),
    targetFaceDetected: Boolean(bestMatch),
    raw: response.data
  };
}

module.exports = {
  compareFaces
};
