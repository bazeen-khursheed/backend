
import mongoose from "mongoose";

const studentProfileSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },

    city: {
      type: String,
      default: "",
    },

    education: {
      type: String,
      default: "",
    },

    field: {
      type: String,
      default: "",
    },

    marks: {
      type: mongoose.Schema.Types.Mixed,
      default: "",
    },

    annualIncome: {
      type: String,
      default: "",
    },

    destination: {
      type: String,
      default: "",
    },

    funding: {
      type: String,
      default: "",
    },

    interests: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

const StudentProfile = mongoose.model(
  "StudentProfile",
  studentProfileSchema
);

export default StudentProfile;
