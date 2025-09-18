import * as cron from 'cron';
import supabase from '../db/client';

// Purge old threads that haven't been interacted with in 90 days
const purgeOldThreadsJob = new cron.CronJob('0 3 * * *', async () => {
    try {
        const ninetyDaysAgo = new Date();
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

        const { data, error } = await supabase
            .from('threads')
            .delete()
            .lt('updated_at', ninetyDaysAgo.toISOString())
            .select('id');

        if (error) {
            console.error('Error purging old threads:', error);
        } else {
            console.log(`Purged ${data.length} old threads.`);
        }
    } catch (error) {
        console.error('Unexpected error during old thread purge:', error);
    }
}, null, true, 'America/New_York');
purgeOldThreadsJob.start();
export default purgeOldThreadsJob;