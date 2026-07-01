const mongoose = require('mongoose');
const sosSchema = new mongoose.Schema({
  reported_by: { type: String, default: 'public' },
  owner_id:    { type: mongoose.Schema.Types.ObjectId, ref: 'Owner' },
  image_url:   { type: String },
  location: {
    latitude:  { type: Number },
    longitude: { type: Number },
    address:   { type: String }
  },
  status:      { type: String, enum: ['pending','identified','resolved','goshala'], default: 'pending' },
  matched_cow: { type: mongoose.Schema.Types.ObjectId, ref: 'Cow' },
  confidence:  { type: Number },
  notes:       { type: String },
  createdAt:   { type: Date, default: Date.now }
});
module.exports = mongoose.model('SOS', sosSchema);
