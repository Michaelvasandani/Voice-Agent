function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function getEnv() {
  return {
    googleCalendarId: required("GOOGLE_CALENDAR_ID"),
    googleServiceAccountEmail: required("GOOGLE_SERVICE_ACCOUNT_EMAIL"),
    googlePrivateKey: required("GOOGLE_PRIVATE_KEY"),
    blandApiKey: required("BLAND_API_KEY"),
    blandWebhookSecret: required("BLAND_WEBHOOK_SECRET"),
    resendApiKey: required("RESEND_API_KEY"),
    notificationEmail: required("NOTIFICATION_EMAIL"),
  };
}
