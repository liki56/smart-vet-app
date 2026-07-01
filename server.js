const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));

app.use('/api/auth',     require('./routes/auth'));
app.use('/api/cows',     require('./routes/cows'));
app.use('/api/owners',   require('./routes/owners'));
app.use('/api/sos',      require('./routes/sos'));
app.use('/api/identify', require('./routes/identify'));

app.get('/', (req, res) => res.json({ status: 'SmartVet API running', version: '1.0' }));

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(process.env.PORT || 5000, () =>
      console.log(`✅ Server running on port ${process.env.PORT || 5000}`));
  })
  .catch(err => console.error('❌ MongoDB error:', err));
