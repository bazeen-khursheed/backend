import express, { response } from "express";
import dotenv from "dotenv";
dotenv.config();
import userModel from "./model/user.js";
import connectDB from "./config/db.js";
import bcrypt from "bcrypt";
import cors from "cors";
import productModel from "./model/product.js";
import Stripe from 'stripe';
import nodemailer from "nodemailer";

const app = express();
const stripe = Stripe(process.env.STRIPE_TEST_KEY)
app.use(express.json());
app.use(cors());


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
    const { email, otp } = req.body;

    const user = await userModel.findOne({ email });

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    if (!user.resetOTP) {
      return res.status(400).json({
        message: "OTP not found"
      });
    }

    if (user.resetOTPExpiry < new Date()) {
      return res.status(400).json({
        message: "OTP expired"
      });
    }

    if (user.resetOTP !== otp) {
      return res.status(400).json({
        message: "Invalid OTP"
      });
    }

    res.json({
      message: "OTP verified successfully!"
    });

  } catch (error) {
    console.log("VERIFY OTP ERROR:", error);

    res.status(500).json({
      message: error.message
    });
  }
});
app.post("/reset-password", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await userModel.findOne({ email });

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    user.password = hashedPassword;
    user.resetOTP = undefined;
    user.resetOTPExpiry = undefined;

    await user.save();

    res.json({
      message: "Password reset successfully!"
    });

  } catch (error) {
    console.log("RESET PASSWORD ERROR:", error);

    res.status(500).json({
      message: error.message
    });
  }
});
// "$2b$10$ik0LKTcR2TaLnCsyoRxEeeV13v6tAqOhOW6o7l6nkz4CjSXQ6ROnC"
app.post("/register", async (req, res) => {
  try {
    let user
    if(
      req.body.password
    ){
const hashedPassword = await bcrypt.hash(req.body.password, 10);
 user = await userModel.create({
      name: req.body.name,
      email: req.body.email,
      password: hashedPassword,
      phone: req.body.phone,
      role: "user"
    });
    
    }
    else{
      user = await userModel.create({
      name: req.body.name,
      email: req.body.email,
      isgoogle:req.body.isgoogle,
      phone: req.body.phone,
      role: "user"
    });
    
    }
   
    res.json({ message: "User registered!", data: user });
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});


app.post("/login", async (req, res) => {
  try {
    const user = await userModel.findOne({ email: req.body.email });

    if (!user) {
      return res.status(400).json({
        message: "Email or password is incorrect!"
      });
    }

    const validPassword = await bcrypt.compare(
      req.body.password,
      user.password
    );

    if (!validPassword) {
      return res.status(400).json({
        message: "Email or password is incorrect!"
      });
    }

    res.status(200).json({
      message: "User successfully logged in!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role
      }
    });

  } catch (error) {
    console.log(error);
    res.status(500).json({
      error: error.message,
    });
  }
});
app.get("/", (req, res) => {
  res.send("Backend is working!");
});
app.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Email is required!"
      });
    }

    const user = await userModel.findOne({
      email: email.trim().toLowerCase()
    });

    if (!user) {
      return res.status(404).json({
        message: "Email not found!"
      });
    }

    const otp = Math.floor(
      100000 + Math.random() * 900000
    ).toString();

    user.resetOTP = otp;
    user.resetOTPExpiry = new Date(
      Date.now() + 10 * 60 * 1000
    );

    await user.save();

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "Password Reset OTP",
      text: `Your OTP is ${otp}. This OTP will expire in 10 minutes.`
    });

    console.log(`OTP sent to ${email}`);

    res.status(200).json({
      message: "OTP sent successfully!"
    });

  } catch (error) {
    console.log("FORGOT PASSWORD ERROR:", error);

    res.status(500).json({
      message: "Failed to send OTP!",
      error: error.message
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


app.post('/product', async (req, res) => {
  try {
    const product = new productModel(req.body);
    const saved = await product.save();
    console.log(saved)
    res.json(saved);
  } catch (error) {
    console.log(error);
    res.status(500).json({ error: error.message });
  }
});


app.get('/product', async (req, res) => {
  try {
    const products = await productModel.find();
    res.json(products);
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


app.get("/product/:id", async (req, res) => {
  const product = await productModel.findById(req.params.id);
  res.json(product);
});

// ================= CART =================

// Get user's cart
app.get("/cart/:userId", async (req, res) => {

  try {

    const user = await userModel.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.status(200).json(user.cart || []);

  } catch (error) {

    res.status(500).json({
      message: error.message
    });

  }

});


// Save user's cart
app.put("/cart/:userId", async (req, res) => {

  try {

    const user = await userModel.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    user.cart = req.body.cart;

    await user.save();

    res.status(200).json({
      message: "Cart saved successfully",
      cart: user.cart
    });

  } catch (error) {

    res.status(500).json({
      message: error.message
    });

  }

});

app.get("/wishlist/:userId", async (req, res) => {

  try {

    const user = await userModel.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.status(200).json(user.wishlist || []);

  } catch (error) {

    res.status(500).json({
      message: error.message
    });

  }

});


app.put("/wishlist/:userId", async (req, res) => {

  try {

    const user = await userModel.findById(req.params.userId);

    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    user.wishlist = req.body.wishlist;

    await user.save();

    res.status(200).json({
      message: "Wishlist saved successfully",
      wishlist: user.wishlist
    });

  } catch (error) {

    res.status(500).json({
      message: error.message
    });

  }

});

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
