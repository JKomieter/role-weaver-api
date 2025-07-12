import * as Sentry from '@sentry/node';
import supabase from './db/client';

// Ensure to call this before requiring any other modules!
Sentry.init({
    dsn: "https://a4e982b734928f890faa1f7c27238a10@o4508594840403968.ingest.us.sentry.io/4508594841387008",

    // Adds request headers and IP for users, for more info visit:
    // https://docs.sentry.io/platforms/javascript/guides/node/configuration/options/#sendDefaultPii
    sendDefaultPii: true,
    integrations: [
        Sentry.supabaseIntegration({supabaseClient: supabase}),
    ]
});
