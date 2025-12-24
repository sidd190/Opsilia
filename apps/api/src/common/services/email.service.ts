import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Resend } from "resend";

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly fromEmail: string;
  private readonly frontendUrl: string;
  private readonly resend: Resend | null;

  constructor(private readonly configService: ConfigService) {
    this.fromEmail =
      this.configService.get<string>("EMAIL_FROM") || "noreply@opsilia.com";
    this.frontendUrl =
      this.configService.get<string>("FRONTEND_URL") || "http://localhost:3000";

    // Initialize Resend client if API key is configured
    const resendApiKey = this.configService.get<string>("RESEND_API_KEY");
    if (resendApiKey) {
      this.resend = new Resend(resendApiKey);
      this.logger.log("Resend email service initialized");
    } else {
      this.resend = null;
      this.logger.warn(
        "RESEND_API_KEY not configured. Email sending will be disabled in production.",
      );
    }
  }

  /**
   * Send email using Resend API
   */
  private async sendEmail(
    to: string,
    subject: string,
    html: string,
  ): Promise<void> {
    // In development without Resend, log the email instead of sending
    if (process.env.NODE_ENV === "development" && !this.resend) {
      this.logger.log(`[DEV] Email would be sent:`);
      this.logger.log(`[DEV] To: ${to}`);
      this.logger.log(`[DEV] Subject: ${subject}`);
      return;
    }

    // Check if Resend is configured
    if (!this.resend) {
      this.logger.error(
        `Email provider not configured. Cannot send email to ${to}`,
      );
      throw new Error(
        "Email provider not configured. Please set RESEND_API_KEY environment variable.",
      );
    }

    try {
      const result = await this.resend.emails.send({
        from: this.fromEmail,
        to,
        subject,
        html,
      });

      if (result.error) {
        this.logger.error(
          `Failed to send email via Resend: ${JSON.stringify(result.error)}`,
        );
        throw new Error(
          `Failed to send email: ${result.error.message || "Unknown error"}`,
        );
      }

      this.logger.log(
        `Email sent successfully via Resend. ID: ${result.data?.id || "unknown"}`,
      );
    } catch (error) {
      this.logger.error(
        `Error sending email via Resend: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  async sendVerificationEmail(
    email: string,
    name: string | null,
    token: string,
  ): Promise<void> {
    const verificationUrl = `${this.frontendUrl}/verify-email?token=${token}`;

    const subject = "Verify your email address";
    const html = this.getVerificationEmailTemplate(
      name || "User",
      verificationUrl,
    );

    this.logger.log(`Sending verification email to ${email}`);
    await this.sendEmail(email, subject, html);
  }

  /**
   * Send email change verification email
   * Uses a dedicated change-email confirmation URL so the frontend
   * can handle email change separately from initial verification.
   */
  async sendEmailChangeVerification(
    email: string,
    name: string | null,
    token: string,
  ): Promise<void> {
    const verificationUrl = `${this.frontendUrl}/change-email/confirm?token=${token}`;

    const subject = "Confirm your new email address";
    const html = this.getEmailChangeVerificationTemplate(
      name || "User",
      verificationUrl,
    );

    this.logger.log(`Sending email change verification to ${email}`);
    await this.sendEmail(email, subject, html);
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  async sendMergeNotification(
    email: string,
    name: string | null,
    provider: "google" | "github",
  ): Promise<void> {
    const providerName = provider === "google" ? "Google" : "GitHub";
    const subject = `Account merged: ${providerName} connected`;

    const html = this.getMergeNotificationTemplate(
      name || "User",
      providerName,
    );

    this.logger.log(`Sending merge notification email to ${email}`);
    await this.sendEmail(email, subject, html);
  }

  private getVerificationEmailTemplate(name: string, url: string): string {
    const escapedName = this.escapeHtml(name);
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Verify Your Email</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff;">
  <div style="border-bottom: 1px solid #e5e7eb; padding-bottom: 20px; margin-bottom: 30px;">
    <h1 style="color: #111827; margin: 0; font-size: 24px; font-weight: 600;">Verify Your Email</h1>
  </div>
  
  <div style="padding: 0;">
    <p style="color: #111827; margin: 0 0 16px 0;">Hi ${escapedName},</p>
    
    <p style="color: #374151; margin: 0 0 24px 0;">Thank you for signing up for Opsilia! Please verify your email address by clicking the button below:</p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${url}" style="display: inline-block; background: #00AA00; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: 500; font-size: 14px;">Verify Email Address</a>
    </div>
    
    <div style="border-top: 1px solid #e5e7eb; border-bottom: 1px solid #e5e7eb; padding: 16px 0; margin: 24px 0;">
      <p style="font-size: 13px; color: #6b7280; margin: 0 0 8px 0;">Or copy and paste this link into your browser:</p>
      <p style="font-size: 12px; color: #9ca3af; word-break: break-all; margin: 0;">${url}</p>
    </div>
    
    <p style="font-size: 14px; color: #6b7280; margin: 24px 0 0 0;">This link will expire in 24 hours.</p>
    
    <p style="font-size: 14px; color: #6b7280; margin: 16px 0 0 0;">If you didn't create an account with Opsilia, you can safely ignore this email.</p>
  </div>
  
  <div style="border-top: 1px solid #e5e7eb; margin-top: 32px; padding-top: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
    <p style="margin: 0;">© ${new Date().getFullYear()} Opsilia. All rights reserved.</p>
  </div>
</body>
</html>
    `.trim();
  }

  private getEmailChangeVerificationTemplate(
    name: string,
    url: string,
  ): string {
    const escapedName = this.escapeHtml(name);
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirm Your New Email Address</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff;">
  <div style="border-bottom: 1px solid #e5e7eb; padding-bottom: 20px; margin-bottom: 30px;">
    <h1 style="color: #111827; margin: 0; font-size: 24px; font-weight: 600;">Confirm Your New Email Address</h1>
  </div>
  
  <div style="padding: 0;">
    <p style="color: #111827; margin: 0 0 16px 0;">Hi ${escapedName},</p>
    
    <p style="color: #374151; margin: 0 0 24px 0;">You recently requested to change your email address. Please confirm your new email address by clicking the button below:</p>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${url}" style="display: inline-block; background: #00AA00; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: 500; font-size: 14px;">Confirm New Email Address</a>
    </div>
    
    <div style="border-top: 1px solid #e5e7eb; border-bottom: 1px solid #e5e7eb; padding: 16px 0; margin: 24px 0;">
      <p style="font-size: 13px; color: #6b7280; margin: 0 0 8px 0;">Or copy and paste this link into your browser:</p>
      <p style="font-size: 12px; color: #9ca3af; word-break: break-all; margin: 0;">${url}</p>
    </div>
    
    <p style="font-size: 14px; color: #6b7280; margin: 24px 0 0 0;">This link will expire in 24 hours.</p>
    
    <p style="font-size: 14px; color: #6b7280; margin: 16px 0 0 0;">If you didn't request this email change, please ignore this email and contact our support team if you have concerns.</p>
  </div>
  
  <div style="border-top: 1px solid #e5e7eb; margin-top: 32px; padding-top: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
    <p style="margin: 0;">© ${new Date().getFullYear()} Opsilia. All rights reserved.</p>
  </div>
</body>
</html>
    `.trim();
  }

  private getMergeNotificationTemplate(
    name: string,
    providerName: string,
  ): string {
    const escapedName = this.escapeHtml(name);
    const dashboardUrl = `${this.frontendUrl}/dashboard`;
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Account Merged</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff;">
  <div style="border-bottom: 1px solid #e5e7eb; padding-bottom: 20px; margin-bottom: 30px;">
    <h1 style="color: #111827; margin: 0; font-size: 24px; font-weight: 600;">Account Merged Successfully</h1>
  </div>
  
  <div style="padding: 0;">
    <p style="color: #111827; margin: 0 0 16px 0;">Hi ${escapedName},</p>
    
    <p style="color: #374151; margin: 0 0 24px 0;">Your ${providerName} account has been successfully linked to your Opsilia account.</p>
    
    <div style="border: 1px solid #e5e7eb; padding: 16px; margin: 24px 0;">
      <p style="margin: 0 0 12px 0; font-weight: 600; color: #111827; font-size: 14px;">What this means:</p>
      <ul style="margin: 0; padding-left: 20px; color: #374151; font-size: 14px;">
        <li style="margin-bottom: 8px;">You can now sign in using your ${providerName} account</li>
        <li style="margin-bottom: 8px;">All your existing data has been preserved</li>
        <li style="margin-bottom: 0;">Your account security has been enhanced</li>
      </ul>
    </div>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${dashboardUrl}" style="display: inline-block; background: #00AA00; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: 500; font-size: 14px;">Go to Dashboard</a>
    </div>
    
    <div style="border: 1px solid #fbbf24; border-left: 3px solid #f59e0b; padding: 16px; margin: 24px 0;">
      <p style="margin: 0; font-size: 14px; color: #92400e;">
        <strong>Security Notice:</strong> If you didn't merge your account, please contact our support team immediately.
      </p>
    </div>
    
    <p style="font-size: 14px; color: #6b7280; margin: 24px 0 0 0;">
      If you have any questions or concerns, please don't hesitate to contact our support team.
    </p>
  </div>
  
  <div style="border-top: 1px solid #e5e7eb; margin-top: 32px; padding-top: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
    <p style="margin: 0;">© ${new Date().getFullYear()} Opsilia. All rights reserved.</p>
  </div>
</body>
</html>
    `.trim();
  }

  /**
   * Send notification email when a provider is unlinked
   */
  async sendUnlinkNotification(
    email: string,
    name: string,
    provider: "google" | "github",
  ): Promise<void> {
    const providerName = provider === "google" ? "Google" : "GitHub";
    const dashboardUrl = `${this.frontendUrl}/dashboard/developer/settings/password-authentication`;
    const escapedName = this.escapeHtml(name);

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Provider Unlinked - Opsilia</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #ffffff;">
  <div style="border-bottom: 1px solid #e5e7eb; padding-bottom: 20px; margin-bottom: 30px;">
    <h1 style="color: #111827; margin: 0; font-size: 24px; font-weight: 600;">Provider Unlinked</h1>
  </div>
  
  <div style="padding: 0;">
    <p style="color: #111827; margin: 0 0 16px 0; font-size: 16px;">Hello ${escapedName},</p>
    
    <p style="color: #374151; margin: 0 0 24px 0; font-size: 16px;">
      This email confirms that your <strong>${providerName}</strong> account has been successfully unlinked from your Opsilia account.
    </p>
    
    <div style="border: 1px solid #e5e7eb; padding: 16px; margin: 24px 0;">
      <h3 style="margin: 0 0 12px 0; color: #111827; font-size: 14px; font-weight: 600;">What this means:</h3>
      <ul style="margin: 0; padding-left: 20px; color: #374151; font-size: 14px;">
        <li style="margin-bottom: 8px;">You can no longer sign in using your ${providerName} account</li>
        <li style="margin-bottom: 8px;">Your account data remains intact</li>
        <li style="margin-bottom: 0;">You can still sign in using your other authentication methods</li>
      </ul>
    </div>
    
    <div style="text-align: center; margin: 32px 0;">
      <a href="${dashboardUrl}" style="display: inline-block; background: #00AA00; color: white; padding: 12px 24px; text-decoration: none; border-radius: 4px; font-weight: 500; font-size: 14px;">Manage Authentication Methods</a>
    </div>
    
    <div style="border: 1px solid #fbbf24; border-left: 3px solid #f59e0b; padding: 16px; margin: 24px 0;">
      <p style="margin: 0; font-size: 14px; color: #92400e;">
        <strong>Security Notice:</strong> If you didn't unlink this provider, please contact our support team immediately and secure your account.
      </p>
    </div>
    
    <p style="font-size: 14px; color: #6b7280; margin: 24px 0 0 0;">
      If you have any questions or concerns, please don't hesitate to contact our support team.
    </p>
  </div>
  
  <div style="border-top: 1px solid #e5e7eb; margin-top: 32px; padding-top: 20px; text-align: center; color: #9ca3af; font-size: 12px;">
    <p style="margin: 0;">© ${new Date().getFullYear()} Opsilia. All rights reserved.</p>
  </div>
</body>
</html>
    `.trim();

    await this.sendEmail(email, `Provider Unlinked - ${providerName}`, html);
  }
}
