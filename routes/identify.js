const express = require('express');
const Cow     = require('../models/Cow');
const router  = express.Router();

function cosineSim(a, b) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; normA += a[i] * a[i]; normB += b[i] * b[i];
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

router.post('/nose', async (req, res) => {
  try {
    const { embedding } = req.body;
    if (!embedding || !Array.isArray(embedding))
      return res.status(400).json({ error: 'embedding array required' });

    const cows = await Cow.find(
      { embeddings: { $exists: true, $ne: [] } },
      { cow_id: 1, embeddings: 1, owner_id: 1 }
    ).populate('owner_id', 'name phone');

    if (!cows.length) return res.status(404).json({ error: 'No cows registered' });

    let bestCow = null, bestScore = -1;
    for (const cow of cows) {
      for (const emb of cow.embeddings) {
        const score = cosineSim(embedding, emb);
        if (score > bestScore) { bestScore = score; bestCow = cow; }
      }
    }

    const level = bestScore > 0.90 ? 'STRONG' : bestScore > 0.70 ? 'MEDIUM' : 'WEAK';
    res.json({
      success: true, cow_id: bestCow.cow_id,
      score: Math.round(bestScore * 100), level,
      owner: bestCow.owner_id,
      action: level === 'STRONG' ? 'AUTO_IDENTIFY' : level === 'MEDIUM' ? 'SHOW_WITH_CAUTION' : 'REQUEST_RESCAN'
    });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
