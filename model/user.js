
import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    trim: true,
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },

  password: {
    type: String,
  },

  phone: {
    type: Number,
  },

  role: {
    type: String,
    default: "user",
  },

  cart: [
    {
      _id: String,
      title: String,
      desc: String,
      price: Number,
      category: String,
      stock: Number,
      image: String,
      quantity: Number,
    },
  ],

  wishlist: [
    {
      _id: String,
      title: String,
      desc: String,
      price: Number,
      category: String,
      stock: Number,
      image: String,
    },
  ],

  isgoogle: {
    type: String,
  },

  resetOTP: {
    type: String,
  },

  resetOTPExpiry: {
    type: Date,
  },
  resetOTPVerified: {
  type: Boolean,
  default: false,
},
});

const userModel = mongoose.model("users", userSchema);

export default userModel;
