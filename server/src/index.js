require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/authRoutes');
const editionsRoutes = require('./routes/editionsRoutes');
const votesRoutes = require('./routes/votesRoutes');
const adminRoutes = require('./routes/adminRoutes');
const requireAuth = require('./middleware/requireAuth');
const errorHandler = require('./middleware/errorHandler');

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use('/auth', authRoutes);
app.use('/editions', requireAuth, editionsRoutes);
app.use('/votes', requireAuth, votesRoutes);
app.use('/admin', requireAuth, adminRoutes);

app.use(errorHandler);

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

module.exports = app;
