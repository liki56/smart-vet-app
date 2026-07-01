const express = require('express');
const SOS     = require('../models/SOS');
const auth    = require('../middleware/auth');
const router  = express.Router();

router.post('/report', async (req, res) => {
  try {
    const { image_url, latitude, longitude, address, notes } = req.body;
    const sos = await SOS.create({ image_url, location: { latitude, longitude, address }, notes });
    res.json({ success: true, sos_id: sos._id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/owner-report', auth, async (req, res) => {
  try {
    const { cow_id, latitude, longitude, address, notes } = req.body;
    const sos = await SOS.create({
      owner_id: req.user.id, reported_by: 'owner',
      location: { latitude, longitude, address }, notes
    });
    const Cow = require('../models/Cow');
    await Cow.findOneAndUpdate({ cow_id }, { is_lost: true });
    res.json({ success: true, sos_id: sos._id });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/alerts', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') return res.status(403).json({ error: 'Doctors only' });
    const alerts = await SOS.find({ status: 'pending' })
      .populate('owner_id', 'name phone')
      .populate('matched_cow', 'cow_id name')
      .sort({ createdAt: -1 });
    res.json({ success: true, total: alerts.length, alerts });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/:sos_id/resolve', auth, async (req, res) => {
  try {
    const sos = await SOS.findByIdAndUpdate(req.params.sos_id, req.body, { new: true });
    res.json({ success: true, sos });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
