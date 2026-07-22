import { google } from "googleapis";
import { getEnv } from "./env.js";

export function createCalendarClient() {
  const env = getEnv();

  const auth = new google.auth.JWT({
    email: env.googleServiceAccountEmail,
    key: env.googlePrivateKey.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/calendar"],
  });

  return google.calendar({ version: "v3", auth });
}
