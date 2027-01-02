// DEC-116: one switch for environment-specific labels. NEXT_PUBLIC_APP_ENV is inlined at build time (server and client),
// so each deployment has a fixed value. APP_ENV is a fallback for older environments.
// Production (`production`): demo and simulated labels are hidden. Preview and Development (`staging`): labels stay.
export const APP_MODE: string = process.env.NEXT_PUBLIC_APP_ENV ?? process.env.APP_ENV ?? "development";
export const IS_PRODUCTION: boolean = APP_MODE === "production";
