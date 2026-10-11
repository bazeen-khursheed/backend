
import express from "express";
import jwt from "jsonwebtoken";
import userModel from "../model/user.js";
import StudentProfile from "../model/StudentProfile.js";

const router = express.Router();

async function authenticateStudent(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      return res.status(401).json({
        message: "Please log in to access your profile.",
      });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({
        message: "JWT_SECRET is missing from server .env.",
      });
    }

    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await userModel
      .findById(decoded.id)
      .select("_id name email");

    if (!user) {
      return res.status(401).json({
        message: "User not found. Please log in again.",
      });
    }

    req.student = user;
    next();
  } catch (error) {
    console.error("Authentication error:", error.message);

    return res.status(401).json({
      message: "Session expired or invalid. Please log in again.",
    });
  }
}

router.use(authenticateStudent);

router.post("/", async (req, res) => {
  try {
    const {
      fullName,
      city,
      education,
      field,
      marks,
      annualIncome,
      destination,
      funding,
      interests,
    } = req.body;

    if (!fullName || !String(fullName).trim()) {
      return res.status(400).json({
        message: "Full name is required.",
      });
    }

    if (
      marks !== undefined &&
      marks !== "" &&
      (!Number.isFinite(Number(marks)) ||
        Number(marks) < 0 ||
        Number(marks) > 100)
    ) {
      return res.status(400).json({
        message: "Marks must be between 0 and 100.",
      });
    }

    const email = req.student.email.trim().toLowerCase();

    const profile = await StudentProfile.findOneAndUpdate(
      { email },
      {
        $set: {
          fullName: String(fullName).trim(),
          email,
          city: city || "",
          education: education || "",
          field: field || "",
          marks: marks ?? "",
          annualIncome: annualIncome || "",
          destination: destination || "",
          funding: funding || "",
          interests: Array.isArray(interests) ? interests : [],
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return res.status(200).json({
      message: "Profile saved successfully!",
      profile,
    });
  } catch (error) {
    console.error("Save profile error:", error);

    return res.status(500).json({
      message: "Could not save profile.",
    });
  }
});


router.get("/", async (req, res) => {
  try {
    const email = req.student.email.trim().toLowerCase();
    const profile = await StudentProfile.findOne({ email }).lean();

    if (!profile) {
      return res.status(404).json({
        message: "Profile not found.",
      });
    }

    return res.status(200).json({ profile });
  } catch (error) {
    console.error("Load profile error:", error);

    return res.status(500).json({
      message: "Could not load profile.",
    });
  }
});


router.delete("/", async (req, res) => {
  try {
    const email = req.student.email.trim().toLowerCase();

    const deletedProfile = await StudentProfile.findOneAndDelete({
      email,
    });

    if (!deletedProfile) {
      return res.status(404).json({
        message: "Profile not found.",
      });
    }

    return res.status(200).json({
      message: "Profile deleted successfully.",
    });
  } catch (error) {
    console.error("Delete profile error:", error);

    return res.status(500).json({
      message: "Could not delete profile.",
    });
  }
});

export default router;
