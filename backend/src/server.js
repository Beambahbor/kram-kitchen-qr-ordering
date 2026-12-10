const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { initSchema } = require('./db/database');
const { seedDatabase } = require('./db/seed');

const menuRoutes = require('./routes/menu');
const tablesRoutes = require('./routes/tables');
const ordersRoutes = require('./routes/orders');
const serviceCallsRoutes = require('./routes/serviceCalls');
const adminRoutes = require('./routes/admin');

initSchema();
seedDatabase();

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'kram-kitchen-backend', time: new Date().toISOString() });
});

app.use('/api', menuRoutes);
app.use('/api/tables', tablesRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/service-calls', serviceCallsRoutes);
app.use('/api/admin', adminRoutes);

app.use((err, req, res, next) => {
  console.error('[API Error]', err);
  res.status(500).json({ error: 'เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์' });
});

app.listen(PORT, () => {
  console.log(`KRAM Kitchen Backend API running on http://localhost:${PORT}`);
});
