import { Router } from 'express';
import adminRoutes from './admin.routes.js';
import authRoutes from './auth.routes.js';
import healthRoutes from './health.routes.js';
import notificationRoutes from './notification.routes.js';
import publicRoutes from './public.routes.js';
import studentRoutes from './student.routes.js';
import webhookRoutes from './webhook.routes.js';

const v1Router: Router = Router();

v1Router.use('/health', healthRoutes);
v1Router.use('/public', publicRoutes);
v1Router.use('/auth', authRoutes);
v1Router.use('/admin', adminRoutes);
v1Router.use('/student', studentRoutes);
v1Router.use('/webhooks', webhookRoutes);
v1Router.use('/notifications', notificationRoutes);

export default v1Router;
