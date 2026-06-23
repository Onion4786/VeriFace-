// Get selfie upload input
const selfieInput = document.getElementById("selfieInput");

const firstNameInput = document.getElementById("firstName");
const surnameInput = document.getElementById("surname");
const dateOfBirthInput = document.getElementById("dateOfBirth");
const genderInput = document.getElementById("gender");
// Get ID card upload input
const idInput = document.getElementById("idInput");

// Get selfie image preview element
const selfiePreview = document.getElementById("selfiePreview");

// Get ID card image preview element
const idPreview = document.getElementById("idPreview");

// Get camera buttons
const startCameraBtn = document.getElementById("startCamera");
const capturePhotoBtn = document.getElementById("capturePhoto");
const stopCameraBtn = document.getElementById("stopCamera");

// Get video and canvas elements
const video = document.getElementById("video");
const canvas = document.getElementById("canvas");

// Get verify button and result box
const verifyBtn = document.getElementById("verifyBtn");
const result = document.getElementById("result");
const verificationSummary = document.getElementById("verificationSummary");
const verificationStatus = document.getElementById("verificationStatus");
const statusBadge = document.getElementById("statusBadge");
const verificationMessage = document.getElementById("verificationMessage");
const faceSimilarity = document.getElementById("faceSimilarity");
const ocrConfidence = document.getElementById("ocrConfidence");
const fieldChecks = document.getElementById("fieldChecks");

// This will store the selfie image file
let selfieImage = null;

// This will store the ID card image file
let idImage = null;

// This will store the camera stream
let cameraStream = null;

// Prevent final verification while OCR is still processing
let idExtractionPending = false;

/*
  When user uploads a selfie image,
  we validate the file and show a preview.
*/
selfieInput.addEventListener("change", function () {
  const file = selfieInput.files[0];

  // If no file was selected, stop here
  if (!file) return;

  // Check if uploaded file is an image
  if (!file.type.startsWith("image/")) {
    showResult("Please upload a valid selfie image.", "error");
    return;
  }

  // Store selfie image for later backend upload
  selfieImage = file;

  // Show selfie preview on the page
  showPreview(file, selfiePreview);

  // Show success message
  showResult("Selfie uploaded successfully.", "success");
});

/*
  When user uploads an ID card image,
  we validate the file and show a preview.
*/
idInput.addEventListener("change", async function () {
  const file = idInput.files[0];

  // If no file was selected, stop here
  if (!file) return;

  // Check if uploaded file is an image
  if (!file.type.startsWith("image/")) {
    idImage = null;
    showResult("Please upload a valid ID card image.", "error");
    return;
  }

  // Store ID card image for later backend upload
  idImage = file;
  hideVerificationSummary();

  // Show ID card preview on the page
  showPreview(file, idPreview);

  firstNameInput.value = "";
  surnameInput.value = "";
  dateOfBirthInput.value = "";
  genderInput.value = "";

  try {
    const formData = new FormData();
    formData.append("idCard", file);

    idExtractionPending = true;
    verifyBtn.disabled = true;
    showResult("Reading personal information from the ID card...", "warning");

    const response = await fetch(
      "http://localhost:5000/api/verify/extract-id",
      {
        method: "POST",
        body: formData
      }
    );
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "ID extraction failed.");
    }

    fillPersonalInformation(data.data);
    showResult(data.message, data.success ? "success" : "warning");
  } catch (error) {
    showResult(
      error.message || "ID information could not be extracted. Please enter it manually.",
      "error"
    );
  } finally {
    idExtractionPending = false;
    verifyBtn.disabled = false;
  }
});

/*
  Open the user's camera.
  The browser will ask for camera permission.
*/
startCameraBtn.addEventListener("click", async function () {
  try {
    // Ask browser for access to front camera
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user"
      },
      audio: false
    });

    // Show camera stream inside video element
    video.srcObject = cameraStream;

    // Display the video box
    video.style.display = "block";

    showResult("Camera opened successfully.", "success");
  } catch (error) {
    // If user denies access or camera is unavailable
    showResult("Camera access denied or unavailable.", "error");
  }
});

/*
  Capture a still image from the camera feed.
*/
capturePhotoBtn.addEventListener("click", function () {
  // Make sure camera is already open
  if (!cameraStream) {
    showResult("Please open the camera first.", "warning");
    return;
  }

  // Set canvas size equal to video size
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;

  // Get canvas drawing context
  const context = canvas.getContext("2d");

  // Draw current video frame into canvas
  context.drawImage(video, 0, 0, canvas.width, canvas.height);

  // Convert canvas image into an image file
  canvas.toBlob(function (blob) {
    // Create a file from captured image
    selfieImage = new File([blob], "captured-selfie.jpg", {
      type: "image/jpeg"
    });

    // Create a preview URL for the captured image
    const imageUrl = URL.createObjectURL(blob);

    // Show captured selfie preview
    selfiePreview.src = imageUrl;
    selfiePreview.style.display = "block";

    showResult("Selfie captured successfully.", "success");
  }, "image/jpeg", 0.95);
});

/*
  Stop the camera when the user clicks Stop Camera.
*/
stopCameraBtn.addEventListener("click", function () {
  stopCamera();
  showResult("Camera stopped.", "warning");
});

/*
  Send both images to the backend verification endpoint.
*/
verifyBtn.addEventListener("click", async function () {
  if (idExtractionPending) {
    showResult("Please wait while the ID card is being read.", "warning");
    return;
  }

  const firstName = firstNameInput.value.trim();
  const surname = surnameInput.value.trim();
  const dateOfBirth = dateOfBirthInput.value;
  const gender = genderInput.value;

  if (!firstName) {
    showResult("Please enter your first name.", "error");
    firstNameInput.focus();
    return;
  }

  if (!surname) {
    showResult("Please enter your surname.", "error");
    surnameInput.focus();
    return;
  }

  if (!dateOfBirth) {
    showResult("Please enter your date of birth.", "error");
    dateOfBirthInput.focus();
    return;
  }

  if (new Date(dateOfBirth) >= new Date()) {
    showResult("Please enter a valid date of birth.", "error");
    dateOfBirthInput.focus();
    return;
  }

  if (!gender) {
    showResult("Please select your gender.", "error");
    genderInput.focus();
    return;
  }

  // Check if selfie exists
  if (!selfieImage) {
    showResult("Please upload or capture a selfie.", "error");
    return;
  }

  // Check if ID card exists
  if (!idImage) {
    showResult("Please upload an ID card image.", "error");
    return;
  }

  try {
    const formData = new FormData();
    formData.append("firstName", firstName);
    formData.append("surname", surname);
    formData.append("dateOfBirth", dateOfBirth);
    formData.append("gender", gender);
    formData.append("selfie", selfieImage);
    formData.append("idCard", idImage);

    verifyBtn.disabled = true;
    showResult("Sending images to backend...", "warning");

    const response = await fetch("http://localhost:5000/api/verify", {
      method: "POST",
      body: formData
    });

    const data = await response.json();
    const isVerified = response.ok && data.verified;
    const statusText = isVerified ? "Verified" : "Not Verified";

    showResult(
      `${statusText}: ${data.message}`,
      isVerified ? "success" : "error"
    );
    showVerificationSummary(data, isVerified);
  } catch (error) {
    const message = "Verification failed. Make sure the backend is running.";

    showResult(message, "error");
    showVerificationSummary({
      verified: false,
      message
    }, false);
  } finally {
    verifyBtn.disabled = false;
  }
});

/*
  Function to show image preview.
  It receives the file and the image element.
*/
function showPreview(file, previewElement) {
  const imageUrl = URL.createObjectURL(file);
  previewElement.src = imageUrl;
  previewElement.style.display = "block";
}

/*
  Function to show result messages.
  Type can be: success, error, or warning.
*/
function showResult(message, type) {
  result.textContent = message;
  result.className = `result ${type}`;
  result.style.display = "block";
}

/*
  Fill the editable form with information extracted from the ID card.
*/
function fillPersonalInformation(personalInformation = {}) {
  firstNameInput.value = personalInformation.firstName || "";
  surnameInput.value = personalInformation.surname || "";
  dateOfBirthInput.value = personalInformation.dateOfBirth || "";
  genderInput.value = personalInformation.gender || "";
}

/*
  Show the detailed result returned by the verification backend.
*/
function showVerificationSummary(data, isVerified) {
  const comparison = data.data?.idInformationComparison;
  const fields = comparison?.fields || {};
  const hasFieldResults = Object.keys(fields).length > 0;

  verificationSummary.hidden = false;
  verificationStatus.textContent = isVerified ? "Verified" : "Not Verified";
  statusBadge.textContent = isVerified ? "Verified" : "Failed";
  statusBadge.className = `summary-badge ${isVerified ? "verified" : "failed"}`;
  verificationMessage.textContent = data.message || "Verification completed.";
  faceSimilarity.textContent = formatPercentage(data.similarity);
  ocrConfidence.textContent = formatPercentage(comparison?.ocrConfidence, false);

  fieldChecks.innerHTML = "";

  const fieldLabels = {
    firstName: "First Name",
    surname: "Surname",
    dateOfBirth: "Date of Birth",
    gender: "Gender"
  };

  Object.entries(fieldLabels).forEach(([field, label]) => {
    const item = document.createElement("div");
    const fieldMatched = fields[field];

    item.className = hasFieldResults
      ? `field-check ${fieldMatched ? "matched" : "unmatched"}`
      : "field-check";

    const name = document.createElement("span");
    name.textContent = label;

    const status = document.createElement("strong");
    status.textContent = hasFieldResults
      ? (fieldMatched ? "Match" : "No match")
      : "Not checked";

    item.append(name, status);
    fieldChecks.appendChild(item);
  });

  verificationSummary.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

function hideVerificationSummary() {
  verificationSummary.hidden = true;
}

function formatPercentage(value, decimalValue = true) {
  if (typeof value !== "number") {
    return "-";
  }

  const percentage = decimalValue ? value * 100 : value;
  return `${Math.round(percentage)}%`;
}

/*
  Function to stop camera stream.
*/
function stopCamera() {
  if (cameraStream) {
    // Stop all active camera tracks
    cameraStream.getTracks().forEach(track => track.stop());

    // Clear camera stream variable
    cameraStream = null;
  }

  // Remove stream from video element
  video.srcObject = null;

  // Hide video element
  video.style.display = "none";
}
