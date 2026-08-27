import express, { response } from "express";
import dotenv from "dotenv";
dotenv.config();
import userModel from "./model/user.js";
import connectDB from "./config/db.js";
import bcrypt from "bcrypt";
import cors from "cors";
import productModel from "./model/product.js";
import Stripe from 'stripe';


const app = express();
const stripe = Stripe(process.env.STRIPE_TEST_KEY)
app.use(express.json());
app.use(cors());


connectDB();

const PORT = 8080;


app.post("/register", async (req, res) => {
  try {
    const hashedPassword = await bcrypt.hash(req.body.password, 10);
    const user = await userModel.create({
      name: req.body.name,
      email: req.body.email,
      password: hashedPassword,
      phone: req.body.phone,
      role: "user"
    });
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
// ================= WISHLIST =================

// Get user's wishlist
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


// Save user's wishlist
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
