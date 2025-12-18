import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly fromEmail: string;
  private readonly frontendUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.fromEmail =
      this.configService.get<string>("EMAIL_FROM") || "noreply@opsilia.com";
    this.frontendUrl =
      this.configService.get<string>("FRONTEND_URL") || "http://localhost:3000";
  }

  async sendVerificationEmail(
    email: string,
    name: string | null,
    token: string,
  ): Promise<void> {
    const verificationUrl = `${this.frontendUrl}/auth/verify-email?token=${token}`;

    const subject = "Verify your email address";
    const _html = this.getVerificationEmailTemplate(
      name || "User",
      verificationUrl,
    );

    this.logger.log(`Sending verification email`);

    // In development, log the email instead of sending
    if (process.env.NODE_ENV === "development") {
      this.logger.log(`[DEV] Verification email would be sent`);
      this.logger.log(`[DEV] Subject: ${subject}`);
      return;
    }

    // TODO: Integrate with email provider (Resend, SendGrid, etc.)
    this.logger.error(`Email provider not configured. Cannot send email`);
    throw new Error(
      "Email provider not configured. Please configure an email service provider.",
    );
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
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
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 8px 8px 0 0;">
    <h1 style="color: white; margin: 0;">Verify Your Email</h1>
  </div>
  
  <div style="background: #f7fafc; padding: 30px; border-radius: 0 0 8px 8px;">
    <p>Hi ${escapedName},</p>
    
    <p>Thank you for signing up for Opsilia! Please verify your email address by clicking the button below:</p>
    
    <div style="text-align: center; margin: 30px 0;">
      <a href="${url}" style="display: inline-block; background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; font-weight: 600;">Verify Email Address</a>
    </div>
    
    <p style="font-size: 14px; color: #666;">Or copy and paste this link into your browser:</p>
    <p style="font-size: 12px; color: #999; word-break: break-all;">${url}</p>
    
    <p style="font-size: 14px; color: #666; margin-top: 30px;">This link will expire in 24 hours.</p>
    
    <p style="font-size: 14px; color: #666; margin-top: 30px;">If you didn't create an account with Opsilia, you can safely ignore this email.</p>
  </div>
  
  <div style="text-align: center; margin-top: 20px; padding: 20px; color: #999; font-size: 12px;">
    <p>© ${new Date().getFullYear()} Opsilia. All rights reserved.</p>
  </div>
</body>
</html>
    `.trim();
  }
}
