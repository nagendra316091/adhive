require('dotenv').config();
const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/db');
const bootstrap = require('./bootstrap');
const errorHandler = require('./middleware/errorHandler');
const ApiError = require('./utils/ApiError');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const adRoutes = require('./routes/adRoutes');
const promptRoutes = require('./routes/promptRoutes');
const packRoutes = require('./routes/packRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const purchaseRoutes = require('./routes/purchaseRoutes');
const subscriptionRoutes = require('./routes/subscriptionRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const reviewRoutes = require('./routes/reviewRoutes');
const hireRoutes = require('./routes/hireRoutes');
const messageRoutes = require('./routes/messageRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');
const searchRoutes = require('./routes/searchRoutes');
const attachSocket = require('./socket');

const app = express();
connectDB().then(() => bootstrap().catch((e) => console.error('[bootstrap] failed:', e.message)));

// Stripe + Razorpay webhooks need the raw body — mount BEFORE express.json()
app.use('/api/payments/webhook', express.raw({ type: 'application/json' }));
app.use('/api/payments/razorpay/webhook', express.raw({ type: 'application/json' }));

app.use(helmet());
app.use(compression());
app.use(cookieParser());
app.use(
  cors({
    origin: process.env.CLIENT_URL?.split(',') ?? '*',
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(mongoSanitize());
app.use(xss());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  message: { message: 'Too many requests, slow down.' },
});
app.use('/api/auth', authLimiter);

// Serve dev-mode uploaded files. In production with Cloudinary configured,
// nothing lands in this directory so the route just returns 404s.
const { UPLOADS_ROOT } = require('./config/uploadStorage');
app.use('/uploads', express.static(UPLOADS_ROOT, {
  maxAge: '1y',
  fallthrough: true,
}));

app.get('/api/health', (_req, res) =>
  res.json({ status: 'ok', uptime: process.uptime(), ts: Date.now() })
);

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/ads', adRoutes);
app.use('/api/prompts', promptRoutes);
app.use('/api/packs', packRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/hire', hireRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/search', searchRoutes);

app.use((req, _res, next) => next(new ApiError(404, `Route ${req.originalUrl} not found`)));
app.use(errorHandler);

// Wrap Express in a Node http server so Socket.io can attach to it.
// Controllers can access the io instance via req.app.locals.io.
const server = http.createServer(app);
const io = attachSocket(server);
app.locals.io = io;

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`API + Socket.io listening on :${PORT}`));
