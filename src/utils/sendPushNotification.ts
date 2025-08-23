import fetch from 'node-fetch';
import {config} from 'dotenv';
import logger from '../config/logger';

config()

const ONESIGNAL_API_KEY = process.env.ONESIGNAL_APP_API_KEY;
const ONESIGNAL_APP_ID = process.env.ONESIGNAL_APP_ID;

async function sendPushNotification({
    name,
    headings,
    contents,
    included_segments,
}: {
    name: string;
    headings: string;
    contents: string ;
    included_segments: string[];
}) {
    const response = await fetch('https://api.onesignal.com/notifications', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Authorization': `Key ${ONESIGNAL_API_KEY}`,
        },
        body: JSON.stringify({
            app_id: ONESIGNAL_APP_ID,
            target_channel: 'push',
            name,
            headings: { en: headings },
            contents: { en: contents },
            included_segments,
            ios_attachments: {
                onesignal_logo: 'https://acaqzbtxrwoozsgosvzm.supabase.co/storage/v1/object/public/rw/RW%201%20(1).webp'
            },
            big_picture: 'https://acaqzbtxrwoozsgosvzm.supabase.co/storage/v1/object/public/rw/RW%201%20(1).webp'
        }),
    });

    const data = await response.json();
    logger.info(`Push notification sent: ${JSON.stringify(data)}`);
}

export default sendPushNotification;