import * as Sentry from '@sentry/node';
import supabase from './db/client';

// Ensure to call this before requiring any other modules!
Sentry.init({
    dsn: "https://ee28f9b6cf0b54136f2e7290c149e642@o4509952985792512.ingest.us.sentry.io/4509952986120192",

    // Adds request headers and IP for users, for more info visit:
    // https://docs.sentry.io/platforms/javascript/guides/node/configuration/options/#sendDefaultPii
    sendDefaultPii: true,
    integrations: [
        Sentry.supabaseIntegration({supabaseClient: supabase}),
    ]
});
