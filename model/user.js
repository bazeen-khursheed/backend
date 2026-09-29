import mongoose from "mongoose";

const userSchema = mongoose.Schema({

  name: String,

  email: String,

  password: String,

  phone: Number,

  role: String,

  cart: [
    {
      _id: String,
      title: String,
      desc: String,
      price: Number,
      category: String,
      stock: Number,
      image: String,
      quantity: Number
    }
  ],

  wishlist: [
    {
      _id: String,
      title: String,
      desc: String,
      price: Number,
      category: String,
      stock: Number,
      image: String
    }
  ],
isgoogle: {
  type: String,
},

resetOTP: {
  type: String
},

resetOTPExpiry: {
  type: Date
}
});



const userModel = mongoose.model("users", userSchema);

export default userModel;