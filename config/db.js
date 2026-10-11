
import mongoose from "mongoose";

const connectDB = async () => {
  try {
    if (!process.env.MONGODB) {
      throw new Error("MONGODB is missing from .env");
    }

    await mongoose.connect(process.env.MONGODB, {
      dbName: "scholarshipmatch",
      serverSelectionTimeoutMS: 15000,
    });

    console.log("MongoDB connected successfully");
    console.log("DATABASE NAME:", mongoose.connection.name);
    console.log("CONNECTED HOST:", mongoose.connection.host);

  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
  }
};

export default connectDB;
