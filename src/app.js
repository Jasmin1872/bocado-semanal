import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import morgan from 'morgan';


//import routes
import authRoutes from './routes/auth.routes.js';
import taskRoutes from './routes/task.routes.js'
import providerRoutes from './routes/provider.routes.js';
import catalogRoutes from './routes/catalog.routes.js';
import orderRoutes from './routes/order.routes.js';
import requestRoutes from './routes/request.routes.js';
import ratingRoutes from './routes/rating.routes.js';
import checkoutRoutes from './routes/checkout.routes.js';
import contactRoutes from './routes/contact.routes.js';
import providerReviewRoutes from './routes/providerReview.routes.js';


//crear la aplicacion de express
const app = express();
// En Vercel la interfaz y la API comparten origen; en desarrollo se conserva CORS local.
if (!process.env.VERCEL) app.use(cors());
app.use(express.json());
app.use(morgan('dev'));


app.get('/', (req, res) => res.json({ok: true, name: 'todo-pwa-api'}));
app.use('/api/tasks', taskRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/provider', providerRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/checkout', checkoutRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/admin', providerReviewRoutes);





export default app;
