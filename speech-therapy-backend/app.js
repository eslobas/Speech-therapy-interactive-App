const express = require('express');
const cors = require('cors');
const { errorHandler } = require('./src/utils/http');

const app = express();

app.use(cors());
app.use(express.json());

app.use('/api/auth', require('./src/routes/auth.routes'));
app.use('/api/missions', require('./src/routes/mission.routes'));
app.use('/api/progress', require('./src/routes/progress.routes'));
app.use('/api/therapist', require('./src/routes/therapist.routes'));

app.get('/', (req, res) => {
  res.json({ message: 'Speech Therapy API está a funcionar!' });
});

app.use(errorHandler);

module.exports = app;
