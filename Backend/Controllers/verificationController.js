const {
  compareFaces
} = require("../Services/comprefaceService");
const {
  extractIdText
} = require("../Services/ocrService");
const {
  matchIdInformation
} = require("../Services/idDataMatcher");
const {
  extractIdData
} = require("../Services/idDataExtractor");

const verificationAttempts = [];
const allowedGenders = new Set(["male", "female"]);

function fileSummary(file) {
  return {
    originalName: file.originalname,
    savedName: file.filename,
    path: file.path,
    size: file.size
  };
}

function addVerificationAttempt(attempt) {
  verificationAttempts.unshift({
    id: Date.now().toString(),
    createdAt: new Date().toISOString(),
    ...attempt
  });

  if (verificationAttempts.length > 25) {
    verificationAttempts.length = 25;
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";

  const units = ["B", "KB", "MB"];
  let value = bytes;
  let unitIndex = 0;

  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

// Controller function for verifying user images
const verifyUser = async (req, res) => {
  try {
    // Get uploaded image files from multer
    const selfie = req.files?.selfie?.[0];
    const idCard = req.files?.idCard?.[0];
    const firstName = req.body.firstName?.trim();
    const surname = req.body.surname?.trim();
    const dateOfBirth = req.body.dateOfBirth;
    const gender = req.body.gender?.trim().toLowerCase();
    const personalInformation = {
      firstName,
      surname,
      dateOfBirth,
      gender
    };

    if (!firstName || !surname || !dateOfBirth || !gender) {
      return res.status(400).json({
        verified: false,
        message: "All personal information fields are required."
      });
    }

    const parsedDateOfBirth = new Date(`${dateOfBirth}T00:00:00`);

    if (
      Number.isNaN(parsedDateOfBirth.getTime()) ||
      parsedDateOfBirth >= new Date()
    ) {
      return res.status(400).json({
        verified: false,
        message: "Please provide a valid date of birth."
      });
    }

    if (!allowedGenders.has(gender)) {
      return res.status(400).json({
        verified: false,
        message: "Please provide a valid gender."
      });
    }

    if (!selfie) {
      addVerificationAttempt({
        verified: false,
        message: "Selfie image is required.",
        personalInformation,
        selfie: null,
        idCard: idCard ? fileSummary(idCard) : null
      });

      return res.status(400).json({
        verified: false,
        message: "Selfie image is required."
      });
    }

    if (!idCard) {
      addVerificationAttempt({
        verified: false,
        message: "ID card image is required.",
        personalInformation,
        selfie: fileSummary(selfie),
        idCard: null
      });

      return res.status(400).json({
        verified: false,
        message: "ID card image is required."
      });
    }

    const [faceComparison, ocrResult] = await Promise.all([
      compareFaces(selfie.path, idCard.path),
      extractIdText(idCard.path)
    ]);
    const idFieldComparison = matchIdInformation(
      personalInformation,
      ocrResult.text
    );
    const matchPercent = Math.round(faceComparison.similarity * 100);
    const verified =
      faceComparison.match &&
      idFieldComparison.allFieldsMatch;
    const unmatchedFields = Object.entries(idFieldComparison.fields)
      .filter(([, matches]) => !matches)
      .map(([field]) => field);

    const responseData = {
      verified,
      match: faceComparison.match,
      similarity: faceComparison.similarity,
      threshold: faceComparison.threshold,
      message: buildVerificationMessage({
        faceMatches: faceComparison.match,
        matchPercent,
        unmatchedFields
      }),
      data: {
        personalInformation,
        selfie: fileSummary(selfie),
        idCard: fileSummary(idCard),
        faceComparison: {
          sourceFaceDetected: faceComparison.sourceFaceDetected,
          targetFaceDetected: faceComparison.targetFaceDetected
        },
        idInformationComparison: {
          fields: idFieldComparison.fields,
          allFieldsMatch: idFieldComparison.allFieldsMatch,
          ocrConfidence: ocrResult.confidence
        }
      }
    };

    addVerificationAttempt({
      verified: responseData.verified,
      match: responseData.match,
      similarity: responseData.similarity,
      threshold: responseData.threshold,
      idFieldsMatch: idFieldComparison.allFieldsMatch,
      idFieldResults: idFieldComparison.fields,
      ocrConfidence: ocrResult.confidence,
      message: responseData.message,
      personalInformation,
      selfie: responseData.data.selfie,
      idCard: responseData.data.idCard
    });

    return res.status(200).json(responseData);
  } catch (error) {
    console.error("Verification error:", error);

    const comprefaceError = error.response?.data;
    const noFaceDetected =
      comprefaceError?.code === 28 ||
      /no face is found/i.test(comprefaceError?.message || "");

    if (noFaceDetected) {
      const message =
        "No clear face was detected. Please use a well-lit selfie with your full face visible.";

      addVerificationAttempt({
        verified: false,
        match: false,
        similarity: 0,
        message,
        selfie: null,
        idCard: null
      });

      return res.status(200).json({
        verified: false,
        match: false,
        similarity: 0,
        message,
        reason: "NO_FACE_DETECTED"
      });
    }

    addVerificationAttempt({
      verified: false,
      message: "Something went wrong during verification.",
      selfie: null,
      idCard: null
    });

    return res.status(500).json({
      verified: false,
      message: "Something went wrong during verification."
    });
  }
};

const extractIdInformation = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "ID card image is required."
      });
    }

    const ocrResult = await extractIdText(req.file.buffer);
    const extraction = extractIdData(ocrResult.text);

    return res.status(200).json({
      success: extraction.complete,
      message: extraction.complete
        ? "Personal information extracted. Please review it before verification."
        : "Some information could not be extracted. Please complete the missing fields.",
      data: extraction.data,
      missingFields: extraction.missingFields,
      ocrConfidence: ocrResult.confidence
    });
  } catch (error) {
    console.error("ID extraction error:", error);

    return res.status(500).json({
      success: false,
      message: "The ID information could not be extracted. Please enter it manually."
    });
  }
};

const getVerificationHistory = (req, res) => {
  res.json({
    count: verificationAttempts.length,
    attempts: verificationAttempts
  });
};

const getDashboard = (req, res) => {
  const rows = verificationAttempts.map((attempt) => `
    <tr>
      <td>${escapeHtml(new Date(attempt.createdAt).toLocaleString())}</td>
      <td>
        <span class="badge ${attempt.verified ? "success" : "error"}">
          ${attempt.verified ? "Verified" : "Failed"}
        </span>
      </td>
      <td>${attempt.match === undefined ? "-" : escapeHtml(attempt.match ? "Match" : "No match")}</td>
      <td>${attempt.similarity === undefined ? "-" : escapeHtml(`${Math.round(attempt.similarity * 100)}%`)}</td>
      <td>${attempt.idFieldsMatch === undefined ? "-" : escapeHtml(attempt.idFieldsMatch ? "Match" : "No match")}</td>
      <td>${attempt.ocrConfidence === undefined ? "-" : escapeHtml(`${Math.round(attempt.ocrConfidence)}%`)}</td>
      <td>${escapeHtml(attempt.personalInformation?.firstName || "-")}</td>
      <td>${escapeHtml(attempt.personalInformation?.surname || "-")}</td>
      <td>${escapeHtml(attempt.personalInformation?.dateOfBirth || "-")}</td>
      <td>${escapeHtml(attempt.personalInformation?.gender || "-")}</td>
      <td>${escapeHtml(attempt.message)}</td>
      <td>${escapeHtml(attempt.selfie?.originalName || "-")}</td>
      <td>${escapeHtml(attempt.idCard?.originalName || "-")}</td>
      <td>${escapeHtml(formatBytes((attempt.selfie?.size || 0) + (attempt.idCard?.size || 0)))}</td>
    </tr>
  `).join("");

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verification Dashboard</title>
  <style>
    * { box-sizing: border-box; font-family: Arial, sans-serif; }
    body { margin: 0; background: #f4f6f8; color: #222; }
    main { max-width: 1100px; margin: 40px auto; padding: 20px; }
    header { display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin-bottom: 20px; }
    h1 { margin: 0 0 8px; }
    p { margin: 0; color: #555; }
    a { color: #2563eb; font-weight: bold; text-decoration: none; }
    .panel { background: white; border-radius: 8px; box-shadow: 0 4px 10px rgba(0,0,0,0.08); overflow: hidden; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 14px; border-bottom: 1px solid #e5e7eb; text-align: left; vertical-align: top; }
    th { background: #f9fafb; color: #374151; font-size: 13px; text-transform: uppercase; }
    td { overflow-wrap: anywhere; }
    .badge { display: inline-block; padding: 6px 10px; border-radius: 999px; font-size: 13px; font-weight: bold; }
    .success { background: #dcfce7; color: #166534; }
    .error { background: #fee2e2; color: #991b1b; }
    .empty { padding: 28px; text-align: center; color: #555; }
    @media (max-width: 760px) {
      header { display: block; }
      table, thead, tbody, th, td, tr { display: block; }
      thead { display: none; }
      tr { border-bottom: 1px solid #e5e7eb; }
      td { border: 0; padding: 10px 14px; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <div>
        <h1>Verification Dashboard</h1>
        <p>Backend record of the latest verification attempts.</p>
      </div>
      <a href="/api/verify/history">View JSON</a>
    </header>

    <section class="panel">
      ${verificationAttempts.length === 0 ? `
        <div class="empty">No verification attempts yet. Submit one from the frontend.</div>
      ` : `
        <table>
          <thead>
            <tr>
              <th>Time</th>
              <th>Status</th>
              <th>Match</th>
              <th>Similarity</th>
              <th>ID Fields</th>
              <th>OCR Confidence</th>
              <th>First Name</th>
              <th>Surname</th>
              <th>Date of Birth</th>
              <th>Gender</th>
              <th>Message</th>
              <th>Selfie</th>
              <th>ID Card</th>
              <th>Total Size</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      `}
    </section>
  </main>
</body>
</html>`);
};

module.exports = {
  verifyUser,
  extractIdInformation,
  getVerificationHistory,
  getDashboard
};

function buildVerificationMessage({
  faceMatches,
  matchPercent,
  unmatchedFields
}) {
  if (!faceMatches) {
    return `Selfie does not match ID card image. Similarity is ${matchPercent}%.`;
  }

  if (unmatchedFields.length > 0) {
    const fieldNames = unmatchedFields
      .map((field) => ({
        firstName: "first name",
        surname: "surname",
        dateOfBirth: "date of birth",
        gender: "gender"
      })[field])
      .join(", ");

    return `Face matched, but these ID fields did not match: ${fieldNames}.`;
  }

  return `Face and personal information match the ID card. Face similarity is ${matchPercent}%.`;
}
