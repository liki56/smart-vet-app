const mongoose = require('mongoose');
const doctorSchema = new mongoose.Schema({
  name:     { type: String, required: true },
  email:    { type: String, required: true, unique: true },
  password: { type: String, required: true },
  phone:    { type: String },
  clinic:   { type: String },
  user_id:  { type: String, unique: true, sparse: true },
  area:     { type: String },
  role:     { type: String, default: 'doctor' },
  createdAt:{ type: Date, default: Date.now }
});
module.exports = mongoose.model('Doctor', doctorSchema);