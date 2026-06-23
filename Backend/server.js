// Import required packages
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

// Import verification routes
const verificationRoutes = require("./Router/verificationRoutes");
const {
  getDashboard
} = require("./Controllers/verificationController");

// Load environment variables from .env file
dotenv.config();

// Create Express application
const app = express();

// Set server port
const PORT = process.env.PORT || 5000;

// Ensure uploaded files have a place to land
fs.mkdirSync(path.join(__dirname, "uploads"), { recursive: true });

// Enable CORS so frontend can communicate with backend
app.use(cors());

// Allow backend to receive JSON data
app.use(express.json());

// Simple test route
app.get("/", (req, res) => {
  res.send("Verification backend is running...");
});

// Backend dashboard route
app.get("/dashboard", getDashboard);

// Use verification routes
app.use("/api/verify", verificationRoutes);

// Start the server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
