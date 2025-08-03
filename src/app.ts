import express from 'express';
import './sentry';
import helmet from "helmet";
import morgan from "morgan";
import router from './routes';
import redisRateLimiter from './middleware/rateLimiter';
import errorHandler from './middleware/errorHandler';
import logger from './config/logger';
import * as Sentry from "@sentry/node";
import './jobs/renewDailyQuota';
import './jobs/expireChatBoosts';

const app = express();

app.use(express.json());
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));
app.use(helmet());
app.use(redisRateLimiter);
app.use(router);
app.get('/health', (req, res) => {  
    res.status(200).json({ status: 'OK' });
});
app.use(errorHandler);

Sentry.setupExpressErrorHandler(app);

export default app;

