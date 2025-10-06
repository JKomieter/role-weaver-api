import * as cron from 'cron';
import supabase from '../db/client';
import * as Sentry from '@sentry/node';
import logger from '../config/logger';

// Renew daily quota for all users at midnight
const renewDailyQuotaJob = new cron.CronJob('0 0 * * *', async () => {
    try {
        const { data, error } = await supabase
            .from('profiles')
            .update({ 
                daily_quota_left: 20, 
                last_quota_reset: new Date().toISOString()
            }) // Reset daily quota to 20
            // .or('id.not.is.null')
            .lt('daily_quota_left', 20) // Only update users with less than 20 left
            .select('id');

        if (error) {
            throw error;
        } else {
            console.log(`Daily quota renewed for ${data.length} users.`);
        }
    } catch (error) {
        logger.error('Unexpected error during daily quota renewal:', error);
        Sentry.captureException(error)
    }
}
, null, true, 'America/New_York'); 
renewDailyQuotaJob.start();
export default renewDailyQuotaJob;