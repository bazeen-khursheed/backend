import express from "express";
import dotenv from "dotenv";
dotenv.config();
import userModel from "./model/user.js";
import connectDB from "./config/db.js";
import bcrypt from "bcrypt";
import cors from "cors";
import productModel from "./model/product.js";
import Stripe from 'stripe';
import nodemailer from "nodemailer";
import jwt from "jsonwebtoken";
import profileRoutes from "./routes/profileRoutes.js";
import { GoogleGenAI } from "@google/genai";
import StudentProfile from "./model/StudentProfile.js";


import { initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
  }),
});


const app = express();
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});
const stripe = Stripe(process.env.STRIPE_TEST_KEY)
app.use(express.json());
app.use(cors());
app.use("/api/profile", profileRoutes);
connectDB();


const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});
const PORT = 8080;
app.post("/verify-otp", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const otp = String(req.body.otp || "").trim();

    if (!email || !otp) {
      return res.status(400).json({
        message: "Email and OTP are required.",
      });
    }

    const user = await userModel.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired OTP.",
      });
    }

    if (
      !user.resetOTP ||
      !user.resetOTPExpiry ||
      user.resetOTPExpiry.getTime() <= Date.now()
    ) {
      user.resetOTP = undefined;
      user.resetOTPExpiry = undefined;
      user.resetOTPVerified = false;
      await user.save();

      return res.status(400).json({
        message: "OTP has expired. Please request a new one.",
      });
    }

    if (user.resetOTP !== otp) {
      return res.status(400).json({
        message: "Incorrect OTP. Please try again.",
      });
    }

    user.resetOTPVerified = true;
    await user.save();

    return res.status(200).json({
      message: "OTP verified successfully.",
    });
  } catch (error) {
    console.error("VERIFY OTP ERROR:", error);

    return res.status(500).json({
      message: "Could not verify OTP.",
    });
  }
});
app.post("/reset-password", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and new password are required.",
      });
    }

    if (typeof password !== "string" || password.length < 8) {
      return res.status(400).json({
        message: "Password must be at least 8 characters long.",
      });
    }

    const user = await userModel.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Password reset request is invalid.",
      });
    }

    if (
      !user.resetOTPVerified ||
      !user.resetOTP ||
      !user.resetOTPExpiry ||
      user.resetOTPExpiry.getTime() <= Date.now()
    ) {
      return res.status(400).json({
        message: "Please verify a valid OTP before changing your password.",
      });
    }

    user.password = await bcrypt.hash(password, 10);

 
    user.resetOTP = undefined;
    user.resetOTPExpiry = undefined;
    user.resetOTPVerified = false;

    await user.save();

    return res.status(200).json({
      message: "Password changed successfully. Please log in.",
    });
  } catch (error) {
    console.error("RESET PASSWORD ERROR:", error);

    return res.status(500).json({
      message: "Could not reset password.",
    });
  }
});
// "$2b$10$ik0LKTcR2TaLnCsyoRxEeeV13v6tAqOhOW6o7l6nkz4CjSXQ6ROnC"


app.post("/register", async (req, res) => {
  try {
    const name = req.body.name?.trim();
    const email = req.body.email?.trim().toLowerCase();
    const password = req.body.password;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required.",
      });
    }

    const existingUser = await userModel.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        message: "This email is already registered. Please log in.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await userModel.create({
      name,
      email,
      password: hashedPassword,
      role: "user",
    });

   
    const savedUser = await userModel.findById(user._id).select("_id email");

    if (!savedUser) {
      return res.status(500).json({
        message: "Account could not be verified in the database.",
      });
    }

    console.log("REGISTER SUCCESS:", savedUser.email);

    return res.status(201).json({
      message: "Account created successfully!",
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "This email is already registered. Please log in.",
      });
    }

    return res.status(500).json({
      message: "Registration failed. Check the backend terminal.",
    });
  }
});





app.post("/login", async (req, res) => {
  try {
    const email = req.body.email?.trim();
    const password = req.body.password;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required!",
      });
    }

    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    const user = await userModel.findOne({
      email: { $regex: `^${escapedEmail}$`, $options: "i" },
    });

    if (!user || !user.password) {
      return res.status(401).json({
        message: "Email or password is incorrect!",
      });
    }

    const validPassword = await bcrypt.compare(
      password,
      user.password
    );

    if (!validPassword) {
      return res.status(401).json({
        message: "Email or password is incorrect!",
      });
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from .env");
    }

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role || "user",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      message: "User successfully logged in!",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role || "user",
      },
    });
  } catch (error) {
    console.log("LOGIN ERROR:", error);

    return res.status(500).json({
      message: "Login failed. Please try again.",
    });
  }
});

app.post("/google-login", async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({
        message: "Google ID token is required.",
      });
    }

  const decoded = await getAuth().verifyIdToken(idToken);

    if (!decoded.email || !decoded.email_verified) {
      return res.status(401).json({
        message: "Please use a verified Google account.",
      });
    }

    const email = decoded.email.trim().toLowerCase();

    let user = await userModel.findOne({ email });

    if (!user) {
      user = await userModel.create({
        name: decoded.name || email.split("@")[0],
        email,
        isgoogle: decoded.uid,
        role: "user",
      });
    } else if (!user.isgoogle) {
      user.isgoogle = decoded.uid;
      await user.save();
    }

    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing from .env");
    }

    const token = jwt.sign(
      {
        id: user._id.toString(),
        role: user.role || "user",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" }
    );

    return res.status(200).json({
      message: "Google login successful!",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role || "user",
      },
    });
  } catch (error) {
    console.error("GOOGLE LOGIN ERROR:", error);

    return res.status(401).json({
      message: "Google login failed. Please try again.",
    });
  }
});


app.get("/", (req, res) => {
  res.send("Backend is working!");
});
app.post("/forgot-password", async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();

    if (!email) {
      return res.status(400).json({
        message: "Email is required.",
      });
    }

    const user = await userModel.findOne({ email });

    if (!user || !user.password) {
      return res.status(404).json({
        message: "No password-based account found for this email.",
      });
    }

    const otp = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    const expiry = new Date(Date.now() + 10 * 60 * 1000);

   
    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: user.email,
      subject: "ScholarshipMatch AI - Password Reset OTP",
      text: `Your password reset OTP is ${otp}. It expires in 10 minutes. If you did not request this, ignore this email.`,
    });

    user.resetOTP = otp;
    user.resetOTPExpiry = expiry;
    user.resetOTPVerified = false;

    await user.save();

    return res.status(200).json({
      message: "OTP sent successfully to your registered email.",
    });
  } catch (error) {
    console.error("FORGOT PASSWORD ERROR:", error);

    return res.status(500).json({
      message: "Could not send OTP. Please try again.",
    });
  }
});

app.get("/getAllUsers", async (req, res) => {
  try {
    const users = await userModel.find();
    res.json({ data: users });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});







app.put('/update/:id', async (req, res) => {
  try {
    const data = await productModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(data);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});


app.delete('/delete/:id', async (req, res) => {
  try {
    const data = await productModel.deleteOne({ _id: req.params.id });
    res.json(data);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});


app.post("/checkout", async (req, res) => {
  try {
    const { items } = req.body;
    const line_items = items.map(item => ({
      price_data: {
        currency: "usd",
        product_data: {
          name: item.title,
          description: item.desc,
          images: [item.image],
        },
        unit_amount: item.price,
      },
      quantity: 4

    }));
    const paymentLink = await stripe.paymentLinks.create({ line_items });
    console.log(paymentLink);
    res.json({ paymentLink });

  }
  catch (error) {
    res.status(200).json({ error: error.message })
  }
})















app.post(
  "/api/assistant",
  async (req, res, next) => {
    try {
      const authHeader = req.headers.authorization;

      if (!authHeader?.startsWith("Bearer ")) {
        return res.status(401).json({
          message: "Please log in first.",
        });
      }

      if (!process.env.JWT_SECRET) {
        return res.status(500).json({
          message: "JWT_SECRET is missing from .env.",
        });
      }

      const decoded = jwt.verify(
        authHeader.slice(7),
        process.env.JWT_SECRET
      );

      const user = await userModel.findById(decoded.id);

      if (!user) {
        return res.status(401).json({
          message: "User not found. Please log in again.",
        });
      }

      req.student = user;
      next();
    } catch (error) {
      return res.status(401).json({
        message: "Session expired. Please log in again.",
      });
    }
  },
  async (req, res) => {
    try {
      const { message, history = [] } = req.body;

      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          message: "Gemini API key is missing.",
        });
      }

      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({
          message: "Please enter a question.",
        });
      }

      const email = req.student.email.trim().toLowerCase();

      const profile = await StudentProfile.findOne({ email }).lean();

      const studentContext = profile
        ? `
Name: ${profile.fullName || "Not provided"}
City: ${profile.city || "Not provided"}
Education: ${profile.education || "Not provided"}
Field: ${profile.field || "Not provided"}
Marks: ${profile.marks || "Not provided"}
Annual Income: ${profile.annualIncome || "Not provided"}
Destination: ${profile.destination || "Any country"}
Funding: ${profile.funding || "Not provided"}
Interests: ${profile.interests?.join(", ") || "Not provided"}
`
        : "No saved profile found.";

      const safeHistory = Array.isArray(history)
        ? history.slice(-10).map((item) => ({
            role: item.role === "model" ? "model" : "user",
            parts: [{
              text: String(item.text || "").slice(0, 3000),
            }],
          }))
        : [];

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: [
          ...safeHistory,
          {
            role: "user",
            parts: [{
              text: message.trim().slice(0, 4000),
            }],
          },
        ],
        config: {

systemInstruction: `
You are ScholarshipMatch AI, a helpful scholarship advisor.

Student's saved profile:
${studentContext}

When recommending scholarships:
- Recommend scholarships relevant to the student's profile.
- For every recommendation, include:
  1. Scholarship name
  2. Country and university or organization
  3. Funding details
  4. Eligibility requirements
  5. Application deadline, only if verified
  6. An official application link.

- Format application links as Markdown:
  [Apply Now](https://official-application-url.com)

- Prefer official university, government, or scholarship-provider websites.
- Never invent application URLs, deadlines, eligibility rules, or funding details.
- If the direct application link cannot be verified, provide the official scholarship information page instead.
- Clearly say when a scholarship's application status is unverified.
- Explain recommendations in simple, clear language.
- Never claim that a student is eligible without checking the requirements.
`,

        },
      });

      return res.json({
        reply: response.text || "Sorry, I could not generate a response.",
      });
    } catch (error) {
      console.error("AI Assistant Error:", error);

      return res.status(500).json({
        message: "AI response failed. Please try again.",
      });
    }
  }
);



app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
