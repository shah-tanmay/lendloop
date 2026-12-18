import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval("stamp utc day", { hours: 1 }, internal.clock.stampTodayInternal, {});

export default crons;
