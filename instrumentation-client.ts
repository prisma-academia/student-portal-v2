import { initAnalytics } from './lib/analytics/index.js';

initAnalytics({
  app: 'student',
  analytics: process.env.NEXT_PUBLIC_ANALYTICS_ENABLED,
  errors: process.env.NEXT_PUBLIC_ERRORS_ENABLED,
  replay: process.env.NEXT_PUBLIC_REPLAY_ENABLED,
  website: process.env.NEXT_PUBLIC_UMAMI_WEBSITE_ID,
  dsn: process.env.NEXT_PUBLIC_GLITCHTIP_DSN,
  release: process.env.NEXT_PUBLIC_RELEASE_SHA || process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA,
});
