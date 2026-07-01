const mongoose = require('mongoose');
const cowSchema = new mongoose.Schema({
  cow_id:     { type: String, required: true, unique: true },
  name:       { type: String },
  owner_id:   { type: mongoose.Schema.Types.ObjectId, ref: 'Owner' },
  ear_tag_id: { type: String, unique: true, sparse: true },
  breed:      { type: String },
  age_months: { type: Number },
  weight_kg:  { type: Number },
  gender:     { type: String, enum: ['female', 'male'] },
  mother_id:  { type: String },
  father_id:  { type: String },
  is_lost:    { type: Boolean, default: false },
  embeddings: [[{ type: Number }]],
  medical_records: [{
    date:        { type: Date, default: Date.now },
    type:        { type: String },
    description: { type: String },
    doctor_id:   { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' }
  }],
  vaccinations: [{
    name:       { type: String },
    date_given: { type: Date },
    next_due:   { type: Date },
    notified:   { type: Boolean, default: false }
  }],
  createdAt: { type: Date, default: Date.now }
});
module.exports = mongoose.model('Cow', cowSchema);
