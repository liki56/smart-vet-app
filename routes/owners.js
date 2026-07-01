const express = require('express');
const Owner   = require('../models/Owner');
const Cow     = require('../models/Cow');
const auth    = require('../middleware/auth');
const router  = express.Router();

router.post('/create', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') return res.status(403).json({ error: 'Doctors only' });
    const { name, phone, email, address } = req.body;
    const owner = await Owner.create({ name, phone, email, address, created_by: req.user.id });
    res.json({ success: true, owner });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.get('/all', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') return res.status(403).json({ error: 'Doctors only' });
    const owners = await Owner.find({ created_by: req.user.id });
    res.json({ success: true, owners });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:id/cows', auth, async (req, res) => {
  try {
    const cows = await Cow.find({ owner_id: req.params.id }).select('-embeddings');
    res.json({ success: true, cows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
