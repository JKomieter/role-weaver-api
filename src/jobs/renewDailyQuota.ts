import * as cron from 'cron';
import supabase from '../db/client';

// Renew daily quota for all users at midnight
export const renewDailyQuotaJob = new cron.CronJob('0 0 * * *', async () => {
    try {
        const { data, error } = await supabase
            .from('profiles')
            .update({ daily_quota: 20 }) // Reset daily quota to 100
            .select('id');

        if (error) {
            console.error('Error renewing daily quota:', error);
        } else {
            console.log(`Daily quota renewed for ${data.length} users.`);
        }
    } catch (error) {
        console.error('Unexpected error during daily quota renewal:', error);
    }
}
, null, true, 'America/New_York'); 
renewDailyQuotaJob.start();
export default renewDailyQuotaJob;