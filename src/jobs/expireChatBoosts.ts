import * as cron from 'cron';
import supabase from '../db/client';

// Job to expire chat boosts at midnight every day
export const expireChatBoostsJob = new cron.CronJob('0 0 * * *', async () => {
    try {
        const { data, error } = await supabase
            .from('boosts')
            .update({ expires_at: new Date().toISOString() }) // Set expires_at to current time
            .is('expires_at', null) 
            .select('id');

        if (error) {
            console.error('Error expiring chat boosts:', error);
        } else {
            console.log(`Expired ${data.length} chat boosts.`);
        }
    } catch (error) {
        console.error('Unexpected error during chat boosts expiration:', error);
    }
}
, null, true, 'America/New_York');
expireChatBoostsJob.start();
export default expireChatBoostsJob;