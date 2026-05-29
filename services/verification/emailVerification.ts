import { SupabaseClient } from "@supabase/supabase-js";
import { resend } from "@/lib/resend";
import { createHash } from "crypto";

export async function sendEmailOTP(
  supabase: SupabaseClient,
  accountId: string,
  email: string
) {
  // 1. Rate limiting: 3 sends per account + email per 10 minutes
  const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from("email_verifications")
    .select("*", { count: "exact", head: true })
    .eq("account_id", accountId)
    .eq("email", email)
    .gte("created_at", tenMinutesAgo);

  if (countError) throw countError;

  if (count && count >= 3) {
    throw new Error("Too many verification attempts. Please try again in 10 minutes.");
  }

  // 2. Generate 6-digit numeric OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const otpHash = createHash("sha256").update(otp).digest("hex");
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  // 3. Store in database
  const { error: insertError } = await supabase
    .from("email_verifications")
    .insert({
      account_id: accountId,
      email,
      otp_hash: otpHash,
      expires_at: expiresAt,
    });

  if (insertError) throw insertError;

  // 4. Send via Resend
  if (!process.env.RESEND_FROM_EMAIL) {
    console.error("[sendEmailOTP] RESEND_FROM_EMAIL environment variable is not defined.");
    throw new Error("Verification system configuration missing (RESEND_FROM_EMAIL).");
  }

  const { error: sendError } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL,
    to: email,
    subject: "Verification Code: " + otp,
    html: `
      <div style="font-family: sans-serif; max-width: 500px; margin: auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #333;">Verification Code</h2>
        <p style="color: #666;">Use the following code to verify your email address on ThinklyLabs. This code expires in 10 minutes.</p>
        <div style="background: #f4f4f4; padding: 20px; text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 5px; border-radius: 5px; margin: 20px 0;">
          ${otp}
        </div>
        <p style="color: #999; font-size: 12px;">If you did not request this, please ignore this email.</p>
      </div>
    `,
  });

  if (sendError) {
    console.error("[sendEmailOTP] Resend error:", sendError);
    throw new Error("Failed to send verification email");
  }

  return { success: true };
}

export async function verifyEmailOTP(
  supabase: SupabaseClient,
  accountId: string,
  email: string,
  otp: string
) {
  // 1. Fetch the latest active OTP for this email and account
  const { data: verification, error: fetchError } = await supabase
    .from("email_verifications")
    .select("*")
    .eq("account_id", accountId)
    .eq("email", email)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  if (fetchError || !verification) {
    throw new Error("No verification request found");
  }

  // 2. Security checks
  if (verification.used_at) {
    throw new Error("This code has already been used");
  }

  if (new Date(verification.expires_at) < new Date()) {
    throw new Error("This code has expired. Please request a new one.");
  }

  if (verification.attempt_count >= 5) {
    throw new Error("Too many failed attempts. Please request a new code.");
  }

  // 3. Verify OTP
  const incomingHash = createHash("sha256").update(String(otp)).digest("hex");

  if (incomingHash !== verification.otp_hash) {
    // Increment attempt count on failure
    await supabase
      .from("email_verifications")
      .update({ attempt_count: verification.attempt_count + 1 })
      .eq("id", verification.id);

    throw new Error("Invalid verification code");
  }

  // 4. Success: Mark as used
  const { error: successError } = await supabase
    .from("email_verifications")
    .update({ used_at: new Date().toISOString() })
    .eq("id", verification.id);

  if (successError) throw successError;

  return { success: true };
}
