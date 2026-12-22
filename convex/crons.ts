// Scheduled real-time sync of new cases / legislation / news into the legal-updates feed.
// Convex runs these on its own infrastructure — no external scheduler, no Docker.
import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Pull configured feeds regularly. Tighten the interval for closer-to-real-time freshness.
crons.interval("sync legal updates", { hours: 6 }, internal.updates.syncFromFeeds, {});

// Daily continuous advocate identity & document expiry monitoring sweep.
crons.interval("continuous advocate verification sweep", { hours: 24 }, internal.barVerification.runContinuousMonitoringSweep, {});

// Daily approved public advocate discovery refresh & outdated-record detection.
crons.interval("refresh public advocate discovery", { hours: 24 }, internal.publicDiscovery.runScheduledPublicCollection, {});

// Daily upcoming court hearing reminder notifications for citizens and advocates.
crons.interval("upcoming hearing reminders", { hours: 24 }, internal.notifications.syncUpcomingHearingReminders, {});

export default crons;
