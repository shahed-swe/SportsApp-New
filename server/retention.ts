import { Resend } from "resend";
import { storage } from "./storage";
import type { RetentionEmailSettings, User } from "@shared/schema";

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

const RETENTION_CHECK_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours in milliseconds

interface TierConfig {
  tier: "tier1" | "tier2" | "tier3";
  daysField: "tier1Days" | "tier2Days" | "tier3Days";
  subjectField: "tier1Subject" | "tier2Subject" | "tier3Subject";
  bodyField: "tier1Body" | "tier2Body" | "tier3Body";
}

interface UserActivityData {
  unreadNotifications: number;
  unreadMessages: number;
  points: number;
  cashValue: string;
}

const TIER_CONFIGS: TierConfig[] = [
  { tier: "tier1", daysField: "tier1Days", subjectField: "tier1Subject", bodyField: "tier1Body" },
  { tier: "tier2", daysField: "tier2Days", subjectField: "tier2Subject", bodyField: "tier2Body" },
  { tier: "tier3", daysField: "tier3Days", subjectField: "tier3Subject", bodyField: "tier3Body" },
];

async function getUserActivityData(userId: number): Promise<UserActivityData> {
  try {
    const [unreadNotifications, unreadMessages, user] = await Promise.all([
      storage.getUnreadNotificationCount(userId),
      storage.getUnreadConversationsCount(userId),
      storage.getUser(userId),
    ]);

    const points = user?.points || 0;
    const cashValue = `₹${Math.floor(points / 5)}`; // ₹1 per 5 points

    return {
      unreadNotifications,
      unreadMessages,
      points,
      cashValue,
    };
  } catch (error) {
    console.error(`[Retention] Error fetching activity data for user ${userId}:`, error);
    return {
      unreadNotifications: 0,
      unreadMessages: 0,
      points: 0,
      cashValue: "₹0",
    };
  }
}

function generateActivityAlertsHtml(activity: UserActivityData): string {
  const alerts: string[] = [];

  if (activity.unreadNotifications > 0) {
    alerts.push(`
      <div style="background: #fff3e0; padding: 12px 15px; border-radius: 8px; margin-bottom: 10px; border-left: 4px solid #ff9800;">
        <span style="color: #e65100; font-weight: bold;">🔔 ${activity.unreadNotifications} unread notification${activity.unreadNotifications > 1 ? 's' : ''}</span>
        <span style="color: #666;"> waiting for you!</span>
      </div>
    `);
  }

  if (activity.unreadMessages > 0) {
    alerts.push(`
      <div style="background: #e3f2fd; padding: 12px 15px; border-radius: 8px; margin-bottom: 10px; border-left: 4px solid #2196f3;">
        <span style="color: #1565c0; font-weight: bold;">💬 ${activity.unreadMessages} unread message${activity.unreadMessages > 1 ? 's' : ''}</span>
        <span style="color: #666;"> from your friends!</span>
      </div>
    `);
  }

  if (activity.points > 0) {
    alerts.push(`
      <div style="background: #e8f5e9; padding: 12px 15px; border-radius: 8px; margin-bottom: 10px; border-left: 4px solid #4caf50;">
        <span style="color: #2e7d32; font-weight: bold;">💰 ${activity.points} points</span>
        <span style="color: #666;"> on your profile worth <strong style="color: #2e7d32;">${activity.cashValue}</strong>!</span>
      </div>
    `);

    if (activity.points >= 50) {
      alerts.push(`
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 15px; border-radius: 8px; margin-bottom: 10px; text-align: center;">
          <span style="color: white; font-weight: bold;">🎉 You can redeem your points for real cash!</span>
          <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0 0; font-size: 14px;">
            Come back and convert your ${activity.points} points into ${activity.cashValue}
          </p>
        </div>
      `);
    }
  }

  if (alerts.length === 0) {
    return '';
  }

  return `
    <div style="margin: 20px 0; padding: 20px; background: #fafafa; border-radius: 10px;">
      <h3 style="color: #333; margin: 0 0 15px 0; font-size: 16px;">📊 Your Activity Summary</h3>
      ${alerts.join('')}
    </div>
  `;
}

async function sendRetentionEmail(
  user: User,
  subject: string,
  body: string,
  tier: string,
  activityData: UserActivityData
): Promise<boolean> {
  try {
    if (!process.env.RESEND_API_KEY) {
      console.log(`[Retention] Skipping email to ${user.email} - No RESEND_API_KEY configured`);
      return false;
    }

    const activityAlertsHtml = generateActivityAlertsHtml(activityData);

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0; text-align: center;">SportsApp</h1>
        </div>
        <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
          <h2 style="color: #333; margin-top: 0;">Hey ${user.fullName}!</h2>
          <p style="color: #666; font-size: 16px; line-height: 1.6;">${body}</p>
          ${activityAlertsHtml}
          <div style="text-align: center; margin-top: 30px;">
            <a href="https://sportsapp.replit.app" 
               style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                      color: white; 
                      padding: 15px 30px; 
                      border-radius: 25px; 
                      text-decoration: none; 
                      font-weight: bold;
                      display: inline-block;">
              Come Back to SportsApp
            </a>
          </div>
          <p style="color: #999; font-size: 12px; margin-top: 30px; text-align: center;">
            You're receiving this email because you're a member of SportsApp.
          </p>
        </div>
      </div>
    `;

    const { data, error } = await resend!.emails.send({
      from: "SportsApp <onboarding@resend.dev>",
      to: [user.email],
      subject: subject,
      html: htmlBody,
    });

    if (error) {
      console.error(`[Retention] Failed to send email to ${user.email}:`, error);
      return false;
    }

    console.log(`[Retention] Email sent to ${user.email} (${tier}) - ID: ${data?.id}`);
    return true;
  } catch (error) {
    console.error(`[Retention] Error sending email to ${user.email}:`, error);
    return false;
  }
}

async function processRetentionEmails(): Promise<void> {
  console.log("[Retention] Starting retention email check...");

  try {
    const settings = await storage.getRetentionEmailSettings();
    
    if (!settings || !settings.isEnabled) {
      console.log("[Retention] Retention emails are disabled. Skipping.");
      return;
    }

    let totalSent = 0;

    for (const config of TIER_CONFIGS) {
      const days = settings[config.daysField];
      const subject = settings[config.subjectField];
      const body = settings[config.bodyField];

      console.log(`[Retention] Checking ${config.tier} (${days} days inactive)...`);

      const inactiveUsers = await storage.getInactiveUsersForTier(config.tier, days);
      console.log(`[Retention] Found ${inactiveUsers.length} users for ${config.tier}`);

      for (const user of inactiveUsers) {
        // Fetch personalized activity data for this user
        const activityData = await getUserActivityData(user.id);
        const success = await sendRetentionEmail(user, subject, body, config.tier, activityData);
        
        if (success) {
          await storage.createRetentionEmailLog({
            userId: user.id,
            tier: config.tier,
            emailSubject: subject,
            emailBody: body,
          });
          totalSent++;
        }
      }
    }

    console.log(`[Retention] Completed. Sent ${totalSent} emails.`);
  } catch (error) {
    console.error("[Retention] Error processing retention emails:", error);
  }
}

let retentionInterval: NodeJS.Timeout | null = null;
let lastRunDate: string | null = null;

function shouldRunToday(): boolean {
  const today = new Date().toDateString();
  if (lastRunDate === today) {
    return false;
  }
  lastRunDate = today;
  return true;
}

export function startRetentionScheduler(): void {
  console.log("[Retention] Scheduler initialized. Will run daily at next check.");
  
  // Check every hour if we should run the daily job
  retentionInterval = setInterval(async () => {
    if (shouldRunToday()) {
      await processRetentionEmails();
    }
  }, 60 * 60 * 1000); // Check every hour

  // Also run on startup if it's a new day
  setTimeout(async () => {
    if (shouldRunToday()) {
      await processRetentionEmails();
    }
  }, 10000); // Wait 10 seconds after startup
}

export function stopRetentionScheduler(): void {
  if (retentionInterval) {
    clearInterval(retentionInterval);
    retentionInterval = null;
    console.log("[Retention] Scheduler stopped.");
  }
}

// Manual trigger for testing
export async function triggerRetentionEmails(): Promise<{ success: boolean; message: string }> {
  try {
    await processRetentionEmails();
    return { success: true, message: "Retention emails processed successfully" };
  } catch (error) {
    return { success: false, message: `Error: ${error}` };
  }
}

// Send a test email to verify the email configuration with sample personalized data
export async function sendTestEmail(email: string): Promise<{ success: boolean; message: string }> {
  try {
    if (!process.env.RESEND_API_KEY) {
      return { success: false, message: "RESEND_API_KEY is not configured" };
    }

    // Sample activity data for preview
    const sampleActivityData: UserActivityData = {
      unreadNotifications: 5,
      unreadMessages: 2,
      points: 150,
      cashValue: "₹30",
    };

    const activityAlertsHtml = generateActivityAlertsHtml(sampleActivityData);

    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 20px; border-radius: 10px 10px 0 0;">
          <h1 style="color: white; margin: 0; text-align: center;">SportsApp</h1>
        </div>
        <div style="background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px;">
          <h2 style="color: #333; margin-top: 0;">Hey there!</h2>
          <p style="color: #666; font-size: 16px; line-height: 1.6;">
            This is a test email from your SportsApp retention email system. 
            Below is a preview of how personalized activity alerts will appear in real emails.
          </p>
          <div style="background: #e8f5e9; padding: 15px; border-radius: 8px; margin: 20px 0;">
            <p style="color: #2e7d32; margin: 0;">
              ✅ Email configuration is working properly.
            </p>
          </div>
          <div style="background: #fff8e1; padding: 15px; border-radius: 8px; margin-bottom: 15px;">
            <p style="color: #f57c00; margin: 0; font-weight: bold;">
              📋 Sample Activity Alerts Preview (below):
            </p>
          </div>
          ${activityAlertsHtml}
          <div style="text-align: center; margin-top: 30px;">
            <a href="https://sportsapp.replit.app" 
               style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); 
                      color: white; 
                      padding: 15px 30px; 
                      border-radius: 25px; 
                      text-decoration: none; 
                      font-weight: bold;
                      display: inline-block;">
              Come Back to SportsApp
            </a>
          </div>
          <p style="color: #999; font-size: 12px; margin-top: 30px; text-align: center;">
            Sent from SportsApp Admin Panel
          </p>
        </div>
      </div>
    `;

    const { data, error } = await resend!.emails.send({
      from: "SportsApp <onboarding@resend.dev>",
      to: [email],
      subject: "SportsApp - Test Email",
      html: htmlBody,
    });

    if (error) {
      console.error(`[Retention] Test email failed:`, error);
      return { success: false, message: error.message };
    }

    console.log(`[Retention] Test email sent to ${email} - ID: ${data?.id}`);
    return { success: true, message: `Test email sent successfully to ${email}` };
  } catch (error: any) {
    console.error(`[Retention] Error sending test email:`, error);
    return { success: false, message: error.message || "Unknown error" };
  }
}
