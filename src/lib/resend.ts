import { Resend } from "resend";
import { getEnv } from "./env.js";

export function createResendClient() {
  const env = getEnv();
  return new Resend(env.resendApiKey);
}
