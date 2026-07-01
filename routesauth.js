const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const Doctor  = require('../models/Doctor');
const Owner   = require('../models/Owner');
const router  = express.Router();

router.post('/admin/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const mongoose = require('mongoose');
    const db = mongoose.connection.db;
    const admin = await db.collection('admins').findOne({ email });
    if (!admin) return res.status(404).json({ error: 'Admin not found' });
    const ok = await bcrypt.compare(password, admin.password);
    if (!ok) return res.status(401).json({ error: 'Wrong password' });
    const token = jwt.sign(
      { id: admin._id, role: 'admin', name: admin.name },
      process.env.JWT_SECRET, { expiresIn: '7d' }
    );
    res.json({ success: true, token, admin: { id: admin._id, name: admin.name, email: admin.email } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/admin/create-doctor', async (req, res) => {
  try {
    const auth = req.headers.authorization?.split(' ')[1];
    if (!auth) return res.status(401).json({ error: 'No token' });
    const decoded = jwt.verify(auth, process.env.JWT_SECRET);
    if (decoded.role !== 'admin') return res.status(403).json({ error: 'Only admin can create doctors' });
    const { name, area, phone, clinic } = req.body;
    if (!name) return res.status(400).json({ error: 'Name required' });
    const user_id  = 'DOC' + Date.now().toString().slice(-6);
    const password = 'Doc@' + Math.floor(1000 + Math.random() * 9000);
    const hashed   = await bcrypt.hash(password, 10);
    const doctor = await Doctor.create({
      name, phone, clinic, area,
      email: user_id + '@smartvet.com',
      user_id, password: hashed, role: 'doctor'
    });
    res.json({ success: true, user_id, password, name: doctor.name, area: doctor.area });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/admin/doctors', async (req, res) => {
  try {
    const auth = req.headers.authorization?.split(' ')[1];
    if (!auth) return res.status(401).json({ error: 'No token' });
    const decoded = jwt.verify(auth, process.env.JWT_SECRET);
    if (decoded.role !== 'admin') return res.status(403).json({ error: 'Admins only' });
    const doctors = await Doctor.find().select('-password');
    res.json({ success: true, doctors });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/doctor/login', async (req, res) => {
  try {
    const { user_id, password } = req.body;
    const doctor = await Doctor.findOne({ $or: [{ user_id }, { email: user_id }] });
    if (!doctor) return res.status(404).json({ error: 'Doctor not found' });
    const ok = await bcrypt.compare(password, doctor.password);
    if (!ok) return res.status(401).json({ error: 'Wrong password' });
    const token = jwt.sign(
      { id: doctor._id, role: 'doctor', name: doctor.name },
      process.env.JWT_SECRET, { expiresIn: '7d' }
    );
    res.json({ success: true, token, doctor: { id: doctor._id, name: doctor.name, area: doctor.area } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/doctor/register', async (req, res) => {
  try {
    const { name, email, password, phone, clinic } = req.body;
    const hashed = await bcrypt.hash(password, 10);
    const doctor = await Doctor.create({ name, email, password: hashed, phone, clinic });
    res.json({ success: true, doctor_id: doctor._id });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.post('/owner/send-otp', async (req, res) => {
  try {
    const { phone } = req.body;
    const owner = await Owner.findOne({ phone });
    if (!owner) return res.status(404).json({ error: 'Owner not found. Contact your doctor.' });
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    owner.otp = otp;
    owner.otp_expiry = new Date(Date.now() + 10 * 60 * 1000);
    await owner.save();
    console.log('OTP for ' + phone + ': ' + otp);
    res.json({ success: true, message: 'OTP sent', otp });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/owner/verify-otp', async (req, res) => {
  try {
    const { phone, otp } = req.body;
    const owner = await Owner.findOne({ phone });
    if (!owner) return res.status(404).json({ error: 'Owner not found' });
    if (owner.otp !== otp || new Date() > owner.otp_expiry)
      return res.status(401).json({ error: 'Invalid or expired OTP' });
    owner.otp = null; owner.otp_expiry = null;
    await owner.save();
    const token = jwt.sign(
      { id: owner._id, role: 'owner', name: owner.name },
      process.env.JWT_SECRET, { expiresIn: '7d' }
    );
    res.json({ success: true, token, owner: { id: owner._id, name: owner.name, phone: owner.phone } });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;