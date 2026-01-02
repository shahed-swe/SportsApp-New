import { 
  users, posts, comments, postPoints, mentions, tags, reportedPosts, voucherRedemptions, amazonVoucherRedemptions, jerseyRedemptions, notifications, drills, userDrills, conversations, messages, tryouts, tryoutApplications, rememberTokens, passwordResetTokens, referrals, emailVerificationOtps, contactSubmissions, shopProducts, retentionEmailSettings, retentionEmailLogs, homeSettings, carouselBanners, pointSettings,
  type User, type InsertUser, type Post, type InsertPost, 
  type Comment, type InsertComment, type PostPoint, type InsertPostPoint,
  type Mention, type InsertMention, type Tag, type InsertTag,
  type ReportedPost, type InsertReportedPost,
  type VoucherRedemption, type InsertVoucherRedemption,
  type AmazonVoucherRedemption, type InsertAmazonVoucherRedemption,
  type JerseyRedemption, type InsertJerseyRedemption,
  type Notification, type InsertNotification,
  type Drill, type InsertDrill, type UserDrill, type InsertUserDrill,
  type Conversation, type InsertConversation, type Message, type InsertMessage,
  type Tryout, type InsertTryout, type TryoutApplication, type InsertTryoutApplication,
  type RememberToken, type InsertRememberToken,
  type PasswordResetToken, type InsertPasswordResetToken,
  type Referral, type InsertReferral,
  type EmailVerificationOtp, type InsertEmailVerificationOtp,
  type ContactSubmission, type InsertContactSubmission,
  type ShopProduct, type InsertShopProduct,
  type RetentionEmailSettings, type InsertRetentionEmailSettings,
  type RetentionEmailLog, type InsertRetentionEmailLog,
  type HomeSettings, type InsertHomeSettings,
  type CarouselBanner, type InsertCarouselBanner,
  type PointSettings, type InsertPointSettings
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, sql, and, or, count, ilike, ne, inArray } from "drizzle-orm";
import session from "express-session";
import connectPg from "connect-pg-simple";
import { pool } from "./db";

const PostgresSessionStore = connectPg(session);

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByPhone(phone: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getAllUsers(): Promise<User[]>;
  deleteUser(id: number): Promise<void>;
  checkUsernameAvailability(username: string): Promise<{ available: boolean; suggestions?: string[] }>;
  updateUserProfile(userId: number, profileData: Partial<User>): Promise<User>;
  getUserProfile(userId: number): Promise<User | undefined>;
  checkUsernameAvailabilityForUpdate(username: string, currentUserId: number): Promise<{ available: boolean; suggestions?: string[] }>;
  updateUserPassword(userId: number, newPasswordHash: string): Promise<void>;
  getUserPosts(userId: number, currentUserId?: number): Promise<(Post & { user: User; comments: number; userHasPointed: boolean; mentions: User[]; tags: User[] })[]>;
  searchUsers(query: string, currentUserId: number): Promise<User[]>;
  
  // Verification methods
  requestVerification(userId: number): Promise<void>;
  getVerificationRequests(): Promise<User[]>;
  verifyUser(userId: number): Promise<void>;
  rejectVerification(userId: number): Promise<void>;
  
  // Voucher methods
  redeemMoney(userId: number, email: string, pointsRedeemed: number, moneyAmount: number): Promise<VoucherRedemption>;
  getUserRedemptions(userId: number): Promise<VoucherRedemption[]>;
  getAllRedemptions(): Promise<(VoucherRedemption & { user: User })[]>;
  updateRedemptionStatus(redemptionId: number, status: string): Promise<void>;
  
  // Amazon Voucher methods
  redeemAmazonVoucher(userId: number, email: string, pointsRedeemed: number, voucherAmount: number): Promise<AmazonVoucherRedemption>;
  getUserAmazonVoucherRedemptions(userId: number): Promise<AmazonVoucherRedemption[]>;
  getAllAmazonVoucherRedemptions(): Promise<(AmazonVoucherRedemption & { user: User })[]>;
  updateAmazonVoucherRedemptionStatus(redemptionId: number, status: string): Promise<void>;
  
  // Jersey/Product redemption methods
  redeemJersey(userId: number, pointsRedeemed: number, shippingAddress: string, phoneNumber: string): Promise<JerseyRedemption>;
  redeemProduct(userId: number, productId: string, productName: string, pointsRedeemed: number, shippingAddress: string, phoneNumber: string, email?: string, quantity?: number): Promise<JerseyRedemption>;
  getUserJerseyRedemptions(userId: number): Promise<JerseyRedemption[]>;
  getAllJerseyRedemptions(): Promise<(JerseyRedemption & { user: User })[]>;
  getJerseyRedemption(redemptionId: number): Promise<JerseyRedemption | undefined>;
  getRecentWinners(limit?: number): Promise<{ username: string; reward: string; profilePicture: string | null; id: number }[]>;
  updateJerseyRedemptionStatus(redemptionId: number, status: string): Promise<void>;
  refundUserPoints(userId: number, points: number): Promise<void>;
  markRedemptionRefunded(redemptionId: number): Promise<void>;
  
  // Post methods
  createPost(post: InsertPost): Promise<Post>;
  getAllPosts(filterType?: string): Promise<(Post & { user: User; comments: number; userHasPointed: boolean; mentions: User[]; tags: User[] })[]>;
  getAllPostsPaginated(options: { filterType?: string; limit: number; offset: number; requestingUserId: number }): Promise<{ posts: (Post & { user: User; comments: number; userHasPointed: boolean; mentions: User[]; tags: User[] })[]; hasMore: boolean }>;
  getPost(id: number): Promise<(Post & { user: User; mentions: User[]; tags: User[] }) | undefined>;
  deletePost(id: number): Promise<void>;
  reportPost(postId: number, reportedBy: number, reason?: string): Promise<void>;
  givePoint(postId: number, userId: number): Promise<void>;
  hasUserPointedPost(postId: number, userId: number): Promise<boolean>;
  
  // Comment methods
  createComment(comment: InsertComment): Promise<Comment>;
  getPostComments(postId: number): Promise<(Comment & { user: User; replies: (Comment & { user: User })[] })[]>;
  deleteComment(id: number): Promise<void>;
  
  // Mention and Tag methods
  addMentions(postId: number, userIds: number[]): Promise<void>;
  addTags(postId: number, userIds: number[]): Promise<void>;
  
  // Admin methods
  getTotalPosts(): Promise<number>;
  getNewPostsLast24Hours(): Promise<number>;
  getReportedPosts(): Promise<(ReportedPost & { post: Post & { user: User }; reportedByUser: User })[]>;
  ignoreReportedPost(reportId: number): Promise<void>;
  getAllPostsForAdmin(): Promise<(Post & { user: User; comments: number; mentions: User[]; tags: User[] })[]>;
  checkExistingReport(postId: number, userId: number): Promise<boolean>;
  
  // Notification methods
  createNotification(notification: InsertNotification): Promise<Notification>;
  getUserNotifications(userId: number): Promise<(Notification & { fromUser?: User; post?: Post & { user: User }; comment?: Comment })[]>;
  markNotificationAsRead(notificationId: number): Promise<void>;
  markAllNotificationsAsSeen(userId: number): Promise<void>;
  
  // Drill methods
  getDrillsBySport(sport: string): Promise<Drill[]>;
  getUserDrillsForSport(userId: number, sport: string): Promise<(UserDrill & { drill: Drill })[]>;
  uploadDrillVideo(userId: number, drillId: number, videoUrl: string): Promise<UserDrill>;
  submitDrill(userId: number, drillId: number): Promise<void>;
  getAllUserDrillsForAdmin(filters?: { sport?: string; status?: string; username?: string }): Promise<(UserDrill & { user: User; drill: Drill })[]>;
  approveDrill(userDrillId: number, reviewerId: number): Promise<void>;
  rejectDrill(userDrillId: number, reviewerId: number): Promise<void>;
  getUserDrillById(userDrillId: number): Promise<(UserDrill & { user: User; drill: Drill }) | undefined>;
  getUnreadNotificationCount(userId: number): Promise<number>;
  
  // Message methods
  getOrCreateConversation(user1Id: number, user2Id: number): Promise<Conversation>;
  getUserConversations(userId: number): Promise<(Conversation & { user1: User; user2: User; lastMessage?: Message & { sender: User } })[]>;
  getConversationMessages(conversationId: number): Promise<(Message & { sender: User })[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  deleteConversation(conversationId: number, userId: number): Promise<void>;
  markMessagesAsRead(conversationId: number, userId: number): Promise<void>;
  markConversationAsRead(conversationId: number, userId: number): Promise<void>;
  getUnreadConversationsCount(userId: number): Promise<number>;
  
  // Tryout methods
  getAllTryouts(): Promise<Tryout[]>;
  createTryout(tryout: InsertTryout): Promise<Tryout>;
  deleteTryout(tryoutId: number): Promise<void>;
  getTryoutById(tryoutId: number): Promise<Tryout | undefined>;
  createTryoutApplication(application: InsertTryoutApplication): Promise<TryoutApplication>;
  getUserTryoutApplications(userId: number): Promise<(TryoutApplication & { tryout: Tryout })[]>;
  getAllTryoutApplications(status?: string): Promise<(TryoutApplication & { user: User; tryout: Tryout })[]>;
  updateTryoutApplicationStatus(applicationId: number, status: string): Promise<void>;
  getTryoutApplicationById(applicationId: number): Promise<(TryoutApplication & { user: User; tryout: Tryout }) | undefined>;

  // Remember Token methods
  createRememberToken(userId: number, token: string, expiresAt: Date): Promise<RememberToken>;
  getRememberToken(token: string): Promise<RememberToken | undefined>;
  deleteRememberToken(token: string): Promise<void>;
  deleteUserRememberTokens(userId: number): Promise<void>;
  
  // Password Reset Token methods
  createPasswordResetToken(userId: number, tokenHash: string, expiresAt: Date): Promise<PasswordResetToken>;
  checkPasswordResetToken(tokenHash: string): Promise<{ userId: number; valid: boolean }>;
  consumePasswordResetToken(tokenHash: string): Promise<{ userId: number; success: boolean }>;
  deleteExpiredPasswordResetTokens(): Promise<void>;
  deleteUserPasswordResetTokens(userId: number): Promise<void>;
  
  // Referral methods
  createReferral(referrerId: number, referredUserId: number): Promise<Referral>;
  getReferralsByReferrerId(referrerId: number): Promise<(Referral & { referredUser: User })[]>;
  getReferralByReferredUserId(referredUserId: number): Promise<Referral | undefined>;
  awardReferralPoints(referralId: number, referredUserId: number, referrerId: number): Promise<void>;
  awardFirstPostPoints(userId: number): Promise<void>;
  updateUserFirstPostStatus(userId: number): Promise<void>;
  
  // Email Verification OTP methods
  createEmailVerificationOtp(email: string, otp: string, expiresAt: Date): Promise<EmailVerificationOtp>;
  verifyEmailOtp(email: string, otp: string): Promise<{ valid: boolean; message: string }>;
  deleteExpiredOtps(): Promise<void>;
  
  // Contact Submission methods
  createContactSubmission(submission: InsertContactSubmission): Promise<ContactSubmission>;
  getAllContactSubmissions(): Promise<ContactSubmission[]>;
  deleteContactSubmission(id: number): Promise<void>;
  
  // Shop Products methods
  getAllShopProducts(): Promise<ShopProduct[]>;
  getActiveShopProducts(): Promise<ShopProduct[]>;
  getShopProduct(id: number): Promise<ShopProduct | undefined>;
  createShopProduct(product: InsertShopProduct): Promise<ShopProduct>;
  updateShopProduct(id: number, product: Partial<InsertShopProduct>): Promise<ShopProduct>;
  deleteShopProduct(id: number): Promise<void>;
  
  // Retention Email methods
  getRetentionEmailSettings(): Promise<RetentionEmailSettings | undefined>;
  upsertRetentionEmailSettings(settings: Partial<InsertRetentionEmailSettings>): Promise<RetentionEmailSettings>;
  getInactiveUsersForTier(tier: "tier1" | "tier2" | "tier3", days: number): Promise<User[]>;
  createRetentionEmailLog(log: InsertRetentionEmailLog): Promise<RetentionEmailLog>;
  getRetentionEmailLogs(limit?: number): Promise<(RetentionEmailLog & { user: User })[]>;
  hasUserReceivedTierEmail(userId: number, tier: string): Promise<boolean>;
  updateUserLastActive(userId: number): Promise<void>;
  clearUserRetentionLogs(userId: number): Promise<void>;
  
  // Home Settings methods
  getHomeSettings(): Promise<HomeSettings | undefined>;
  upsertHomeSettings(settings: Partial<InsertHomeSettings>): Promise<HomeSettings>;
  
  // Carousel Banner methods
  getAllCarouselBanners(): Promise<CarouselBanner[]>;
  getActiveCarouselBanners(): Promise<CarouselBanner[]>;
  getCarouselBanner(id: number): Promise<CarouselBanner | undefined>;
  createCarouselBanner(banner: InsertCarouselBanner): Promise<CarouselBanner>;
  updateCarouselBanner(id: number, banner: Partial<InsertCarouselBanner>): Promise<CarouselBanner>;
  deleteCarouselBanner(id: number): Promise<void>;
  
  // Point Settings methods
  getPointSettings(): Promise<PointSettings>;
  updatePointSettings(settings: Partial<InsertPointSettings>): Promise<PointSettings>;
  
  sessionStore: any;
}

export class DatabaseStorage implements IStorage {
  sessionStore: any;

  constructor() {
    this.sessionStore = new PostgresSessionStore({ 
      pool, 
      createTableIfMissing: true 
    });
  }

  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByPhone(phone: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.phone, phone));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // Get dynamic signup points from settings
    const settings = await this.getPointSettings();
    const signupPoints = settings.signupPoints;
    
    const [user] = await db
      .insert(users)
      .values({ ...insertUser, points: signupPoints })
      .returning();
    return user;
  }

  async updateUserProfile(userId: number, profileData: Partial<User>): Promise<User> {
    const [user] = await db
      .update(users)
      .set(profileData)
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async getUserProfile(userId: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, userId));
    return user || undefined;
  }

  async updateUserPassword(userId: number, newPasswordHash: string): Promise<void> {
    await db
      .update(users)
      .set({ password: newPasswordHash })
      .where(eq(users.id, userId));
  }

  async checkUsernameAvailabilityForUpdate(username: string, currentUserId: number): Promise<{ available: boolean; suggestions?: string[] }> {
    const existingUser = await this.getUserByUsername(username);
    
    if (!existingUser || existingUser.id === currentUserId) {
      return { available: true };
    }

    // Generate suggestions by adding numbers or modifying the username
    const suggestions: string[] = [];
    for (let i = 1; i <= 3; i++) {
      const suggestion = `${username}${i.toString().padStart(2, '0')}`;
      const suggestionExists = await this.getUserByUsername(suggestion);
      if (!suggestionExists) {
        suggestions.push(suggestion);
      }
    }

    return { available: false, suggestions };
  }

  async getUserPosts(userId: number, currentUserId?: number): Promise<(Post & { user: User; comments: number; userHasPointed: boolean; mentions: User[]; tags: User[] })[]> {
    const postsData = await db
      .select({
        post: posts,
        user: users,
        commentsCount: count(comments.id).as("commentsCount"),
      })
      .from(posts)
      .leftJoin(users, eq(posts.userId, users.id))
      .leftJoin(comments, eq(posts.id, comments.postId))
      .where(eq(posts.userId, userId))
      .groupBy(posts.id, users.id)
      .orderBy(desc(posts.createdAt));

    const enrichedPosts = await Promise.all(
      postsData.map(async (row) => {
        // Check if the current user (not the profile owner) has pointed this post
        const userHasPointed = currentUserId ? await this.hasUserPointedPost(row.post.id, currentUserId) : false;
        
        const mentionData = await db
          .select({ user: users })
          .from(mentions)
          .innerJoin(users, eq(mentions.userId, users.id))
          .where(eq(mentions.postId, row.post.id));

        const tagData = await db
          .select({ user: users })
          .from(tags)
          .innerJoin(users, eq(tags.userId, users.id))
          .where(eq(tags.postId, row.post.id));

        return {
          ...row.post,
          user: row.user!,
          comments: row.commentsCount || 0,
          userHasPointed,
          mentions: mentionData.map(m => m.user),
          tags: tagData.map(t => t.user),
        };
      })
    );

    return enrichedPosts;
  }

  async requestVerification(userId: number): Promise<void> {
    await db
      .update(users)
      .set({
        verificationStatus: "pending",
        verificationRequestDate: new Date(),
      })
      .where(eq(users.id, userId));
  }

  async getVerificationRequests(): Promise<User[]> {
    const verificationRequests = await db
      .select()
      .from(users)
      .where(eq(users.verificationStatus, "pending"));
    return verificationRequests;
  }

  async verifyUser(userId: number): Promise<void> {
    await db
      .update(users)
      .set({
        isVerified: true,
        verificationStatus: "verified",
      })
      .where(eq(users.id, userId));
  }

  async rejectVerification(userId: number): Promise<void> {
    await db
      .update(users)
      .set({
        verificationStatus: "rejected",
      })
      .where(eq(users.id, userId));
  }

  async redeemMoney(userId: number, email: string, pointsRedeemed: number, moneyAmount: number): Promise<VoucherRedemption> {
    const [redemption] = await db
      .insert(voucherRedemptions)
      .values({
        userId,
        email,
        pointsRedeemed,
        voucherAmount: moneyAmount,
        status: "under review",
      })
      .returning();
    
    // Reset user points to 0 immediately after submission
    await db.update(users).set({ points: 0 }).where(eq(users.id, userId));
    
    return redemption;
  }

  async getUserRedemptions(userId: number): Promise<VoucherRedemption[]> {
    const redemptions = await db
      .select()
      .from(voucherRedemptions)
      .where(eq(voucherRedemptions.userId, userId))
      .orderBy(desc(voucherRedemptions.createdAt));
    return redemptions;
  }

  async getAllRedemptions(): Promise<(VoucherRedemption & { user: User })[]> {
    const redemptions = await db
      .select({
        // Select only necessary redemption fields
        id: voucherRedemptions.id,
        userId: voucherRedemptions.userId,
        email: voucherRedemptions.email,
        pointsRedeemed: voucherRedemptions.pointsRedeemed,
        voucherAmount: voucherRedemptions.voucherAmount,
        status: voucherRedemptions.status,
        createdAt: voucherRedemptions.createdAt,
        updatedAt: voucherRedemptions.updatedAt,
        // Select only necessary user fields
        user: {
          id: users.id,
          fullName: users.fullName,
          username: users.username,
          email: users.email,
          isVerified: users.isVerified,
        },
      })
      .from(voucherRedemptions)
      .leftJoin(users, eq(voucherRedemptions.userId, users.id))
      .orderBy(desc(voucherRedemptions.createdAt))
      .limit(500); // Limit to prevent performance issues with large datasets

    return redemptions.map((row) => ({
      id: row.id,
      userId: row.userId,
      email: row.email,
      pointsRedeemed: row.pointsRedeemed,
      voucherAmount: row.voucherAmount,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      user: row.user as User,
    }));
  }

  async updateRedemptionStatus(redemptionId: number, status: string): Promise<void> {
    // Get the redemption details first
    const redemption = await db
      .select()
      .from(voucherRedemptions)
      .where(eq(voucherRedemptions.id, redemptionId))
      .limit(1);
    
    if (redemption.length === 0) {
      throw new Error("Redemption not found");
    }
    
    // Update the redemption status
    await db
      .update(voucherRedemptions)
      .set({ status })
      .where(eq(voucherRedemptions.id, redemptionId));
    
    // Points are already reset when request is submitted
    // No need to reset again when approved
  }

  async redeemAmazonVoucher(userId: number, email: string, pointsRedeemed: number, voucherAmount: number): Promise<AmazonVoucherRedemption> {
    const [redemption] = await db
      .insert(amazonVoucherRedemptions)
      .values({
        userId,
        email,
        pointsRedeemed,
        voucherAmount,
        status: "pending",
      })
      .returning();
    
    // Reset user points to 0 immediately after submission
    await db.update(users).set({ points: 0 }).where(eq(users.id, userId));
    
    return redemption;
  }

  async getUserAmazonVoucherRedemptions(userId: number): Promise<AmazonVoucherRedemption[]> {
    const redemptions = await db
      .select()
      .from(amazonVoucherRedemptions)
      .where(eq(amazonVoucherRedemptions.userId, userId))
      .orderBy(desc(amazonVoucherRedemptions.createdAt));
    return redemptions;
  }

  async getAllAmazonVoucherRedemptions(): Promise<(AmazonVoucherRedemption & { user: User })[]> {
    const redemptions = await db
      .select({
        id: amazonVoucherRedemptions.id,
        userId: amazonVoucherRedemptions.userId,
        email: amazonVoucherRedemptions.email,
        pointsRedeemed: amazonVoucherRedemptions.pointsRedeemed,
        voucherAmount: amazonVoucherRedemptions.voucherAmount,
        status: amazonVoucherRedemptions.status,
        createdAt: amazonVoucherRedemptions.createdAt,
        updatedAt: amazonVoucherRedemptions.updatedAt,
        user: {
          id: users.id,
          fullName: users.fullName,
          username: users.username,
          email: users.email,
          isVerified: users.isVerified,
        },
      })
      .from(amazonVoucherRedemptions)
      .leftJoin(users, eq(amazonVoucherRedemptions.userId, users.id))
      .orderBy(desc(amazonVoucherRedemptions.createdAt))
      .limit(500);

    return redemptions.map((row) => ({
      id: row.id,
      userId: row.userId,
      email: row.email,
      pointsRedeemed: row.pointsRedeemed,
      voucherAmount: row.voucherAmount,
      status: row.status,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      user: row.user as User,
    }));
  }

  async updateAmazonVoucherRedemptionStatus(redemptionId: number, status: string): Promise<void> {
    const redemption = await db
      .select()
      .from(amazonVoucherRedemptions)
      .where(eq(amazonVoucherRedemptions.id, redemptionId))
      .limit(1);
    
    if (redemption.length === 0) {
      throw new Error("Amazon voucher redemption not found");
    }
    
    await db
      .update(amazonVoucherRedemptions)
      .set({ status, updatedAt: new Date() })
      .where(eq(amazonVoucherRedemptions.id, redemptionId));
  }

  async redeemJersey(userId: number, pointsRedeemed: number, shippingAddress: string, phoneNumber: string): Promise<JerseyRedemption> {
    const user = await this.getUser(userId);
    if (!user) {
      throw new Error("User not found");
    }
    if (user.points < pointsRedeemed) {
      throw new Error("Insufficient points");
    }

    const [redemption] = await db
      .insert(jerseyRedemptions)
      .values({
        userId,
        pointsRedeemed,
        shippingAddress,
        phoneNumber,
        status: "pending",
      })
      .returning();
    
    await db.update(users).set({ points: user.points - pointsRedeemed }).where(eq(users.id, userId));
    
    return redemption;
  }

  async redeemProduct(userId: number, productId: string, productName: string, pointsRedeemed: number, shippingAddress: string, phoneNumber: string, email?: string, quantity: number = 1): Promise<JerseyRedemption> {
    const user = await this.getUser(userId);
    if (!user) {
      throw new Error("User not found");
    }
    if (user.points < pointsRedeemed) {
      throw new Error("Insufficient points");
    }

    const productDisplayName = quantity > 1 ? `${productName} (x${quantity})` : productName;
    
    const [redemption] = await db
      .insert(jerseyRedemptions)
      .values({
        userId,
        pointsRedeemed,
        shippingAddress,
        phoneNumber,
        email,
        productId,
        productName: productDisplayName,
        status: "pending",
      })
      .returning();
    
    await db.update(users).set({ points: user.points - pointsRedeemed }).where(eq(users.id, userId));
    
    return redemption;
  }

  async getUserJerseyRedemptions(userId: number): Promise<JerseyRedemption[]> {
    const redemptions = await db
      .select()
      .from(jerseyRedemptions)
      .where(eq(jerseyRedemptions.userId, userId))
      .orderBy(desc(jerseyRedemptions.createdAt));
    return redemptions;
  }

  async getAllJerseyRedemptions(): Promise<(JerseyRedemption & { user: User })[]> {
    const redemptions = await db
      .select()
      .from(jerseyRedemptions)
      .innerJoin(users, eq(jerseyRedemptions.userId, users.id))
      .orderBy(desc(jerseyRedemptions.createdAt));
    
    return redemptions.map(r => ({
      ...r.jersey_redemptions,
      user: r.users,
    }));
  }

  async getJerseyRedemption(redemptionId: number): Promise<JerseyRedemption | undefined> {
    const [redemption] = await db
      .select()
      .from(jerseyRedemptions)
      .where(eq(jerseyRedemptions.id, redemptionId))
      .limit(1);
    return redemption;
  }

  async getRecentWinners(limit: number = 4): Promise<{ username: string; reward: string; profilePicture: string | null; id: number }[]> {
    // Get product redemptions from jerseyRedemptions (shop products)
    const productRedemptions = await db
      .select({
        username: users.username,
        reward: jerseyRedemptions.productName,
        profilePicture: users.profilePicture,
        id: users.id,
        createdAt: jerseyRedemptions.createdAt,
      })
      .from(jerseyRedemptions)
      .innerJoin(users, eq(jerseyRedemptions.userId, users.id))
      .where(eq(jerseyRedemptions.status, 'approved'))
      .orderBy(desc(jerseyRedemptions.createdAt))
      .limit(limit);
    
    // Get Amazon voucher redemptions
    const amazonRedemptions = await db
      .select({
        username: users.username,
        reward: sql<string>`'Amazon Voucher'`,
        profilePicture: users.profilePicture,
        id: users.id,
        createdAt: amazonVoucherRedemptions.createdAt,
      })
      .from(amazonVoucherRedemptions)
      .innerJoin(users, eq(amazonVoucherRedemptions.userId, users.id))
      .where(eq(amazonVoucherRedemptions.status, 'approved'))
      .orderBy(desc(amazonVoucherRedemptions.createdAt))
      .limit(limit);
    
    // Get cash voucher redemptions
    const cashRedemptions = await db
      .select({
        username: users.username,
        reward: sql<string>`'Cash Reward'`,
        profilePicture: users.profilePicture,
        id: users.id,
        createdAt: voucherRedemptions.createdAt,
      })
      .from(voucherRedemptions)
      .innerJoin(users, eq(voucherRedemptions.userId, users.id))
      .where(eq(voucherRedemptions.status, 'approved'))
      .orderBy(desc(voucherRedemptions.createdAt))
      .limit(limit);
    
    // Combine, sort by date, and take the latest ones
    const allRedemptions = [...productRedemptions, ...amazonRedemptions, ...cashRedemptions]
      .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
      .slice(0, limit)
      .map(({ createdAt, ...rest }) => rest);
    
    return allRedemptions;
  }

  async updateJerseyRedemptionStatus(redemptionId: number, status: string): Promise<void> {
    const redemption = await db
      .select()
      .from(jerseyRedemptions)
      .where(eq(jerseyRedemptions.id, redemptionId))
      .limit(1);
    
    if (redemption.length === 0) {
      throw new Error("Jersey redemption not found");
    }
    
    await db
      .update(jerseyRedemptions)
      .set({ status, updatedAt: new Date() })
      .where(eq(jerseyRedemptions.id, redemptionId));
  }

  async refundUserPoints(userId: number, points: number): Promise<void> {
    const user = await this.getUser(userId);
    if (!user) {
      throw new Error("User not found");
    }
    await db
      .update(users)
      .set({ points: user.points + points })
      .where(eq(users.id, userId));
  }

  async markRedemptionRefunded(redemptionId: number): Promise<void> {
    await db
      .update(jerseyRedemptions)
      .set({ refunded: true, updatedAt: new Date() })
      .where(eq(jerseyRedemptions.id, redemptionId));
  }

  async getAllUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  async deleteUser(id: number): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  async checkUsernameAvailability(username: string): Promise<{ available: boolean; suggestions?: string[] }> {
    const existingUser = await this.getUserByUsername(username);
    
    if (!existingUser) {
      return { available: true };
    }

    // Generate suggestions by adding numbers or modifying the username
    const suggestions: string[] = [];
    for (let i = 1; i <= 2; i++) {
      const suggestion = `${username}${i.toString().padStart(2, '0')}`;
      const suggestionExists = await this.getUserByUsername(suggestion);
      if (!suggestionExists) {
        suggestions.push(suggestion);
      }
    }

    // Try with 'i' suffix
    const iSuggestion = `${username}i`;
    const iExists = await this.getUserByUsername(iSuggestion);
    if (!iExists && suggestions.length < 2) {
      suggestions.push(iSuggestion);
    }

    return { available: false, suggestions: suggestions.slice(0, 2) };
  }



  // Post methods
  async createPost(insertPost: InsertPost): Promise<Post> {
    const [post] = await db
      .insert(posts)
      .values(insertPost)
      .returning();
    return post;
  }

  async getAllPosts(filterType?: string): Promise<(Post & { user: User; comments: number; userHasPointed: boolean; mentions: User[]; tags: User[] })[]> {
    const query = db
      .select({
        post: posts,
        user: users,
      })
      .from(posts)
      .leftJoin(users, eq(posts.userId, users.id))
      .where(filterType ? eq(posts.type, filterType) : undefined)
      .orderBy(desc(posts.createdAt));

    const result = await query;
    
    // Get additional data for each post
    const postsWithExtras = await Promise.all(
      result.map(async (item) => {
        const postId = item.post.id;
        
        // Get comment count
        const [commentCount] = await db
          .select({ count: count(comments.id) })
          .from(comments)
          .where(eq(comments.postId, postId));

        // Get mentions
        const postMentions = await db
          .select({ user: users })
          .from(mentions)
          .leftJoin(users, eq(mentions.userId, users.id))
          .where(eq(mentions.postId, postId));

        // Get tags
        const postTags = await db
          .select({ user: users })
          .from(tags)
          .leftJoin(users, eq(tags.userId, users.id))
          .where(eq(tags.postId, postId));

        return {
          ...item.post,
          user: item.user!,
          comments: commentCount.count || 0,
          userHasPointed: false, // Will be set by the route handler based on current user
          mentions: postMentions.map(m => m.user!),
          tags: postTags.map(t => t.user!),
        };
      })
    );

    return postsWithExtras;
  }

  async getAllPostsPaginated(options: { filterType?: string; limit: number; offset: number; requestingUserId: number }): Promise<{ posts: (Post & { user: User; comments: number; userHasPointed: boolean; mentions: User[]; tags: User[] })[]; hasMore: boolean }> {
    const { filterType, limit, offset, requestingUserId } = options;
    
    // Fetch limit + 1 to check if there are more posts
    const query = db
      .select({
        post: posts,
        user: users,
      })
      .from(posts)
      .leftJoin(users, eq(posts.userId, users.id))
      .where(filterType ? eq(posts.type, filterType) : undefined)
      .orderBy(desc(posts.createdAt))
      .limit(limit + 1)
      .offset(offset);

    const result = await query;
    
    // Check if there are more posts
    const hasMore = result.length > limit;
    const postsToReturn = hasMore ? result.slice(0, limit) : result;
    
    // Early return if no posts
    if (postsToReturn.length === 0) {
      return { posts: [], hasMore: false };
    }
    
    // Gather all post IDs for batched queries
    const postIds = postsToReturn.map(item => item.post.id);
    
    // Batch fetch comment counts
    const commentCounts = await db
      .select({ 
        postId: comments.postId, 
        count: count(comments.id) 
      })
      .from(comments)
      .where(inArray(comments.postId, postIds))
      .groupBy(comments.postId);
    
    const commentCountMap = new Map(commentCounts.map(c => [c.postId, c.count]));
    
    // Batch fetch mentions
    const postMentionsData = await db
      .select({ 
        postId: mentions.postId,
        user: users 
      })
      .from(mentions)
      .leftJoin(users, eq(mentions.userId, users.id))
      .where(inArray(mentions.postId, postIds));
    
    const mentionsMap = new Map<number, User[]>();
    postMentionsData.forEach(m => {
      if (!mentionsMap.has(m.postId)) {
        mentionsMap.set(m.postId, []);
      }
      if (m.user) {
        mentionsMap.get(m.postId)!.push(m.user);
      }
    });
    
    // Batch fetch tags
    const postTagsData = await db
      .select({ 
        postId: tags.postId,
        user: users 
      })
      .from(tags)
      .leftJoin(users, eq(tags.userId, users.id))
      .where(inArray(tags.postId, postIds));
    
    const tagsMap = new Map<number, User[]>();
    postTagsData.forEach(t => {
      if (!tagsMap.has(t.postId)) {
        tagsMap.set(t.postId, []);
      }
      if (t.user) {
        tagsMap.get(t.postId)!.push(t.user);
      }
    });
    
    // Batch fetch user points for all posts
    const userPointsData = await db
      .select({ postId: postPoints.postId })
      .from(postPoints)
      .where(
        and(
          inArray(postPoints.postId, postIds),
          eq(postPoints.userId, requestingUserId)
        )
      );
    
    const userPointedSet = new Set(userPointsData.map(p => p.postId));
    
    // Assemble the posts with all batched data
    const postsWithExtras = postsToReturn.map(item => {
      const postId = item.post.id;
      return {
        ...item.post,
        user: item.user!,
        comments: commentCountMap.get(postId) || 0,
        userHasPointed: userPointedSet.has(postId),
        mentions: mentionsMap.get(postId) || [],
        tags: tagsMap.get(postId) || [],
      };
    });

    return { posts: postsWithExtras, hasMore };
  }

  async getPost(id: number): Promise<(Post & { user: User; mentions: User[]; tags: User[] }) | undefined> {
    const [result] = await db
      .select({
        post: posts,
        user: users,
      })
      .from(posts)
      .leftJoin(users, eq(posts.userId, users.id))
      .where(eq(posts.id, id));

    if (!result) return undefined;

    // Get mentions
    const postMentions = await db
      .select({ user: users })
      .from(mentions)
      .leftJoin(users, eq(mentions.userId, users.id))
      .where(eq(mentions.postId, id));

    // Get tags
    const postTags = await db
      .select({ user: users })
      .from(tags)
      .leftJoin(users, eq(tags.userId, users.id))
      .where(eq(tags.postId, id));

    return {
      ...result.post,
      user: result.user!,
      mentions: postMentions.map(m => m.user!),
      tags: postTags.map(t => t.user!),
    };
  }

  async deletePost(id: number): Promise<void> {
    // Delete all related data first (including reported posts)
    await db.delete(comments).where(eq(comments.postId, id));
    await db.delete(postPoints).where(eq(postPoints.postId, id));
    await db.delete(mentions).where(eq(mentions.postId, id));
    await db.delete(tags).where(eq(tags.postId, id));
    await db.delete(reportedPosts).where(eq(reportedPosts.postId, id));
    
    // Then delete the post
    await db.delete(posts).where(eq(posts.id, id));
  }

  async reportPost(postId: number, reportedBy: number, reason?: string): Promise<void> {
    await db.insert(reportedPosts).values({
      postId,
      reportedBy,
      reason,
    });
    
    // Mark post as reported for quick filtering
    await db.update(posts).set({ isReported: true }).where(eq(posts.id, postId));
  }

  async givePoint(postId: number, userId: number): Promise<void> {
    // Check if user already pointed this post
    const existing = await this.hasUserPointedPost(postId, userId);
    if (existing) return;

    const settings = await this.getPointSettings();
    const reactionPoints = settings.reactionPoints;

    // Add point record
    await db.insert(postPoints).values({ postId, userId });
    
    // Increment post points
    await db.update(posts).set({ 
      points: sql`${posts.points} + ${reactionPoints}` 
    }).where(eq(posts.id, postId));

    // Get post owner and increment their total points
    const [post] = await db.select().from(posts).where(eq(posts.id, postId));
    if (post) {
      await db.update(users).set({ 
        points: sql`${users.points} + ${reactionPoints}` 
      }).where(eq(users.id, post.userId));
    }
  }

  async hasUserPointedPost(postId: number, userId: number): Promise<boolean> {
    const [result] = await db
      .select({ id: postPoints.id })
      .from(postPoints)
      .where(and(eq(postPoints.postId, postId), eq(postPoints.userId, userId)));
    
    return !!result;
  }

  // Comment methods
  async createComment(comment: InsertComment): Promise<Comment> {
    const [newComment] = await db
      .insert(comments)
      .values(comment)
      .returning() as Comment[];
    return newComment;
  }

  async getPostComments(postId: number): Promise<(Comment & { user: User; replies: (Comment & { user: User })[] })[]> {
    // Get top-level comments (no parent)
    const topLevelComments = await db
      .select({
        comment: comments,
        user: users,
      })
      .from(comments)
      .leftJoin(users, eq(comments.userId, users.id))
      .where(and(eq(comments.postId, postId), sql`${comments.parentId} IS NULL`))
      .orderBy(desc(comments.createdAt));

    // Get replies for each comment
    const commentsWithReplies = await Promise.all(
      topLevelComments.map(async (item) => {
        const replies = await db
          .select({
            comment: comments,
            user: users,
          })
          .from(comments)
          .leftJoin(users, eq(comments.userId, users.id))
          .where(eq(comments.parentId, item.comment.id))
          .orderBy(desc(comments.createdAt));

        return {
          ...item.comment,
          user: item.user!,
          replies: replies.map(reply => ({
            ...reply.comment,
            user: reply.user!,
          })),
        };
      })
    );

    return commentsWithReplies;
  }

  async deleteComment(id: number): Promise<void> {
    await db.delete(comments).where(eq(comments.id, id));
  }

  // Mention and Tag methods
  async addMentions(postId: number, userIds: number[]): Promise<void> {
    if (userIds.length === 0) return;
    
    const mentionData = userIds.map(userId => ({ postId, userId }));
    await db.insert(mentions).values(mentionData);
  }

  async addTags(postId: number, userIds: number[]): Promise<void> {
    if (userIds.length === 0) return;
    
    const tagData = userIds.map(userId => ({ postId, userId }));
    await db.insert(tags).values(tagData);
  }

  // Admin methods
  async getTotalPosts(): Promise<number> {
    const [result] = await db
      .select({ count: count(posts.id) })
      .from(posts);
    return result.count || 0;
  }

  async getNewPostsLast24Hours(): Promise<number> {
    const yesterday = new Date();
    yesterday.setHours(yesterday.getHours() - 24);
    
    const [result] = await db
      .select({ count: count(posts.id) })
      .from(posts)
      .where(sql`${posts.createdAt} >= ${yesterday}`);
    
    return result.count || 0;
  }

  async getReportedPosts(): Promise<(ReportedPost & { post: Post & { user: User }; reportedByUser: User })[]> {
    // Get reported posts with related data using separate queries to avoid join conflicts
    const reportedPostsData = await db
      .select()
      .from(reportedPosts)
      .orderBy(desc(reportedPosts.createdAt));

    const result = await Promise.all(
      reportedPostsData.map(async (reportedPost) => {
        // Get the post
        const [post] = await db
          .select()
          .from(posts)
          .where(eq(posts.id, reportedPost.postId));

        // Get post author
        const [postUser] = await db
          .select()
          .from(users)
          .where(eq(users.id, post.userId));

        // Get reporter
        const [reportedByUser] = await db
          .select()
          .from(users)
          .where(eq(users.id, reportedPost.reportedBy));

        return {
          ...reportedPost,
          post: {
            ...post,
            user: postUser,
          },
          reportedByUser,
        };
      })
    );

    return result;
  }

  async ignoreReportedPost(reportId: number): Promise<void> {
    await db.delete(reportedPosts).where(eq(reportedPosts.id, reportId));
  }

  async getAllPostsForAdmin(): Promise<(Post & { user: User; comments: number; mentions: User[]; tags: User[] })[]> {
    // Same as getAllPosts but specifically for admin with all details
    const allPosts = await db
      .select({
        post: posts,
        user: users,
      })
      .from(posts)
      .leftJoin(users, eq(posts.userId, users.id))
      .orderBy(desc(posts.createdAt));

    const postsWithDetails = await Promise.all(
      allPosts.map(async ({ post, user }) => {
        const [commentsResult, mentionsResult, tagsResult] = await Promise.all([
          db.select({ count: sql<number>`count(*)` }).from(comments).where(eq(comments.postId, post.id)),
          db.select({ user: users }).from(mentions).leftJoin(users, eq(mentions.userId, users.id)).where(eq(mentions.postId, post.id)),
          db.select({ user: users }).from(tags).leftJoin(users, eq(tags.userId, users.id)).where(eq(tags.postId, post.id))
        ]);

        const commentCount = commentsResult[0]?.count || 0;
        const mentionedUsers = mentionsResult.map(m => m.user).filter(Boolean) as User[];
        const taggedUsers = tagsResult.map(t => t.user).filter(Boolean) as User[];

        return {
          ...post,
          user: user!,
          comments: Number(commentCount),
          mentions: mentionedUsers,
          tags: taggedUsers,
        };
      })
    );

    return postsWithDetails;
  }

  async checkExistingReport(postId: number, userId: number): Promise<boolean> {
    const existingReport = await db
      .select()
      .from(reportedPosts)
      .where(and(eq(reportedPosts.postId, postId), eq(reportedPosts.reportedBy, userId)))
      .limit(1);
    
    return existingReport.length > 0;
  }



  // Notification methods
  async createNotification(notification: InsertNotification): Promise<Notification> {
    const [newNotification] = await db
      .insert(notifications)
      .values(notification)
      .returning();
    return newNotification;
  }

  async getUserNotifications(userId: number): Promise<(Notification & { fromUser?: User; post?: Post & { user: User }; comment?: Comment })[]> {
    const userNotifications = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));

    const notificationsWithDetails = await Promise.all(
      userNotifications.map(async (notification) => {
        let fromUser: User | undefined;
        let post: (Post & { user: User }) | undefined;
        let comment: Comment | undefined;

        // Get fromUser if exists
        if (notification.fromUserId) {
          const [user] = await db
            .select()
            .from(users)
            .where(eq(users.id, notification.fromUserId));
          fromUser = user;
        }

        // Get post if exists
        if (notification.postId) {
          const [postData] = await db
            .select({
              post: posts,
              user: users,
            })
            .from(posts)
            .leftJoin(users, eq(posts.userId, users.id))
            .where(eq(posts.id, notification.postId));
          
          if (postData) {
            post = {
              ...postData.post,
              user: postData.user!,
            };
          }
        }

        // Get comment if exists
        if (notification.commentId) {
          const [commentData] = await db
            .select()
            .from(comments)
            .where(eq(comments.id, notification.commentId));
          comment = commentData;
        }

        return {
          ...notification,
          fromUser,
          post,
          comment,
        };
      })
    );

    return notificationsWithDetails;
  }

  async markNotificationAsRead(notificationId: number): Promise<void> {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, notificationId));
  }

  async markAllNotificationsAsSeen(userId: number): Promise<void> {
    // This method marks all notifications as "seen" which removes them from the unread count
    // but doesn't mark them as "read" (clicked). This is the typical behavior when opening a notification drawer.
    // For this implementation, we'll just mark all unread notifications as read since our schema only has isRead.
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  }

  async getUnreadNotificationCount(userId: number): Promise<number> {
    const [result] = await db
      .select({ count: count(notifications.id) })
      .from(notifications)
      .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
    
    return result.count || 0;
  }

  // Drill methods
  async getDrillsBySport(sport: string): Promise<Drill[]> {
    return await db.select().from(drills).where(eq(drills.sport, sport)).orderBy(drills.drillNumber);
  }

  async getUserDrillsForSport(userId: number, sport: string): Promise<(UserDrill & { drill: Drill })[]> {
    const sportDrills = await db.select().from(drills).where(eq(drills.sport, sport)).orderBy(drills.drillNumber);
    const userDrillsData = await db.select().from(userDrills)
      .innerJoin(drills, eq(userDrills.drillId, drills.id))
      .where(and(eq(userDrills.userId, userId), eq(drills.sport, sport)));

    // Create a map of existing user drills
    const userDrillMap = new Map();
    userDrillsData.forEach(row => {
      userDrillMap.set(row.drills.id, { ...row.user_drills, drill: row.drills });
    });

    // Create complete list with default status for missing drills
    const result = [];
    for (const drill of sportDrills) {
      if (userDrillMap.has(drill.id)) {
        result.push(userDrillMap.get(drill.id));
      } else {
        // Create default entry for drills not yet started
        result.push({
          id: 0,
          userId,
          drillId: drill.id,
          videoUrl: null,
          status: "not_submitted",
          submittedAt: null,
          reviewedAt: null,
          reviewedBy: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          drill
        });
      }
    }
    return result;
  }

  async uploadDrillVideo(userId: number, drillId: number, videoUrl: string): Promise<UserDrill> {
    const existing = await db.select().from(userDrills)
      .where(and(eq(userDrills.userId, userId), eq(userDrills.drillId, drillId)))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db.update(userDrills)
        .set({ videoUrl, updatedAt: new Date() })
        .where(eq(userDrills.id, existing[0].id))
        .returning();
      return updated[0];
    } else {
      const created = await db.insert(userDrills).values({
        userId,
        drillId,
        videoUrl,
        status: "not_submitted"
      }).returning();
      return created[0];
    }
  }

  async submitDrill(userId: number, drillId: number): Promise<void> {
    const existing = await db.select().from(userDrills)
      .where(and(eq(userDrills.userId, userId), eq(userDrills.drillId, drillId)))
      .limit(1);

    if (existing.length > 0) {
      await db.update(userDrills)
        .set({ 
          status: "under_review", 
          submittedAt: new Date(),
          updatedAt: new Date()
        })
        .where(eq(userDrills.id, existing[0].id));
    }
  }

  async getAllUserDrillsForAdmin(filters?: { sport?: string; status?: string; username?: string }): Promise<(UserDrill & { user: User; drill: Drill })[]> {
    let whereConditions = [];

    // Always exclude not_submitted drills - only show submitted drills
    whereConditions.push(ne(userDrills.status, "not_submitted"));

    if (filters?.sport) {
      whereConditions.push(eq(drills.sport, filters.sport));
    }
    if (filters?.status) {
      whereConditions.push(eq(userDrills.status, filters.status));
    }
    if (filters?.username) {
      whereConditions.push(sql`${users.username} ILIKE ${'%' + filters.username + '%'}`);
    }

    const results = await db.select().from(userDrills)
      .innerJoin(users, eq(userDrills.userId, users.id))
      .innerJoin(drills, eq(userDrills.drillId, drills.id))
      .where(and(...whereConditions))
      .orderBy(desc(userDrills.submittedAt));
    
    return results.map(row => ({
      ...row.user_drills,
      user: row.users,
      drill: row.drills
    }));
  }

  async approveDrill(userDrillId: number, reviewerId: number): Promise<void> {
    await db.update(userDrills)
      .set({ 
        status: "accepted", 
        reviewedAt: new Date(),
        reviewedBy: reviewerId,
        updatedAt: new Date()
      })
      .where(eq(userDrills.id, userDrillId));

    const userDrillInfo = await db.select().from(userDrills)
      .innerJoin(users, eq(userDrills.userId, users.id))
      .innerJoin(drills, eq(userDrills.drillId, drills.id))
      .where(eq(userDrills.id, userDrillId))
      .limit(1);

    if (userDrillInfo.length > 0) {
      const { users: user, drills: drill } = userDrillInfo[0];
      
      const settings = await this.getPointSettings();
      const drillPoints = settings.drillApprovalPoints;
      
      await db.update(users)
        .set({ points: sql`${users.points} + ${drillPoints}` })
        .where(eq(users.id, user.id));

      await this.createNotification({
        userId: user.id,
        type: "drill_approved",
        message: `Your drill for ${drill.sport} - ${drill.title} has been approved! You earned ${drillPoints} points.`,
        fromUserId: reviewerId
      });
    }
  }

  async rejectDrill(userDrillId: number, reviewerId: number): Promise<void> {
    await db.update(userDrills)
      .set({ 
        status: "rejected", 
        reviewedAt: new Date(),
        reviewedBy: reviewerId,
        updatedAt: new Date()
      })
      .where(eq(userDrills.id, userDrillId));

    const userDrillInfo = await db.select().from(userDrills)
      .innerJoin(users, eq(userDrills.userId, users.id))
      .innerJoin(drills, eq(userDrills.drillId, drills.id))
      .where(eq(userDrills.id, userDrillId))
      .limit(1);

    if (userDrillInfo.length > 0) {
      const { users: user, drills: drill } = userDrillInfo[0];
      
      await this.createNotification({
        userId: user.id,
        type: "drill_rejected",
        message: `Your drill for ${drill.sport} - ${drill.title} was rejected. Please try again with a better drill.`,
        fromUserId: reviewerId
      });
    }
  }

  async getUserDrillById(userDrillId: number): Promise<(UserDrill & { user: User; drill: Drill }) | undefined> {
    const result = await db.select().from(userDrills)
      .innerJoin(users, eq(userDrills.userId, users.id))
      .innerJoin(drills, eq(userDrills.drillId, drills.id))
      .where(eq(userDrills.id, userDrillId))
      .limit(1);

    if (result.length === 0) return undefined;

    const row = result[0];
    return {
      ...row.user_drills,
      user: row.users,
      drill: row.drills
    };
  }

  // Message methods implementation
  async getOrCreateConversation(user1Id: number, user2Id: number): Promise<Conversation> {
    // Ensure consistent ordering (smaller ID first)
    const [smallerId, largerId] = user1Id < user2Id ? [user1Id, user2Id] : [user2Id, user1Id];
    
    // Try to find existing conversation
    const existing = await db.select().from(conversations)
      .where(and(
        eq(conversations.user1Id, smallerId),
        eq(conversations.user2Id, largerId)
      ))
      .limit(1);

    if (existing.length > 0) {
      return existing[0];
    }

    // Create new conversation
    const [conversation] = await db.insert(conversations)
      .values({
        user1Id: smallerId,
        user2Id: largerId,
        updatedAt: new Date()
      })
      .returning();

    return conversation;
  }

  async getUserConversations(userId: number): Promise<(Conversation & { user1: User; user2: User; lastMessage?: Message & { sender: User } })[]> {
    const conversationResults = await db.select().from(conversations)
      .innerJoin(users, or(
        eq(conversations.user1Id, users.id),
        eq(conversations.user2Id, users.id)
      ))
      .where(or(
        eq(conversations.user1Id, userId),
        eq(conversations.user2Id, userId)
      ))
      .orderBy(desc(conversations.updatedAt));

    // Group conversations and get both users for each
    const conversationsMap = new Map();
    
    for (const row of conversationResults) {
      const conv = row.conversations;
      if (!conversationsMap.has(conv.id)) {
        conversationsMap.set(conv.id, {
          ...conv,
          users: []
        });
      }
      conversationsMap.get(conv.id).users.push(row.users);
    }

    // Get last messages for each conversation
    const results = [];
    for (const conv of Array.from(conversationsMap.values())) {
      const user1 = conv.users.find((u: User) => u.id === conv.user1Id);
      const user2 = conv.users.find((u: User) => u.id === conv.user2Id);
      
      let lastMessage;
      if (conv.lastMessageId) {
        const messageResult = await db.select().from(messages)
          .innerJoin(users, eq(messages.senderId, users.id))
          .where(eq(messages.id, conv.lastMessageId))
          .limit(1);
        
        if (messageResult.length > 0) {
          lastMessage = {
            ...messageResult[0].messages,
            sender: messageResult[0].users
          };
        }
      }

      results.push({
        ...conv,
        user1,
        user2,
        lastMessage
      });
    }

    return results;
  }

  async getConversationMessages(conversationId: number): Promise<(Message & { sender: User })[]> {
    const messageResults = await db.select().from(messages)
      .innerJoin(users, eq(messages.senderId, users.id))
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);

    return messageResults.map(row => ({
      ...row.messages,
      sender: row.users
    }));
  }

  async createMessage(message: InsertMessage): Promise<Message> {
    const [newMessage] = await db.insert(messages)
      .values(message)
      .returning();

    // Update conversation's last message and updated time
    await db.update(conversations)
      .set({
        lastMessageId: newMessage.id,
        updatedAt: new Date()
      })
      .where(eq(conversations.id, message.conversationId));

    return newMessage;
  }

  async deleteConversation(conversationId: number, userId: number): Promise<void> {
    // Only allow deletion if user is part of the conversation
    const conversation = await db.select().from(conversations)
      .where(and(
        eq(conversations.id, conversationId),
        or(
          eq(conversations.user1Id, userId),
          eq(conversations.user2Id, userId)
        )
      ))
      .limit(1);

    if (conversation.length > 0) {
      // First set lastMessageId to null to avoid foreign key constraint
      await db
        .update(conversations)
        .set({ lastMessageId: null })
        .where(eq(conversations.id, conversationId));
      
      // Then delete all messages in the conversation
      await db.delete(messages).where(eq(messages.conversationId, conversationId));
      
      // Finally delete the conversation
      await db.delete(conversations).where(eq(conversations.id, conversationId));
    }
  }

  async markMessagesAsRead(conversationId: number, userId: number): Promise<void> {
    await db.update(messages)
      .set({ isRead: true })
      .where(and(
        eq(messages.conversationId, conversationId),
        eq(messages.isRead, false)
      ));
  }

  async searchUsers(query: string, currentUserId: number): Promise<User[]> {
    const searchTerm = query.toLowerCase().trim();
    
    // First, get exact matches for username
    const exactUsernameMatches = await db.select().from(users)
      .where(and(
        ne(users.id, currentUserId),
        sql`LOWER(${users.username}) = ${searchTerm}`
      ))
      .limit(5);

    // Then get exact matches for full name
    const exactNameMatches = await db.select().from(users)
      .where(and(
        ne(users.id, currentUserId),
        sql`LOWER(${users.fullName}) = ${searchTerm}`
      ))
      .limit(5);

    // Then get partial matches (starts with)
    const startsWithMatches = await db.select().from(users)
      .where(and(
        ne(users.id, currentUserId),
        or(
          sql`LOWER(${users.username}) LIKE ${searchTerm + '%'}`,
          sql`LOWER(${users.fullName}) LIKE ${searchTerm + '%'}`
        )
      ))
      .limit(5);

    // Finally get contains matches
    const containsMatches = await db.select().from(users)
      .where(and(
        ne(users.id, currentUserId),
        or(
          sql`LOWER(${users.username}) LIKE ${'%' + searchTerm + '%'}`,
          sql`LOWER(${users.fullName}) LIKE ${'%' + searchTerm + '%'}`
        )
      ))
      .limit(5);

    // Combine results with priority order and remove duplicates
    const allResults = [
      ...exactUsernameMatches,
      ...exactNameMatches,
      ...startsWithMatches,
      ...containsMatches
    ];

    // Remove duplicates by id
    const uniqueResults = allResults.filter((user, index, self) => 
      index === self.findIndex(u => u.id === user.id)
    );

    return uniqueResults.slice(0, 8); // Return top 8 results
  }

  async markConversationAsRead(conversationId: number, userId: number): Promise<void> {
    const now = new Date();
    
    // Update the appropriate lastSeen field based on user ID
    const conversation = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, conversationId))
      .limit(1);
    
    if (conversation.length > 0) {
      const conv = conversation[0];
      
      if (conv.user1Id === userId) {
        await db
          .update(conversations)
          .set({ lastSeenByUser1: now })
          .where(eq(conversations.id, conversationId));
      } else if (conv.user2Id === userId) {
        await db
          .update(conversations)
          .set({ lastSeenByUser2: now })
          .where(eq(conversations.id, conversationId));
      }
    }
  }

  async getUnreadConversationsCount(userId: number): Promise<number> {
    // Get conversations where user is participant
    const userConversations = await db
      .select({
        id: conversations.id,
        user1Id: conversations.user1Id,
        user2Id: conversations.user2Id,
        lastSeenByUser1: conversations.lastSeenByUser1,
        lastSeenByUser2: conversations.lastSeenByUser2,
        lastMessage: {
          id: messages.id,
          createdAt: messages.createdAt,
          senderId: messages.senderId
        }
      })
      .from(conversations)
      .leftJoin(messages, eq(conversations.lastMessageId, messages.id))
      .where(
        or(
          eq(conversations.user1Id, userId),
          eq(conversations.user2Id, userId)
        )
      );

    let unreadCount = 0;

    for (const conv of userConversations) {
      // Skip if no last message
      if (!conv.lastMessage) continue;
      
      // Skip if the user sent the last message
      if (conv.lastMessage.senderId === userId) continue;

      const isUser1 = conv.user1Id === userId;
      const lastSeen = isUser1 ? conv.lastSeenByUser1 : conv.lastSeenByUser2;
      
      // If never seen or last seen is before the last message, count as unread
      if (!lastSeen || new Date(lastSeen) < new Date(conv.lastMessage.createdAt)) {
        unreadCount++;
      }
    }

    return unreadCount;
  }

  // Tryout methods
  async getAllTryouts(): Promise<Tryout[]> {
    return await db.select().from(tryouts).where(eq(tryouts.deleted, false)).orderBy(desc(tryouts.createdAt));
  }

  async createTryout(insertTryout: InsertTryout): Promise<Tryout> {
    const [tryout] = await db.insert(tryouts).values(insertTryout).returning();
    return tryout;
  }

  async deleteTryout(tryoutId: number): Promise<void> {
    // Soft delete - mark as deleted instead of removing from database
    await db.update(tryouts).set({ deleted: true }).where(eq(tryouts.id, tryoutId));
  }

  async getTryoutById(tryoutId: number): Promise<Tryout | undefined> {
    const [tryout] = await db.select().from(tryouts).where(eq(tryouts.id, tryoutId));
    return tryout || undefined;
  }

  async createTryoutApplication(insertApplication: InsertTryoutApplication): Promise<TryoutApplication> {
    const [application] = await db.insert(tryoutApplications).values(insertApplication).returning();
    return application;
  }

  async getUserTryoutApplications(userId: number): Promise<(TryoutApplication & { tryout: Tryout })[]> {
    // Include all applications, even for deleted tryouts - don't filter by tryout.deleted
    const result = await db.select({
      application: tryoutApplications,
      tryout: tryouts,
    })
    .from(tryoutApplications)
    .innerJoin(tryouts, eq(tryoutApplications.tryoutId, tryouts.id))
    .where(eq(tryoutApplications.userId, userId))
    .orderBy(desc(tryoutApplications.appliedAt));

    return result.map(row => ({ ...row.application, tryout: row.tryout }));
  }

  async getAllTryoutApplications(status?: string): Promise<(TryoutApplication & { user: User; tryout: Tryout })[]> {
    const baseQuery = db.select({
      application: tryoutApplications,
      user: users,
      tryout: tryouts,
    })
    .from(tryoutApplications)
    .innerJoin(users, eq(tryoutApplications.userId, users.id))
    .innerJoin(tryouts, eq(tryoutApplications.tryoutId, tryouts.id));

    const result = status
      ? await baseQuery.where(eq(tryoutApplications.status, status)).orderBy(desc(tryoutApplications.appliedAt))
      : await baseQuery.orderBy(desc(tryoutApplications.appliedAt));

    return result.map(row => ({ 
      ...row.application, 
      user: row.user, 
      tryout: row.tryout 
    }));
  }

  async updateTryoutApplicationStatus(applicationId: number, status: string): Promise<void> {
    await db.update(tryoutApplications)
      .set({ status })
      .where(eq(tryoutApplications.id, applicationId));
  }

  async getTryoutApplicationById(applicationId: number): Promise<(TryoutApplication & { user: User; tryout: Tryout }) | undefined> {
    const [result] = await db.select({
      application: tryoutApplications,
      user: users,
      tryout: tryouts,
    })
    .from(tryoutApplications)
    .innerJoin(users, eq(tryoutApplications.userId, users.id))
    .innerJoin(tryouts, eq(tryoutApplications.tryoutId, tryouts.id))
    .where(eq(tryoutApplications.id, applicationId));

    if (!result) return undefined;

    return { 
      ...result.application, 
      user: result.user, 
      tryout: result.tryout 
    };
  }

  // Remember Token methods implementation
  async createRememberToken(userId: number, token: string, expiresAt: Date): Promise<RememberToken> {
    const [rememberToken] = await db
      .insert(rememberTokens)
      .values({ userId, token, expiresAt })
      .returning();
    return rememberToken;
  }

  async getRememberToken(token: string): Promise<RememberToken | undefined> {
    const [rememberToken] = await db
      .select()
      .from(rememberTokens)
      .where(eq(rememberTokens.token, token));
    return rememberToken || undefined;
  }

  async deleteRememberToken(token: string): Promise<void> {
    await db
      .delete(rememberTokens)
      .where(eq(rememberTokens.token, token));
  }

  async deleteUserRememberTokens(userId: number): Promise<void> {
    await db
      .delete(rememberTokens)
      .where(eq(rememberTokens.userId, userId));
  }

  // Password Reset Token methods implementation
  async createPasswordResetToken(userId: number, tokenHash: string, expiresAt: Date): Promise<PasswordResetToken> {
    // Security: Atomic delete+insert to prevent concurrent token creation race condition
    return await db.transaction(async (tx) => {
      // First, delete all existing tokens for the user
      await tx
        .delete(passwordResetTokens)
        .where(eq(passwordResetTokens.userId, userId));
      
      // Then insert the new token
      const [passwordResetToken] = await tx
        .insert(passwordResetTokens)
        .values({ userId, tokenHash, expiresAt, isUsed: false })
        .returning();
      
      return passwordResetToken;
    });
  }

  // Non-consuming validation check for password reset tokens
  async checkPasswordResetToken(tokenHash: string): Promise<{ userId: number; valid: boolean }> {
    const [tokenRecord] = await db
      .select({ userId: passwordResetTokens.userId })
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          eq(passwordResetTokens.isUsed, false),
          sql`${passwordResetTokens.expiresAt} > NOW()`
        )
      );
    
    if (tokenRecord) {
      return { userId: tokenRecord.userId, valid: true };
    }
    
    return { userId: 0, valid: false };
  }

  // Security: Atomic consume operation to prevent race conditions
  async consumePasswordResetToken(tokenHash: string): Promise<{ userId: number; success: boolean }> {
    const [consumedToken] = await db
      .update(passwordResetTokens)
      .set({ isUsed: true })
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          eq(passwordResetTokens.isUsed, false),
          sql`${passwordResetTokens.expiresAt} > NOW()`
        )
      )
      .returning({ userId: passwordResetTokens.userId });
    
    if (consumedToken) {
      return { userId: consumedToken.userId, success: true };
    }
    
    return { userId: 0, success: false };
  }

  async deleteExpiredPasswordResetTokens(): Promise<void> {
    await db
      .delete(passwordResetTokens)
      .where(sql`${passwordResetTokens.expiresAt} < NOW()`);
  }

  async deleteUserPasswordResetTokens(userId: number): Promise<void> {
    await db
      .delete(passwordResetTokens)
      .where(eq(passwordResetTokens.userId, userId));
  }

  async createReferral(referrerId: number, referredUserId: number): Promise<Referral> {
    const [referral] = await db
      .insert(referrals)
      .values({ referrerId, referredUserId, status: "pending" })
      .returning();
    return referral;
  }

  async getReferralsByReferrerId(referrerId: number): Promise<(Referral & { referredUser: User })[]> {
    const referralsList = await db
      .select({
        id: referrals.id,
        referrerId: referrals.referrerId,
        referredUserId: referrals.referredUserId,
        status: referrals.status,
        awardedAt: referrals.awardedAt,
        createdAt: referrals.createdAt,
        referredUser: users,
      })
      .from(referrals)
      .innerJoin(users, eq(referrals.referredUserId, users.id))
      .where(eq(referrals.referrerId, referrerId))
      .orderBy(desc(referrals.createdAt));

    return referralsList;
  }

  async getReferralByReferredUserId(referredUserId: number): Promise<Referral | undefined> {
    const [referral] = await db
      .select()
      .from(referrals)
      .where(eq(referrals.referredUserId, referredUserId));
    return referral || undefined;
  }

  async awardReferralPoints(referralId: number, referredUserId: number, referrerId: number): Promise<void> {
    const settings = await this.getPointSettings();
    const referralPoints = settings.referralPoints;
    
    await db.transaction(async (tx) => {
      await tx
        .update(referrals)
        .set({ status: "awarded", awardedAt: new Date() })
        .where(eq(referrals.id, referralId));

      await tx
        .update(users)
        .set({ points: sql`${users.points} + ${referralPoints}` })
        .where(eq(users.id, referrerId));

      await tx
        .update(users)
        .set({ points: sql`${users.points} + ${referralPoints}` })
        .where(eq(users.id, referredUserId));

      await this.createNotification({
        userId: referrerId,
        type: "referral_earned",
        message: `Congrats! You earned ${referralPoints} points for referring a friend!`,
        fromUserId: referredUserId
      });

      await this.createNotification({
        userId: referredUserId,
        type: "referral_earned",
        message: `Congrats! You earned ${referralPoints} points for joining through a referral!`,
        fromUserId: referrerId
      });
    });
  }

  async awardFirstPostPoints(userId: number): Promise<void> {
    const settings = await this.getPointSettings();
    const firstPostPoints = settings.firstPostPoints;
    
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({ points: sql`${users.points} + ${firstPostPoints}` })
        .where(eq(users.id, userId));

      await this.createNotification({
        userId: userId,
        type: "points_earned",
        message: `Congrats! You earned ${firstPostPoints} points for your first post!`,
        fromUserId: null
      });
    });
  }

  async updateUserFirstPostStatus(userId: number): Promise<void> {
    await db
      .update(users)
      .set({ hasPostedFirstPost: true })
      .where(eq(users.id, userId));
  }

  async createEmailVerificationOtp(email: string, otp: string, expiresAt: Date): Promise<EmailVerificationOtp> {
    await db
      .delete(emailVerificationOtps)
      .where(eq(emailVerificationOtps.email, email));
    
    const [verificationOtp] = await db
      .insert(emailVerificationOtps)
      .values({ email, otp, expiresAt, isUsed: false })
      .returning();
    return verificationOtp;
  }

  async verifyEmailOtp(email: string, otp: string): Promise<{ valid: boolean; message: string }> {
    const [record] = await db
      .select()
      .from(emailVerificationOtps)
      .where(and(
        eq(emailVerificationOtps.email, email),
        eq(emailVerificationOtps.otp, otp),
        eq(emailVerificationOtps.isUsed, false)
      ));

    if (!record) {
      return { valid: false, message: "Invalid OTP code" };
    }

    if (new Date() > record.expiresAt) {
      return { valid: false, message: "OTP has expired" };
    }

    await db
      .update(emailVerificationOtps)
      .set({ isUsed: true })
      .where(eq(emailVerificationOtps.id, record.id));

    return { valid: true, message: "Email verified successfully" };
  }

  async deleteExpiredOtps(): Promise<void> {
    await db
      .delete(emailVerificationOtps)
      .where(sql`${emailVerificationOtps.expiresAt} < NOW()`);
  }

  async createContactSubmission(submission: InsertContactSubmission): Promise<ContactSubmission> {
    const [contactSubmission] = await db
      .insert(contactSubmissions)
      .values(submission)
      .returning();
    return contactSubmission;
  }

  async getAllContactSubmissions(): Promise<ContactSubmission[]> {
    return await db
      .select()
      .from(contactSubmissions)
      .orderBy(desc(contactSubmissions.createdAt));
  }

  async deleteContactSubmission(id: number): Promise<void> {
    await db.delete(contactSubmissions).where(eq(contactSubmissions.id, id));
  }

  async getAllShopProducts(): Promise<ShopProduct[]> {
    return await db
      .select()
      .from(shopProducts)
      .orderBy(desc(shopProducts.isPopular), desc(shopProducts.isNew), shopProducts.points);
  }

  async getActiveShopProducts(): Promise<ShopProduct[]> {
    return await db
      .select()
      .from(shopProducts)
      .where(eq(shopProducts.isActive, true))
      .orderBy(desc(shopProducts.isPopular), desc(shopProducts.isNew), shopProducts.points);
  }

  async getShopProduct(id: number): Promise<ShopProduct | undefined> {
    const [product] = await db
      .select()
      .from(shopProducts)
      .where(eq(shopProducts.id, id))
      .limit(1);
    return product;
  }

  async createShopProduct(product: InsertShopProduct): Promise<ShopProduct> {
    const [newProduct] = await db
      .insert(shopProducts)
      .values(product)
      .returning();
    return newProduct;
  }

  async updateShopProduct(id: number, product: Partial<InsertShopProduct>): Promise<ShopProduct> {
    const [updated] = await db
      .update(shopProducts)
      .set({ ...product, updatedAt: new Date() })
      .where(eq(shopProducts.id, id))
      .returning();
    return updated;
  }

  async deleteShopProduct(id: number): Promise<void> {
    await db.delete(shopProducts).where(eq(shopProducts.id, id));
  }

  // Retention Email Methods
  async getRetentionEmailSettings(): Promise<RetentionEmailSettings | undefined> {
    const [settings] = await db
      .select()
      .from(retentionEmailSettings)
      .limit(1);
    return settings;
  }

  async upsertRetentionEmailSettings(settings: Partial<InsertRetentionEmailSettings>): Promise<RetentionEmailSettings> {
    const existing = await this.getRetentionEmailSettings();
    
    if (existing) {
      const [updated] = await db
        .update(retentionEmailSettings)
        .set({ ...settings, updatedAt: new Date() })
        .where(eq(retentionEmailSettings.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(retentionEmailSettings)
        .values(settings as InsertRetentionEmailSettings)
        .returning();
      return created;
    }
  }

  async getInactiveUsersForTier(tier: "tier1" | "tier2" | "tier3", days: number): Promise<User[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    const nextTierCutoff = new Date();
    nextTierCutoff.setDate(nextTierCutoff.getDate() - (days + 1));
    
    const inactiveUsers = await db
      .select()
      .from(users)
      .where(
        and(
          sql`${users.lastActiveAt} <= ${cutoffDate}`,
          sql`${users.lastActiveAt} > ${nextTierCutoff}`
        )
      );
    
    const filteredUsers: User[] = [];
    for (const user of inactiveUsers) {
      const hasReceived = await this.hasUserReceivedTierEmail(user.id, tier);
      if (!hasReceived) {
        filteredUsers.push(user);
      }
    }
    
    return filteredUsers;
  }

  async createRetentionEmailLog(log: InsertRetentionEmailLog): Promise<RetentionEmailLog> {
    const [created] = await db
      .insert(retentionEmailLogs)
      .values(log)
      .returning();
    return created;
  }

  async getRetentionEmailLogs(limit: number = 100): Promise<(RetentionEmailLog & { user: User })[]> {
    const logs = await db
      .select({
        id: retentionEmailLogs.id,
        userId: retentionEmailLogs.userId,
        tier: retentionEmailLogs.tier,
        emailSubject: retentionEmailLogs.emailSubject,
        emailBody: retentionEmailLogs.emailBody,
        sentAt: retentionEmailLogs.sentAt,
        user: users,
      })
      .from(retentionEmailLogs)
      .innerJoin(users, eq(retentionEmailLogs.userId, users.id))
      .orderBy(desc(retentionEmailLogs.sentAt))
      .limit(limit);
    
    return logs;
  }

  async hasUserReceivedTierEmail(userId: number, tier: string): Promise<boolean> {
    const [existing] = await db
      .select({ id: retentionEmailLogs.id })
      .from(retentionEmailLogs)
      .where(
        and(
          eq(retentionEmailLogs.userId, userId),
          eq(retentionEmailLogs.tier, tier)
        )
      )
      .limit(1);
    return !!existing;
  }

  async updateUserLastActive(userId: number): Promise<void> {
    await db
      .update(users)
      .set({ lastActiveAt: new Date() })
      .where(eq(users.id, userId));
  }

  async clearUserRetentionLogs(userId: number): Promise<void> {
    await db
      .delete(retentionEmailLogs)
      .where(eq(retentionEmailLogs.userId, userId));
  }

  async getHomeSettings(): Promise<HomeSettings | undefined> {
    const [settings] = await db.select().from(homeSettings).limit(1);
    return settings || undefined;
  }

  async upsertHomeSettings(settings: Partial<InsertHomeSettings>): Promise<HomeSettings> {
    const existing = await this.getHomeSettings();
    
    if (existing) {
      const [updated] = await db
        .update(homeSettings)
        .set({ ...settings, updatedAt: new Date() })
        .where(eq(homeSettings.id, existing.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(homeSettings)
        .values(settings as InsertHomeSettings)
        .returning();
      return created;
    }
  }

  async getAllCarouselBanners(): Promise<CarouselBanner[]> {
    return await db
      .select()
      .from(carouselBanners)
      .orderBy(carouselBanners.displayOrder);
  }

  async getActiveCarouselBanners(): Promise<CarouselBanner[]> {
    return await db
      .select()
      .from(carouselBanners)
      .where(eq(carouselBanners.isActive, true))
      .orderBy(carouselBanners.displayOrder);
  }

  async getCarouselBanner(id: number): Promise<CarouselBanner | undefined> {
    const [banner] = await db
      .select()
      .from(carouselBanners)
      .where(eq(carouselBanners.id, id));
    return banner || undefined;
  }

  async createCarouselBanner(banner: InsertCarouselBanner): Promise<CarouselBanner> {
    const [created] = await db
      .insert(carouselBanners)
      .values(banner)
      .returning();
    return created;
  }

  async updateCarouselBanner(id: number, banner: Partial<InsertCarouselBanner>): Promise<CarouselBanner> {
    const [updated] = await db
      .update(carouselBanners)
      .set({ ...banner, updatedAt: new Date() })
      .where(eq(carouselBanners.id, id))
      .returning();
    return updated;
  }

  async deleteCarouselBanner(id: number): Promise<void> {
    await db.delete(carouselBanners).where(eq(carouselBanners.id, id));
  }

  async getPointSettings(): Promise<PointSettings> {
    const [settings] = await db.select().from(pointSettings).limit(1);
    if (settings) return settings;
    
    const [created] = await db
      .insert(pointSettings)
      .values({
        signupPoints: 20,
        firstPostPoints: 20,
        drillApprovalPoints: 10,
        referralPoints: 25,
        reactionPoints: 1,
      })
      .returning();
    return created;
  }

  async updatePointSettings(settings: Partial<InsertPointSettings>): Promise<PointSettings> {
    const existing = await this.getPointSettings();
    
    const [updated] = await db
      .update(pointSettings)
      .set({ ...settings, updatedAt: new Date() })
      .where(eq(pointSettings.id, existing.id))
      .returning();
    return updated;
  }
}

export const storage = new DatabaseStorage();
