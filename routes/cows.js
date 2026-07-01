const express  = require('express');
const Cow      = require('../models/Cow');
const auth     = require('../middleware/auth');
const multer   = require('multer');
const axios    = require('axios');
const FormData = require('form-data');
const fs2       = require('fs');
const router   = express.Router();

const upload = multer({ dest: 'uploads/' });

router.post('/register-with-nose', auth, upload.array('nose_images', 5), async (req, res) => {
  try {
    if (req.user.role !== 'doctor')
      return res.status(403).json({ error: 'Doctors only' });
    const { cow_id, name, owner_id, ear_tag_id, breed, age_months, weight_kg, gender, mother_id, father_id } = req.body;
    const existing = await Cow.findOne({ cow_id });
    if (existing) {
      req.files?.forEach(f => { try { fs2.unlinkSync(f.path); } catch {} });
      return res.status(400).json({ error: 'Cow already registered' });
    }
    const embeddings = [];
    const AI_URL = process.env.AI_SERVICE_URL;
    for (const file of req.files || []) {
      try {
        const form = new FormData();
        form.append('file', fs2.createReadStream(file.path), { filename: 'nose.jpg', contentType: 'image/jpeg' });
        const aiRes = await axios.post(AI_URL + '/get-embedding', form, { headers: form.getHeaders(), timeout: 30000 });
        if (aiRes.data.success && aiRes.data.embedding) {
          embeddings.push(aiRes.data.embedding);
          console.log('Embedding ' + embeddings.length + ' extracted');
        }
      } catch (e) { console.log('Embedding error:', e.message); }
      finally { try { fs2.unlinkSync(file.path); } catch {} }
    }
    const cow = await Cow.create({
      cow_id, name, owner_id: owner_id || null, ear_tag_id, breed,
      age_months: Number(age_months)||0, weight_kg: Number(weight_kg)||0,
      gender: gender||'female', mother_id, father_id, embeddings
    });
    res.json({ success: true, message: 'Cow registered!', cow_id: cow.cow_id, embeddings_count: embeddings.length });
  } catch (err) {
    req.files?.forEach(f => { try { fs2.unlinkSync(f.path); } catch {} });
    res.status(400).json({ error: err.message });
  }
});

router.post('/identify-nose', auth, upload.single('image'), async (req, res) => {
  try {
    const AI_URL = process.env.AI_SERVICE_URL;
    const form = new FormData();
    form.append('file', fs2.createReadStream(req.file.path), { filename: 'scan.jpg', contentType: 'image/jpeg' });
    let scanEmb; let nose_detected = false;
    try {
      const aiRes = await axios.post(AI_URL + '/get-embedding', form, { headers: form.getHeaders(), timeout: 30000 });
      scanEmb = aiRes.data.embedding;
      nose_detected = aiRes.data.nose_detected;
    } finally { try { fs2.unlinkSync(req.file.path); } catch {} }
    const cows = await Cow.find(
      { embeddings: { $exists: true, $not: { $size: 0 } } },
      { cow_id:1, embeddings:1, name:1, owner_id:1, ear_tag_id:1, breed:1, age_months:1, weight_kg:1, gender:1 }
    ).populate('owner_id', 'name phone email address');
    function cosineSim(a, b) {
      let dot=0, na=0, nb=0;
      for (let i=0; i<a.length; i++) { dot+=a[i]*b[i]; na+=a[i]*a[i]; nb+=b[i]*b[i]; }
      return dot/(Math.sqrt(na)*Math.sqrt(nb));
    }
    let bestCow=null, bestScore=-1;
    for (const cow of cows) {
      for (const emb of cow.embeddings) {
        const score = cosineSim(scanEmb, emb);
        if (score > bestScore) { bestScore=score; bestCow=cow; }
      }
    }
    const score = Math.round(bestScore*1000)/10;
    const level = score>90 ? 'STRONG' : score>70 ? 'MEDIUM' : 'WEAK';
    const allScores = cows.map(c => {
      let max=-1;
      for (const emb of c.embeddings) { const s=cosineSim(scanEmb,emb); if(s>max) max=s; }
      return { cow_id: c.cow_id, score: Math.round(max*1000)/10 };
    }).sort((a,b)=>b.score-a.score).slice(0,3);
    res.json({
      success: true, cow_id: bestCow.cow_id, score, level, nose_detected,
      action: level==='STRONG'?'AUTO_IDENTIFY':level==='MEDIUM'?'SHOW_WITH_CAUTION':'REQUEST_RESCAN',
      top3: allScores,
      cow_details: {
        cow_id: bestCow.cow_id, name: bestCow.name,
        ear_tag_id: bestCow.ear_tag_id, breed: bestCow.breed,
        age_months: bestCow.age_months, weight_kg: bestCow.weight_kg,
        gender: bestCow.gender, owner: bestCow.owner_id
      }
    });
  } catch (err) {
    try { fs2.unlinkSync(req.file?.path); } catch {}
    res.status(500).json({ error: err.message });
  }
});

router.post('/register', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') return res.status(403).json({ error: 'Doctors only' });
    const { cow_id, name, owner_id, ear_tag_id, breed, age_months, weight_kg, gender, mother_id, father_id } = req.body;
    const existing = await Cow.findOne({ cow_id });
    if (existing) return res.status(400).json({ error: 'Cow already registered', cow: existing });
    const cow = await Cow.create({ cow_id, name, owner_id, ear_tag_id, breed, age_months: Number(age_months)||0, weight_kg: Number(weight_kg)||0, gender, mother_id, father_id });
    res.json({ success: true, cow });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

router.get('/vaccinations/due', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') return res.status(403).json({ error: 'Doctors only' });
    const today = new Date();
    const in7days = new Date(today.getTime()+7*24*60*60*1000);
    const cows = await Cow.find({ 'vaccinations.next_due': { $gte: today, $lte: in7days } })
      .populate('owner_id','name phone').select('cow_id name vaccinations owner_id');
    const alerts = [];
    cows.forEach(cow => {
      cow.vaccinations.forEach(v => {
        if (v.next_due>=today && v.next_due<=in7days)
          alerts.push({ cow_id:cow.cow_id, cow_name:cow.name, owner:cow.owner_id, vaccine:v.name, due_date:v.next_due });
      });
    });
    res.json({ success: true, total: alerts.length, alerts });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/', auth, async (req, res) => {
  try {
    const cows = await Cow.find().populate('owner_id','name phone').select('-embeddings');
    res.json({ success: true, total: cows.length, cows });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.get('/:cow_id', auth, async (req, res) => {
  try {
    const cow = await Cow.findOne({ cow_id: req.params.cow_id })
      .populate('owner_id','name phone email').select('-embeddings');
    res.json({ success: true, cow });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:cow_id/medical', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') return res.status(403).json({ error: 'Doctors only' });
    const { type, description } = req.body;
    const cow = await Cow.findOneAndUpdate(
      { cow_id: req.params.cow_id },
      { $push: { medical_records: { type, description, doctor_id: req.user.id } } },
      { new: true }
    );
    res.json({ success: true, medical_records: cow.medical_records });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/:cow_id/vaccination', auth, async (req, res) => {
  try {
    if (req.user.role !== 'doctor') return res.status(403).json({ error: 'Doctors only' });
    const { name, date_given, next_due } = req.body;
    const cow = await Cow.findOneAndUpdate(
      { cow_id: req.params.cow_id },
      { $push: { vaccinations: { name, date_given, next_due } } },
      { new: true }
    );
    res.json({ success: true, vaccinations: cow.vaccinations });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;