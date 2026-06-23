// Import Express Router
const express = require("express");

// Create router instance
const router = express.Router();

// Import multer for handling file uploads
const multer = require("multer");
const path = require("path");

// Import controller function
const {
  verifyUser,
  extractIdInformation,
  getVerificationHistory
} = require("../Controllers/verificationController");

/*
|--------------------------------------------------------------------------
| Multer Storage Configuration
|--------------------------------------------------------------------------
|
| This determines:
| 1. Where uploaded files are stored
| 2. What filenames they should have
|
*/

// Configure file storage location
const storage = multer.diskStorage({

  // Folder where images will be stored
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, "..", "uploads"));
  },

  // Generate unique filename
  filename: (req, file, cb) => {

    const uniqueName =
      Date.now() + "-" + file.originalname;

    cb(null, uniqueName);
  }
});

/*
|--------------------------------------------------------------------------
| File Upload Middleware
|--------------------------------------------------------------------------
|
| We expect:
| - selfie image
| - idCard image
|
*/

const upload = multer({
  storage: storage,

  // Limit file size to 5MB
  limits: {
    fileSize: 5 * 1024 * 1024
  }
});

const extractionUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024
  }
});

/*
|--------------------------------------------------------------------------
| Verification Route
|--------------------------------------------------------------------------
|
| POST /api/verify
|
| Expected FormData:
|
| selfie : image file
| idCard : image file
|
*/

router.post(
  "/extract-id",
  extractionUpload.single("idCard"),
  extractIdInformation
);

router.post(
  "/",

  upload.fields([
    {
      name: "selfie",
      maxCount: 1
    },
    {
      name: "idCard",
      maxCount: 1
    }
  ]),

  verifyUser
);

router.get("/history", getVerificationHistory);

/*
|--------------------------------------------------------------------------
| Export Router
|--------------------------------------------------------------------------
*/

module.exports = router;
