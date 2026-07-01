const mongoose = require('mongoose');
const ownerSchema = new mongoose.Schema({
  name:       { type: String, required: true },
  phone:      { type: String, required: true, unique: true },
  email:      { type: String },
  address:    { type: String },
  created_by: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  otp:        { type: String },
  otp_expiry: { type: Date },
  createdAt:  { type: Date, default: Date.now }
});
module.exports = mongoose.model('Owner', ownerSchema);
