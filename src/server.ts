import app from './app';
import './jobs/renewDailyQuota';
import './jobs/expireChatBoosts';

const hostname = "0.0.0.0";
const port = process.env.PORT ? parseInt(process.env.PORT) : 4500;

app.listen(port, hostname, () => {
    console.log(`Server running on port ${port}`);
});