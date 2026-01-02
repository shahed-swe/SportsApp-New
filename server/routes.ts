import type { Express } from "express";
import express from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { authenticateAdmin, isAdminAuthenticated, setAdminSession, clearAdminSession } from "./admin-auth";
import { upload as mediaUpload, handleMediaUpload } from "./storage/mediaService";
import { z } from "zod";
import multer from "multer";
import path from "path";
import { mkdir, writeFile, readFile, readdir, unlink, stat } from "fs/promises";
import { createReadStream, createWriteStream } from "fs";
import OpenAI from "openai";
import { scrypt, randomBytes, timingSafeEqual } from "crypto";
import { registerObjectStorageRoutes, ObjectStorageService } from "./replit_integrations/object_storage";

const objectStorageService = new ObjectStorageService();
import { promisify } from "util";

const scryptAsync = promisify(scrypt);

// SSE Client Management
const sseClients = new Set<{ res: express.Response; userId?: number; lastPing: number }>();

// SSE Helper Functions
function createSSEResponse(res: express.Response) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
  });
  return res;
}

function sendSSEEvent(client: { res: express.Response; userId?: number; lastPing: number }, event: string, data: any) {
  try {
    client.res.write(`event: ${event}\n`);
    client.res.write(`data: ${JSON.stringify(data)}\n\n`);
    // Update lastPing on successful send
    client.lastPing = Date.now();
  } catch (error) {
    console.error('Error sending SSE event:', error);
    sseClients.delete(client);
  }
}

function broadcastSSEEvent(event: string, data: any) {
  sseClients.forEach(client => {
    sendSSEEvent(client, event, data);
  });
}

// Heartbeat for SSE connections (every 25 seconds)
setInterval(() => {
  const now = Date.now();
  const clientsToRemove: any[] = [];
  
  sseClients.forEach(client => {
    if (now - client.lastPing > 30000) { // Remove stale connections
      clientsToRemove.push(client);
    } else {
      sendSSEEvent(client, 'heartbeat', { timestamp: now });
    }
  });
  
  clientsToRemove.forEach(client => sseClients.delete(client));
}, 25000);

// Password helper functions (shared with auth.ts)
async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scryptAsync(password, salt, 64)) as Buffer;
  return `${buf.toString("hex")}.${salt}`;
}

async function comparePasswords(supplied: string, stored: string) {
  const [hashed, salt] = stored.split(".");
  const hashedBuf = Buffer.from(hashed, "hex");
  const suppliedBuf = (await scryptAsync(supplied, salt, 64)) as Buffer;
  return timingSafeEqual(hashedBuf, suppliedBuf);
}

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), "uploads");
const chunksDir = path.join(process.cwd(), "uploads", "chunks");
const sessionsDir = path.join(process.cwd(), "uploads", "sessions");

// Ensure upload directories exist
async function ensureUploadDirs() {
  try {
    await mkdir(uploadDir, { recursive: true });
    await mkdir(chunksDir, { recursive: true });
    await mkdir(sessionsDir, { recursive: true });
  } catch (error) {
    console.error("Failed to create upload directories:", error);
  }
}
ensureUploadDirs();

const storage_multer = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage_multer,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    // Accept images and videos
    if (file.mimetype.startsWith('image/') || file.mimetype.startsWith('video/')) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only images and videos are allowed.'));
    }
  }
});

// Separate multer instance for chunked uploads (no file type validation)
const chunkUpload = multer({
  storage: storage_multer,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB limit per chunk
  }
  // No fileFilter for chunks since they're binary data
});

export function registerRoutes(app: Express): Server {
  // Serve static files from uploads directory
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));
  
  // Register object storage routes
  registerObjectStorageRoutes(app);
  
  // Media Upload endpoint for Linode
  app.post('/api/media/upload', mediaUpload.array('files'), (error: any, req: any, res: any, next: any) => {
    // Handle multer errors
    if (error) {
      console.error('Error in POST /api/media/upload:', error);
      
      if (error.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({ 
          error: 'File too large. Maximum file size is 1GB per file.',
          code: 'FILE_TOO_LARGE'
        });
      }
      
      if (error.code === 'LIMIT_FILE_COUNT') {
        return res.status(413).json({ 
          error: 'Too many files. Maximum 5 files per upload.',
          code: 'TOO_MANY_FILES'
        });
      }
      
      if (error.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({ 
          error: 'Invalid field name. Use "files" for file uploads.',
          code: 'INVALID_FIELD'
        });
      }
      
      return res.status(400).json({ 
        error: error.message || 'File upload error',
        code: error.code || 'UPLOAD_ERROR'
      });
    }
    
    next();
  }, async (req: any, res: any) => {
    try {
      const result = await handleMediaUpload(req);
      if (result.error) {
        return res.status(400).json({ error: result.error });
      }
      return res.json({ files: result.files });
    } catch (error) {
      console.error('Error in media upload:', error);
      return res.status(500).json({ error: 'Internal server error' });
    }
  });
  
  // Setup authentication routes
  setupAuth(app);

  // Server-Sent Events endpoint for real-time updates
  app.get("/api/events", (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: "Unauthorized" });
    }
    
    createSSEResponse(res);
    
    const client = {
      res,
      userId: req.user?.id,
      lastPing: Date.now()
    };
    
    sseClients.add(client);
    
    // Send initial connection event
    sendSSEEvent(client, 'connected', { timestamp: Date.now() });
    
    // Clean up when client disconnects
    req.on('close', () => {
      sseClients.delete(client);
    });
    
    res.on('close', () => {
      sseClients.delete(client);
    });
  });

  // Check username availability
  app.get("/api/check-username/:username", async (req, res) => {
    try {
      const { username } = req.params;
      const result = await storage.checkUsernameAvailability(username);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to check username availability" });
    }
  });

  // Check username availability for profile updates
  app.post("/api/check-username-availability", async (req, res) => {
    try {
      const { username, currentUserId } = req.body;
      const result = await storage.checkUsernameAvailabilityForUpdate(username, currentUserId);
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to check username availability" });
    }
  });

  // Check email availability
  app.get("/api/check-email/:email", async (req, res) => {
    try {
      const { email } = req.params;
      const existingUser = await storage.getUserByEmail(email);
      res.json({ available: !existingUser });
    } catch (error) {
      res.status(500).json({ message: "Failed to check email availability" });
    }
  });

  // Check phone availability
  app.get("/api/check-phone/:phone", async (req, res) => {
    try {
      const { phone } = req.params;
      const existingUser = await storage.getUserByPhone(phone);
      res.json({ available: !existingUser });
    } catch (error) {
      res.status(500).json({ message: "Failed to check phone availability" });
    }
  });

  // Search users for messaging
  app.get("/api/users/search", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { q } = req.query;
      if (!q || typeof q !== 'string' || q.length < 2) {
        return res.json([]);
      }

      const users = await storage.searchUsers(q.toLowerCase(), req.user.id);
      res.json(users);
    } catch (error) {
      console.error("Failed to search users:", error);
      res.status(500).json({ message: "Failed to search users" });
    }
  });

  // Get all users (admin only)
  app.get("/api/users", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const users = await storage.getAllUsers();
      res.json(users);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  // Delete user (admin only)
  app.delete("/api/users/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const userId = parseInt(req.params.id);
      if (isNaN(userId)) {
        return res.status(400).json({ message: "Invalid user ID" });
      }

      await storage.deleteUser(userId);
      res.json({ message: "User deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  // Serve uploaded files
  app.use("/uploads", express.static(uploadDir));

  // Feed routes
  
  // Get all posts with optional filter and pagination
  app.get("/api/posts", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const filterType = req.query.type as string;
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const offset = req.query.offset ? parseInt(req.query.offset as string) : undefined;

      // Use paginated endpoint if limit is provided
      if (limit !== undefined && offset !== undefined) {
        const result = await storage.getAllPostsPaginated({
          filterType,
          limit,
          offset,
          requestingUserId: req.user!.id,
        });
        
        res.json({
          data: result.posts,
          hasMore: result.hasMore,
          nextOffset: offset + result.posts.length,
        });
      } else {
        // Legacy endpoint for backwards compatibility
        const posts = await storage.getAllPosts(filterType);
        
        // Add userHasPointed flag for current user
        const postsWithUserData = await Promise.all(
          posts.map(async (post) => ({
            ...post,
            userHasPointed: await storage.hasUserPointedPost(post.id, req.user!.id),
          }))
        );

        res.json(postsWithUserData);
      }
    } catch (error) {
      console.error("Failed to fetch posts:", error);
      res.status(500).json({ message: "Failed to fetch posts" });
    }
  });

  // Create a new post
  app.post("/api/posts", upload.single("media"), async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { type, content, mentions, tags } = req.body;
      
      const postData: any = {
        userId: req.user!.id,
        type,
        content: content || null,
      };

      // Handle media upload - upload to object storage
      if (req.file) {
        try {
          // Get a presigned URL for upload
          const uploadURL = await objectStorageService.getObjectEntityUploadURL();
          const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
          
          // Read the uploaded file and upload to object storage
          const fileBuffer = await readFile(req.file.path);
          const uploadResponse = await fetch(uploadURL, {
            method: 'PUT',
            body: fileBuffer,
            headers: {
              'Content-Type': req.file.mimetype,
            },
          });
          
          if (!uploadResponse.ok) {
            throw new Error('Failed to upload to object storage');
          }
          
          // Set ACL for public access
          await objectStorageService.trySetObjectEntityAclPolicy(uploadURL, {
            owner: req.user!.id.toString(),
            visibility: 'public',
          });
          
          // Clean up local temp file
          await unlink(req.file.path);
          
          postData.mediaUrl = objectPath;
          postData.mediaType = req.file.mimetype;
        } catch (uploadError) {
          console.error('Object storage upload failed, falling back to local:', uploadError);
          // Fallback to local storage if object storage fails
          postData.mediaUrl = `/uploads/${req.file.filename}`;
          postData.mediaType = req.file.mimetype;
        }
      }

      // Create the post
      const post = await storage.createPost(postData);

      // Update user's last active timestamp and clear retention logs
      await storage.updateUserLastActive(req.user!.id);
      await storage.clearUserRetentionLogs(req.user!.id);

      // Add mentions and tags
      if (mentions) {
        const mentionIds = JSON.parse(mentions);
        await storage.addMentions(post.id, mentionIds);
      }

      if (tags) {
        const tagIds = JSON.parse(tags);
        await storage.addTags(post.id, tagIds);
      }

      // Check if this is user's first post and handle points
      const user = await storage.getUser(req.user!.id);
      if (user && !user.hasPostedFirstPost) {
        await storage.updateUserFirstPostStatus(req.user!.id);
        
        // Award 20 points for first post to all users
        await storage.awardFirstPostPoints(req.user!.id);
        
        // Check for referral bonus (25 points each) in addition to first post bonus
        const referral = await storage.getReferralByReferredUserId(req.user!.id);
        if (referral && referral.status === "pending") {
          await storage.awardReferralPoints(referral.id, req.user!.id, referral.referrerId);
        }
      }

      // Get the complete post with user data
      const completePost = await storage.getPost(post.id);
      res.status(201).json(completePost);
    } catch (error) {
      console.error("Create post error:", error);
      res.status(500).json({ message: "Failed to create post" });
    }
  });

  // Get a specific post
  app.get("/api/posts/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const postId = parseInt(req.params.id);
      const post = await storage.getPost(postId);
      
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }

      res.json(post);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch post" });
    }
  });

  // Delete a post (for regular users and admins)
  app.delete("/api/posts/:id", async (req, res) => {
    try {
      // Check if user is authenticated OR admin is authenticated
      if (!req.isAuthenticated() && !isAdminAuthenticated(req)) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const postId = parseInt(req.params.id);
      const post = await storage.getPost(postId);
      
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }

      // Check if user owns the post or is admin (admin can delete any post)
      const isUserAdmin = req.user?.username === 'admin'; // Regular user admin check
      const isAdminPanelUser = isAdminAuthenticated(req); // Admin panel authentication
      const isPostOwner = req.user?.id === post.userId;
      
      if (!isPostOwner && !isUserAdmin && !isAdminPanelUser) {
        return res.status(403).json({ message: "Not authorized to delete this post" });
      }

      await storage.deletePost(postId);
      res.json({ message: "Post deleted successfully" });
    } catch (error) {
      console.error("Delete post error:", error);
      res.status(500).json({ message: "Failed to delete post" });
    }
  });

  // Report a post
  app.post("/api/posts/:id/report", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const postId = parseInt(req.params.id);
      const { reason } = req.body;

      // Check if post exists
      const post = await storage.getPost(postId);
      if (!post) {
        return res.status(404).json({ message: "Post not found" });
      }

      // Check if already reported by this user to prevent duplicates
      const existingReport = await storage.checkExistingReport(postId, req.user!.id);
      if (existingReport) {
        return res.status(400).json({ message: "Post already reported by you" });
      }

      await storage.reportPost(postId, req.user!.id, reason);
      res.json({ message: "Post reported for review" });
    } catch (error) {
      console.error("Report post error:", error);
      res.status(500).json({ message: "Failed to report post" });
    }
  });

  // Give a point to a post
  app.post("/api/posts/:id/point", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const postId = parseInt(req.params.id);
      
      // Check if user already pointed this post
      const hasPointed = await storage.hasUserPointedPost(postId, req.user!.id);
      if (hasPointed) {
        return res.status(400).json({ message: "You have already pointed this post" });
      }
      
      await storage.givePoint(postId, req.user!.id);
      
      // Get post details to create notification
      const post = await storage.getPost(postId);
      if (post && post.userId !== req.user!.id) {
        await storage.createNotification({
          userId: post.userId,
          type: "point",
          fromUserId: req.user!.id,
          postId: postId,
          message: `@${req.user!.username} gave you a point`,
        });
      }
      
      res.json({ message: "Point given successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to give point" });
    }
  });

  // ============ CHUNKED UPLOAD ENDPOINTS ============
  
  // Helper function to generate upload session ID
  function generateUploadId(): string {
    return `upload_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Initialize chunked upload session
  app.post("/api/uploads/init", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { fileName, fileSize, fileType, type, content, mentions, tags } = req.body;
      
      // Validate inputs
      if (!fileName || !fileSize || !fileType) {
        return res.status(400).json({ message: "fileName, fileSize, and fileType are required" });
      }

      // Check file size limit (100MB)
      const maxSize = 100 * 1024 * 1024; // 100MB
      if (fileSize > maxSize) {
        return res.status(400).json({ message: "File size exceeds 100MB limit" });
      }

      // Validate file type
      if (!fileType.startsWith('image/') && !fileType.startsWith('video/')) {
        return res.status(400).json({ message: "Only image and video files are allowed" });
      }

      // Generate upload session
      const uploadId = generateUploadId();
      const chunkSize = 8 * 1024 * 1024; // 8MB chunks
      const totalChunks = Math.ceil(fileSize / chunkSize);

      // Create upload session manifest
      const sessionData = {
        uploadId,
        userId: req.user!.id,
        fileName,
        fileSize,
        fileType,
        chunkSize,
        totalChunks,
        receivedChunks: [],
        postData: { type, content, mentions, tags },
        createdAt: new Date().toISOString(),
        completed: false
      };

      // Save session manifest
      const sessionFile = path.join(sessionsDir, `${uploadId}.json`);
      await writeFile(sessionFile, JSON.stringify(sessionData, null, 2));

      // Create chunks directory for this upload
      const uploadChunksDir = path.join(chunksDir, uploadId);
      await mkdir(uploadChunksDir, { recursive: true });

      res.json({
        uploadId,
        chunkSize,
        totalChunks,
        maxChunkSize: chunkSize
      });
    } catch (error) {
      console.error("Upload init error:", error);
      res.status(500).json({ message: "Failed to initialize upload" });
    }
  });

  // Upload a chunk
  app.patch("/api/uploads/:uploadId", chunkUpload.single("chunk"), async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { uploadId } = req.params;
      const chunkIndex = parseInt(req.body.chunkIndex);
      
      if (isNaN(chunkIndex)) {
        return res.status(400).json({ message: "Invalid chunkIndex" });
      }

      // Load session manifest
      const sessionFile = path.join(sessionsDir, `${uploadId}.json`);
      let sessionData;
      try {
        const sessionContent = await readFile(sessionFile, 'utf8');
        sessionData = JSON.parse(sessionContent);
      } catch (error) {
        return res.status(404).json({ message: "Upload session not found" });
      }

      // Verify ownership
      if (sessionData.userId !== req.user!.id) {
        return res.status(403).json({ message: "Not authorized for this upload session" });
      }

      // Check if already completed
      if (sessionData.completed) {
        return res.status(400).json({ message: "Upload session already completed" });
      }

      // Validate chunk index
      if (chunkIndex < 0 || chunkIndex >= sessionData.totalChunks) {
        return res.status(400).json({ message: "Invalid chunk index" });
      }

      // Check if chunk already received
      if (sessionData.receivedChunks.includes(chunkIndex)) {
        return res.status(400).json({ message: "Chunk already received" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "No chunk data provided" });
      }

      // Save chunk to upload chunks directory
      const chunkPath = path.join(chunksDir, uploadId, `chunk_${chunkIndex}`);
      await writeFile(chunkPath, await readFile(req.file.path));
      
      // Clean up temp file
      await unlink(req.file.path);

      // Update session manifest
      sessionData.receivedChunks.push(chunkIndex);
      sessionData.receivedChunks.sort((a: number, b: number) => a - b); // Keep sorted
      sessionData.lastUpdated = new Date().toISOString();

      await writeFile(sessionFile, JSON.stringify(sessionData, null, 2));

      res.json({
        chunkIndex,
        received: true,
        totalReceived: sessionData.receivedChunks.length,
        totalChunks: sessionData.totalChunks,
        progress: Math.round((sessionData.receivedChunks.length / sessionData.totalChunks) * 100)
      });
    } catch (error) {
      console.error("Chunk upload error:", error);
      res.status(500).json({ message: "Failed to upload chunk" });
    }
  });

  // Get upload status
  app.get("/api/uploads/:uploadId/status", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { uploadId } = req.params;

      // Load session manifest
      const sessionFile = path.join(sessionsDir, `${uploadId}.json`);
      let sessionData;
      try {
        const sessionContent = await readFile(sessionFile, 'utf8');
        sessionData = JSON.parse(sessionContent);
      } catch (error) {
        return res.status(404).json({ message: "Upload session not found" });
      }

      // Verify ownership
      if (sessionData.userId !== req.user!.id) {
        return res.status(403).json({ message: "Not authorized for this upload session" });
      }

      // Calculate next chunk needed
      let nextChunkIndex = -1;
      for (let i = 0; i < sessionData.totalChunks; i++) {
        if (!sessionData.receivedChunks.includes(i)) {
          nextChunkIndex = i;
          break;
        }
      }

      res.json({
        uploadId,
        totalChunks: sessionData.totalChunks,
        receivedChunks: sessionData.receivedChunks,
        totalReceived: sessionData.receivedChunks.length,
        nextChunkIndex,
        progress: Math.round((sessionData.receivedChunks.length / sessionData.totalChunks) * 100),
        completed: sessionData.completed,
        fileSize: sessionData.fileSize,
        fileName: sessionData.fileName
      });
    } catch (error) {
      console.error("Upload status error:", error);
      res.status(500).json({ message: "Failed to get upload status" });
    }
  });

  // Complete upload and create post
  app.post("/api/uploads/:uploadId/complete", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { uploadId } = req.params;

      // Load session manifest
      const sessionFile = path.join(sessionsDir, `${uploadId}.json`);
      let sessionData;
      try {
        const sessionContent = await readFile(sessionFile, 'utf8');
        sessionData = JSON.parse(sessionContent);
      } catch (error) {
        return res.status(404).json({ message: "Upload session not found" });
      }

      // Verify ownership
      if (sessionData.userId !== req.user!.id) {
        return res.status(403).json({ message: "Not authorized for this upload session" });
      }

      // Check if already completed
      if (sessionData.completed) {
        return res.status(400).json({ message: "Upload session already completed" });
      }

      // Verify all chunks received
      if (sessionData.receivedChunks.length !== sessionData.totalChunks) {
        return res.status(400).json({ 
          message: "Upload incomplete", 
          received: sessionData.receivedChunks.length,
          expected: sessionData.totalChunks 
        });
      }

      // Assemble chunks into final file
      const finalFileName = `${uploadId}-${sessionData.fileName}`;
      const finalFilePath = path.join(uploadDir, finalFileName);
      const writeStream = createWriteStream(finalFilePath);

      for (let i = 0; i < sessionData.totalChunks; i++) {
        const chunkPath = path.join(chunksDir, uploadId, `chunk_${i}`);
        const chunkData = await readFile(chunkPath);
        writeStream.write(chunkData);
      }
      writeStream.end();

      // Wait for write to complete
      await new Promise((resolve, reject) => {
        writeStream.on('finish', resolve);
        writeStream.on('error', reject);
      });

      // Upload assembled file to object storage
      let mediaUrl = `/uploads/${finalFileName}`;
      try {
        const uploadURL = await objectStorageService.getObjectEntityUploadURL();
        const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);
        
        // Read the assembled file and upload to object storage
        const fileBuffer = await readFile(finalFilePath);
        const uploadResponse = await fetch(uploadURL, {
          method: 'PUT',
          body: fileBuffer,
          headers: {
            'Content-Type': sessionData.fileType,
          },
        });
        
        if (uploadResponse.ok) {
          // Set ACL for public access
          await objectStorageService.trySetObjectEntityAclPolicy(uploadURL, {
            owner: req.user!.id.toString(),
            visibility: 'public',
          });
          
          mediaUrl = objectPath;
          
          // Clean up local file after successful object storage upload
          await unlink(finalFilePath);
        }
      } catch (uploadError) {
        console.error('Object storage upload failed for chunked file, keeping local:', uploadError);
      }

      // Create post
      const postData: any = {
        userId: req.user!.id,
        type: sessionData.postData.type,
        content: sessionData.postData.content || null,
        mediaUrl,
        mediaType: sessionData.fileType,
      };

      const post = await storage.createPost(postData);

      // Add mentions and tags
      if (sessionData.postData.mentions) {
        const mentionIds = JSON.parse(sessionData.postData.mentions);
        await storage.addMentions(post.id, mentionIds);
      }

      if (sessionData.postData.tags) {
        const tagIds = JSON.parse(sessionData.postData.tags);
        await storage.addTags(post.id, tagIds);
      }

      // Check if this is user's first post and handle points
      const user = await storage.getUser(req.user!.id);
      if (user && !user.hasPostedFirstPost) {
        await storage.updateUserFirstPostStatus(req.user!.id);
        
        // Award 20 points for first post to all users
        await storage.awardFirstPostPoints(req.user!.id);
        
        // Check for referral bonus (25 points each) in addition to first post bonus
        const referral = await storage.getReferralByReferredUserId(req.user!.id);
        if (referral && referral.status === "pending") {
          await storage.awardReferralPoints(referral.id, req.user!.id, referral.referrerId);
        }
      }

      // Mark session as completed
      sessionData.completed = true;
      sessionData.completedAt = new Date().toISOString();
      sessionData.finalFilePath = finalFilePath;
      sessionData.postId = post.id;
      await writeFile(sessionFile, JSON.stringify(sessionData, null, 2));

      // Clean up chunks
      const uploadChunksDir = path.join(chunksDir, uploadId);
      try {
        const chunks = await readdir(uploadChunksDir);
        for (const chunk of chunks) {
          await unlink(path.join(uploadChunksDir, chunk));
        }
        // Note: Keep session file for a while for debugging
      } catch (error) {
        console.error("Failed to clean up chunks:", error);
      }

      // Get the complete post with user data
      const completePost = await storage.getPost(post.id);
      res.status(201).json(completePost);
    } catch (error) {
      console.error("Upload complete error:", error);
      res.status(500).json({ message: "Failed to complete upload" });
    }
  });

  // Cancel upload session
  app.delete("/api/uploads/:uploadId", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { uploadId } = req.params;

      // Load session manifest
      const sessionFile = path.join(sessionsDir, `${uploadId}.json`);
      let sessionData;
      try {
        const sessionContent = await readFile(sessionFile, 'utf8');
        sessionData = JSON.parse(sessionContent);
      } catch (error) {
        return res.status(404).json({ message: "Upload session not found" });
      }

      // Verify ownership
      if (sessionData.userId !== req.user!.id) {
        return res.status(403).json({ message: "Not authorized for this upload session" });
      }

      // Clean up chunks
      const uploadChunksDir = path.join(chunksDir, uploadId);
      try {
        const chunks = await readdir(uploadChunksDir);
        for (const chunk of chunks) {
          await unlink(path.join(uploadChunksDir, chunk));
        }
      } catch (error) {
        console.error("Failed to clean up chunks during cancel:", error);
      }

      // Remove session file
      try {
        await unlink(sessionFile);
      } catch (error) {
        console.error("Failed to remove session file:", error);
      }

      res.json({ message: "Upload session cancelled successfully" });
    } catch (error) {
      console.error("Upload cancel error:", error);
      res.status(500).json({ message: "Failed to cancel upload" });
    }
  });

  // Comment routes

  // Get comments for a post
  app.get("/api/posts/:id/comments", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const postId = parseInt(req.params.id);
      const comments = await storage.getPostComments(postId);
      res.json(comments);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  // Create a comment
  app.post("/api/posts/:id/comments", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const postId = parseInt(req.params.id);
      const { content, parentId } = req.body;

      const commentData = {
        postId,
        userId: req.user!.id,
        content,
        ...(parentId && { parentId }),
      };
      
      const comment = await storage.createComment(commentData);

      // Create notification for post owner
      const post = await storage.getPost(postId);
      if (post && post.userId !== req.user!.id) {
        await storage.createNotification({
          userId: post.userId,
          type: "comment",
          fromUserId: req.user!.id,
          postId: postId,
          commentId: comment.id,
          message: `@${req.user!.username} commented: ${content.slice(0, 50)}${content.length > 50 ? '...' : ''}`,
        });
      }

      res.status(201).json(comment);
    } catch (error) {
      res.status(500).json({ message: "Failed to create comment" });
    }
  });

  // Delete a comment
  app.delete("/api/comments/:id", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const commentId = parseInt(req.params.id);
      // TODO: Add permission check (comment owner or post owner)
      await storage.deleteComment(commentId);
      res.json({ message: "Comment deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete comment" });
    }
  });

  // Admin routes for posts

  // Protect admin routes
  const requireAdmin = (req: any, res: any, next: any) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ message: "Admin access required" });
    }
    next();
  };

  // Get post statistics
  app.get("/api/admin/posts/stats", requireAdmin, async (req, res) => {
    try {
      const totalPosts = await storage.getTotalPosts();
      const newPosts = await storage.getNewPostsLast24Hours();
      res.json({ totalPosts, newPosts });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch post statistics" });
    }
  });

  // Get all posts for admin (with additional details)
  app.get("/api/admin/posts", requireAdmin, async (req, res) => {
    try {
      const posts = await storage.getAllPostsForAdmin();
      res.json(posts);
    } catch (error) {
      console.error("Get admin posts error:", error);
      res.status(500).json({ message: "Failed to fetch posts" });
    }
  });

  // Get reported posts
  app.get("/api/admin/reported-posts", requireAdmin, async (req, res) => {
    try {
      const reportedPosts = await storage.getReportedPosts();
      res.json(reportedPosts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch reported posts" });
    }
  });

  // Ignore a reported post
  app.delete("/api/admin/reported-posts/:id", requireAdmin, async (req, res) => {
    try {
      const reportId = parseInt(req.params.id);
      await storage.ignoreReportedPost(reportId);
      res.json({ message: "Report ignored successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to ignore report" });
    }
  });

  // Admin Authentication Routes
  
  // Admin login
  app.post("/api/admin/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ message: "Username and password required" });
      }
      
      const isValid = await authenticateAdmin(username, password);
      
      if (!isValid) {
        return res.status(401).json({ message: "Invalid admin credentials" });
      }
      
      setAdminSession(req);
      res.json({ message: "Admin authenticated successfully", isAdmin: true });
    } catch (error) {
      console.error("Admin login error:", error);
      res.status(500).json({ message: "Authentication failed" });
    }
  });

  // Admin status check
  app.get("/api/admin/status", (req, res) => {
    const isAdmin = isAdminAuthenticated(req);
    res.json({ isAdmin });
  });

  // Admin logout
  app.post("/api/admin/logout", (req, res) => {
    clearAdminSession(req);
    res.json({ message: "Admin logged out successfully" });
  });

  // User profile routes
  app.get("/api/users/:id/profile", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      const userProfile = await storage.getUserProfile(userId);
      
      if (!userProfile) {
        return res.status(404).json({ error: "User not found" });
      }

      res.json(userProfile);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Upload profile picture
  app.post("/api/users/:id/profile-picture", upload.single('profilePicture'), async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }
      
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }
      
      const profilePicture = `/uploads/${req.file.filename}`;
      res.json({ profilePicture });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/users/:id/profile", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const updatedProfile = await storage.updateUserProfile(userId, req.body);
      
      // Broadcast profile update to all connected clients via SSE
      broadcastSSEEvent('user.updated', {
        userId: userId,
        patch: {
          username: updatedProfile.username,
          fullName: updatedProfile.fullName,
          bio: updatedProfile.bio,
          profilePicture: updatedProfile.profilePicture,
        }
      });
      
      res.json(updatedProfile);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Change password route
  app.post("/api/change-password", async (req, res) => {
    try {
      if (!req.isAuthenticated() || !req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { oldPassword, newPassword } = req.body;

      // Validate input
      if (!oldPassword || !newPassword) {
        return res.status(400).json({ message: "Old password and new password are required" });
      }

      if (newPassword.length < 6) {
        return res.status(400).json({ message: "New password must be at least 6 characters long" });
      }

      // Get current user data
      const currentUser = await storage.getUser(req.user.id);
      if (!currentUser) {
        return res.status(404).json({ message: "User not found" });
      }

      // Verify old password
      const isOldPasswordValid = await comparePasswords(oldPassword, currentUser.password);
      if (!isOldPasswordValid) {
        return res.status(400).json({ message: "Current password is incorrect" });
      }

      // Hash new password
      const hashedNewPassword = await hashPassword(newPassword);

      // Update password in database
      await storage.updateUserPassword(req.user.id, hashedNewPassword);

      // Security: Invalidate all existing remember tokens and rotate session
      await storage.deleteUserRememberTokens(req.user.id);
      
      // Regenerate session ID to invalidate any existing sessions
      req.session.regenerate((err) => {
        if (err) {
          console.error("Session regeneration error:", err);
          // Password was changed successfully, but session regeneration failed
          // Still return success but user might need to log in again
        }
        
        // Re-login the user with the new session
        req.login(req.user!, (loginErr) => {
          if (loginErr) {
            console.error("Re-login error after password change:", loginErr);
            return res.status(500).json({ message: "Password changed but login failed. Please log in again." });
          }
          
          res.json({ message: "Password changed successfully" });
        });
      });
    } catch (error) {
      console.error("Change password error:", error);
      res.status(500).json({ message: "Failed to change password" });
    }
  });

  app.get("/api/users/:id/posts", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const userId = parseInt(req.params.id);
      const currentUserId = req.user!.id;
      const userPosts = await storage.getUserPosts(userId, currentUserId);
      res.json(userPosts);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Verification routes
  app.post("/api/users/:id/request-verification", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.requestVerification(userId);
      res.json({ message: "Verification request submitted" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/verification-requests", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const requests = await storage.getVerificationRequests();
      res.json(requests);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/verify-user/:id", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const userId = parseInt(req.params.id);
      await storage.verifyUser(userId);
      
      // Create notification for user
      await storage.createNotification({
        userId: userId,
        type: "verification_approved",
        message: "You are now a verified user",
      });
      
      res.json({ message: "User verified successfully" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/reject-user/:id", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const userId = parseInt(req.params.id);
      await storage.rejectVerification(userId);
      
      // Create notification for user
      await storage.createNotification({
        userId: userId,
        type: "verification_rejected",
        message: "Your verification request was rejected by admin, Please try again after some days",
      });
      
      res.json({ message: "User verification rejected" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Money redemption routes
  app.post("/api/users/:id/redeem-money", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { pointsRedeemed, email } = req.body;
      const moneyAmount = pointsRedeemed; // 1 point = 1 rupee
      
      const user = await storage.getUser(userId);
      if (!user || user.points < pointsRedeemed) {
        return res.status(400).json({ error: "Insufficient points" });
      }

      const redemption = await storage.redeemMoney(userId, email, pointsRedeemed, moneyAmount);
      res.json(redemption);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/users/:id/redemptions", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const redemptions = await storage.getUserRedemptions(userId);
      res.json(redemptions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin redemption management routes
  app.get("/api/admin/redemptions", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const redemptions = await storage.getAllRedemptions();
      res.json(redemptions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/redemptions/:id/status", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const redemptionId = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      await storage.updateRedemptionStatus(redemptionId, status);
      res.json({ message: `Redemption ${status} successfully` });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Amazon Voucher Redemption routes (available to all users, no verification required)
  app.post("/api/users/:id/redeem-amazon-voucher", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const { email } = req.body;
      
      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: "Valid email is required" });
      }
      
      // Fetch user to get actual points balance (server-side validation)
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      // Use actual user points, not client-provided value
      const actualPoints = user.points;
      
      // Enforce minimum 10 points requirement
      if (actualPoints < 10) {
        return res.status(400).json({ error: "Minimum 10 points required for redemption" });
      }
      
      // Calculate voucher amount server-side (10 points = ₹1)
      const voucherAmount = Math.floor(actualPoints / 10);
      
      if (voucherAmount < 1) {
        return res.status(400).json({ error: "Insufficient points for minimum ₹1 voucher" });
      }

      const redemption = await storage.redeemAmazonVoucher(userId, email, actualPoints, voucherAmount);
      res.json(redemption);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/users/:id/amazon-voucher-redemptions", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const redemptions = await storage.getUserAmazonVoucherRedemptions(userId);
      res.json(redemptions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Amazon Voucher redemption management routes
  app.get("/api/admin/amazon-voucher-redemptions", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const redemptions = await storage.getAllAmazonVoucherRedemptions();
      res.json(redemptions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/amazon-voucher-redemptions/:id/status", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const redemptionId = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      await storage.updateAmazonVoucherRedemptionStatus(redemptionId, status);
      res.json({ message: `Amazon voucher redemption ${status} successfully` });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Shop - Product redemption routes
  app.post("/api/shop/redeem-product", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const { userId, productId, productName, points, quantity = 1, shippingAddress, phoneNumber, email } = req.body;

      if (req.user?.id !== userId) {
        return res.status(403).json({ error: "Unauthorized" });
      }

      if (!shippingAddress || !phoneNumber || !email) {
        return res.status(400).json({ error: "Shipping address, phone number, and email are required" });
      }

      if (!productId) {
        return res.status(400).json({ error: "Product ID is required" });
      }

      const parsedQuantity = parseInt(quantity) || 1;
      if (parsedQuantity < 1) {
        return res.status(400).json({ error: "Quantity must be at least 1" });
      }

      const product = await storage.getShopProduct(parseInt(productId));
      if (!product || !product.isActive) {
        return res.status(400).json({ error: "Invalid or inactive product" });
      }

      const expectedTotalPoints = product.points * parsedQuantity;
      if (points !== expectedTotalPoints) {
        return res.status(400).json({ error: "Invalid redemption amount" });
      }

      const redemption = await storage.redeemProduct(userId, productId, productName || product.name, expectedTotalPoints, shippingAddress, phoneNumber, email, parsedQuantity);
      
      res.json({ success: true, redemption });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Legacy jersey redemption endpoint (kept for backward compatibility)
  app.post("/api/shop/redeem-jersey", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Authentication required" });
      }

      const { userId, points, shippingAddress, phoneNumber } = req.body;

      if (req.user?.id !== userId) {
        return res.status(403).json({ error: "Unauthorized" });
      }

      if (!shippingAddress || !phoneNumber) {
        return res.status(400).json({ error: "Shipping address and phone number are required" });
      }

      if (points !== 2000) {
        return res.status(400).json({ error: "Invalid redemption amount" });
      }

      const redemption = await storage.redeemJersey(userId, points, shippingAddress, phoneNumber);
      res.json({ success: true, redemption });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/users/:id/jersey-redemptions", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const redemptions = await storage.getUserJerseyRedemptions(userId);
      res.json(redemptions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/jersey-redemptions", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const redemptions = await storage.getAllJerseyRedemptions();
      res.json(redemptions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/jersey-redemptions/:id/status", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const redemptionId = parseInt(req.params.id);
      const { status } = req.body;
      
      if (!["approved", "rejected", "shipped"].includes(status)) {
        return res.status(400).json({ error: "Invalid status" });
      }

      const redemption = await storage.getJerseyRedemption(redemptionId);
      if (!redemption) {
        return res.status(404).json({ error: "Redemption not found" });
      }

      const previousStatus = redemption.status;
      
      if (previousStatus === "rejected" && status === "approved") {
        return res.status(400).json({ error: "Cannot approve a rejected order" });
      }

      await storage.updateJerseyRedemptionStatus(redemptionId, status);
      
      if (status === "rejected" && !redemption.refunded) {
        await storage.refundUserPoints(redemption.userId, redemption.pointsRedeemed);
        await storage.markRedemptionRefunded(redemptionId);
        await storage.createNotification({
          userId: redemption.userId,
          type: "redemption_rejected",
          message: "Order canceled because profile isn't eligible. Your points have been returned.",
        });
      } else if (status === "approved" && previousStatus === "pending") {
        await storage.createNotification({
          userId: redemption.userId,
          type: "redemption_approved",
          message: "Order confirmed, we will reach out soon.",
        });
      }
      
      res.json({ message: `Jersey redemption ${status} successfully` });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Referral endpoints
  app.get("/api/users/:id/referrals", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const referrals = await storage.getReferralsByReferrerId(userId);
      res.json(referrals);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/users/:id/referral-status", async (req, res) => {
    try {
      const userId = parseInt(req.params.id);
      
      if (!req.isAuthenticated() || req.user?.id !== userId) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const user = await storage.getUser(userId);
      const referral = await storage.getReferralByReferredUserId(userId);
      
      res.json({
        wasReferred: !!referral,
        hasPostedFirstPost: user?.hasPostedFirstPost || false,
        referral: referral || null
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Contact Us form submission
  app.post("/api/contact", async (req, res) => {
    try {
      const { name, mobileNumber, email, message } = req.body;

      if (!name || !mobileNumber || !email || !message) {
        return res.status(400).json({ error: "All fields are required" });
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.status(400).json({ error: "Invalid email address" });
      }

      if (!/^\d{10,15}$/.test(mobileNumber.replace(/\D/g, ''))) {
        return res.status(400).json({ error: "Invalid mobile number" });
      }

      const submission = await storage.createContactSubmission({
        name: name.trim(),
        mobileNumber: mobileNumber.trim(),
        email: email.trim().toLowerCase(),
        message: message.trim(),
      });

      res.json({ success: true, submission });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin - Get all contact submissions
  app.get("/api/admin/contact-submissions", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const submissions = await storage.getAllContactSubmissions();
      res.json(submissions);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/admin/contact-submissions/:id", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      await storage.deleteContactSubmission(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Shop Products API - Public endpoint for fetching active products
  app.get("/api/shop-products", async (req, res) => {
    try {
      const products = await storage.getActiveShopProducts();
      res.json(products);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Shop Products Admin API - CRUD operations
  app.get("/api/admin/shop-products", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const products = await storage.getAllShopProducts();
      res.json(products);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/shop-products", upload.single("image"), async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const { name, description, points, quantity, isPopular, isNew } = req.body;
      
      if (!name || !points) {
        return res.status(400).json({ error: "Name and points are required" });
      }

      const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;
      
      const product = await storage.createShopProduct({
        name,
        description: description || null,
        points: parseInt(points),
        quantity: parseInt(quantity) || 0,
        imageUrl,
        isPopular: isPopular === "true" || isPopular === true,
        isNew: isNew === "true" || isNew === true,
        isActive: true,
      });
      
      res.json(product);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/shop-products/:id", upload.single("image"), async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const productId = parseInt(req.params.id);
      const { name, description, points, quantity, isPopular, isNew, isActive } = req.body;
      
      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (points !== undefined) updateData.points = parseInt(points);
      if (quantity !== undefined) updateData.quantity = parseInt(quantity);
      if (isPopular !== undefined) updateData.isPopular = isPopular === "true" || isPopular === true;
      if (isNew !== undefined) updateData.isNew = isNew === "true" || isNew === true;
      if (isActive !== undefined) updateData.isActive = isActive === "true" || isActive === true;
      if (req.file) updateData.imageUrl = `/uploads/${req.file.filename}`;
      
      const product = await storage.updateShopProduct(productId, updateData);
      res.json(product);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/admin/shop-products/:id", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const productId = parseInt(req.params.id);
      await storage.deleteShopProduct(productId);
      res.json({ message: "Product deleted successfully" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Recent Winners route (public)
  app.get("/api/recent-winners", async (req, res) => {
    try {
      const winners = await storage.getRecentWinners(4);
      res.json(winners);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Point Settings routes (public GET, admin PUT)
  app.get("/api/point-settings", async (req, res) => {
    try {
      const settings = await storage.getPointSettings();
      res.json(settings);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/point-settings", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const { signupPoints, firstPostPoints, drillApprovalPoints, referralPoints, reactionPoints } = req.body;
      
      const updateData: any = {};
      if (signupPoints !== undefined) updateData.signupPoints = parseInt(signupPoints);
      if (firstPostPoints !== undefined) updateData.firstPostPoints = parseInt(firstPostPoints);
      if (drillApprovalPoints !== undefined) updateData.drillApprovalPoints = parseInt(drillApprovalPoints);
      if (referralPoints !== undefined) updateData.referralPoints = parseInt(referralPoints);
      if (reactionPoints !== undefined) updateData.reactionPoints = parseInt(reactionPoints);
      
      const settings = await storage.updatePointSettings(updateData);
      res.json(settings);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Home Settings routes (public GET, admin PUT)
  app.get("/api/home-settings", async (req, res) => {
    try {
      const settings = await storage.getHomeSettings();
      res.json(settings || {
        heroImageUrl: null,
        heroCtaText: "Start the Fun",
        referEarnImageUrl: null,
        earnPointsImageUrl: null,
        specialOfferHeading: "Special Offer",
        specialOfferSubheading: "Exclusive deals for our members",
        specialOfferImageUrl: null,
        shopImageUrl: null
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/home-settings", upload.fields([
    { name: 'heroImage', maxCount: 1 },
    { name: 'referEarnImage', maxCount: 1 },
    { name: 'earnPointsImage', maxCount: 1 },
    { name: 'specialOfferImage', maxCount: 1 },
    { name: 'shopImage', maxCount: 1 }
  ]), async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const files = req.files as { [fieldname: string]: Express.Multer.File[] };
      const { heroCtaText, specialOfferHeading, specialOfferSubheading } = req.body;
      
      // Get current settings to delete old images when replacing
      const currentSettings = await storage.getHomeSettings();
      
      const updateData: any = {};
      if (heroCtaText !== undefined) updateData.heroCtaText = heroCtaText;
      if (specialOfferHeading !== undefined) updateData.specialOfferHeading = specialOfferHeading;
      if (specialOfferSubheading !== undefined) updateData.specialOfferSubheading = specialOfferSubheading;
      
      // Helper function to delete old image file
      const deleteOldImage = async (oldUrl: string | null) => {
        if (oldUrl && oldUrl.startsWith('/uploads/')) {
          const oldPath = path.join(process.cwd(), oldUrl);
          try {
            await unlink(oldPath);
          } catch (err) {
            // Ignore errors if file doesn't exist
          }
        }
      };
      
      if (files.heroImage && files.heroImage[0]) {
        await deleteOldImage(currentSettings?.heroImageUrl || null);
        updateData.heroImageUrl = `/uploads/${files.heroImage[0].filename}`;
      }
      if (files.referEarnImage && files.referEarnImage[0]) {
        await deleteOldImage(currentSettings?.referEarnImageUrl || null);
        updateData.referEarnImageUrl = `/uploads/${files.referEarnImage[0].filename}`;
      }
      if (files.earnPointsImage && files.earnPointsImage[0]) {
        await deleteOldImage(currentSettings?.earnPointsImageUrl || null);
        updateData.earnPointsImageUrl = `/uploads/${files.earnPointsImage[0].filename}`;
      }
      if (files.specialOfferImage && files.specialOfferImage[0]) {
        await deleteOldImage(currentSettings?.specialOfferImageUrl || null);
        updateData.specialOfferImageUrl = `/uploads/${files.specialOfferImage[0].filename}`;
      }
      if (files.shopImage && files.shopImage[0]) {
        await deleteOldImage(currentSettings?.shopImageUrl || null);
        updateData.shopImageUrl = `/uploads/${files.shopImage[0].filename}`;
      }
      
      const settings = await storage.upsertHomeSettings(updateData);
      res.json(settings);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Carousel Banner routes - Public endpoint for active banners
  app.get("/api/carousel-banners", async (req, res) => {
    try {
      const banners = await storage.getActiveCarouselBanners();
      res.json(banners);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin - Get all carousel banners
  app.get("/api/admin/carousel-banners", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const banners = await storage.getAllCarouselBanners();
      res.json(banners);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin - Create carousel banner
  app.post("/api/admin/carousel-banners", upload.single('image'), async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      if (!req.file) {
        return res.status(400).json({ error: "Image is required" });
      }

      const { description, displayOrder, isActive } = req.body;
      const banner = await storage.createCarouselBanner({
        imageUrl: `/uploads/${req.file.filename}`,
        description: description || "",
        displayOrder: parseInt(displayOrder) || 0,
        isActive: isActive === undefined ? true : (isActive === 'true' || isActive === true)
      });
      res.json(banner);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin - Update carousel banner
  app.put("/api/admin/carousel-banners/:id", upload.single('image'), async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const existingBanner = await storage.getCarouselBanner(id);
      if (!existingBanner) {
        return res.status(404).json({ error: "Banner not found" });
      }

      const { description, displayOrder, isActive } = req.body;
      const updateData: any = {};
      
      if (description !== undefined) updateData.description = description;
      if (displayOrder !== undefined && displayOrder !== '') updateData.displayOrder = parseInt(displayOrder) || 0;
      if (isActive !== undefined) updateData.isActive = isActive === 'true' || isActive === true;
      
      if (req.file) {
        // Delete old image file
        if (existingBanner.imageUrl && existingBanner.imageUrl.startsWith('/uploads/')) {
          const oldPath = path.join(process.cwd(), existingBanner.imageUrl.slice(1)); // Remove leading slash
          try {
            await unlink(oldPath);
          } catch (err) {
            // Ignore errors if file doesn't exist
          }
        }
        updateData.imageUrl = `/uploads/${req.file.filename}`;
      }
      
      const banner = await storage.updateCarouselBanner(id, updateData);
      res.json(banner);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin - Delete carousel banner
  app.delete("/api/admin/carousel-banners/:id", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const id = parseInt(req.params.id);
      const banner = await storage.getCarouselBanner(id);
      
      if (banner && banner.imageUrl && banner.imageUrl.startsWith('/uploads/')) {
        const imagePath = path.join(process.cwd(), banner.imageUrl.slice(1)); // Remove leading slash
        try {
          await unlink(imagePath);
        } catch (err) {
          // Ignore errors if file doesn't exist
        }
      }
      
      await storage.deleteCarouselBanner(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Username availability check for profile updates
  app.post("/api/check-username-availability", async (req, res) => {
    try {
      const { username, currentUserId } = req.body;
      
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const result = await storage.checkUsernameAvailabilityForUpdate(username, currentUserId);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Search users endpoint
  app.get("/api/users/search", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const query = req.query.q as string;
      if (!query || query.trim().length < 1) {
        return res.json([]);
      }

      const users = await storage.searchUsers(query.trim(), req.user!.id);
      res.json(users);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Notification routes
  app.get("/api/notifications", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const notifications = await storage.getUserNotifications(req.user!.id);
      res.json(notifications);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/notifications/unread-count", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const count = await storage.getUnreadNotificationCount(req.user!.id);
      res.json({ count });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/notifications/:id/read", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const notificationId = parseInt(req.params.id);
      await storage.markNotificationAsRead(notificationId);
      res.json({ message: "Notification marked as read" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Mark all notifications as seen (seen != read)
  app.patch("/api/notifications/mark-all-seen", async (req, res) => {
    try {
      if (!req.isAuthenticated()) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      await storage.markAllNotificationsAsSeen(req.user!.id);
      res.json({ message: "All notifications marked as seen" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Drill routes
  app.get("/api/sports", async (req, res) => {
    try {
      const sports = ["Cricket", "Football", "Hockey", "Badminton", "Kabaddi", "Athletics", "Tennis"];
      res.json(sports);
    } catch (error) {
      res.status(500).json({ message: "Failed to get sports list" });
    }
  });

  app.get("/api/drills/:sport", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const { sport } = req.params;
      const userDrills = await storage.getUserDrillsForSport(req.user.id, sport);
      res.json(userDrills);
    } catch (error) {
      res.status(500).json({ message: "Failed to get drills" });
    }
  });

  app.post("/api/drills/:drillId/upload", upload.single('video'), async (req, res) => {
    try {
      console.log("Drill upload request received:", {
        drillId: req.params.drillId,
        hasFile: !!req.file,
        hasUser: !!req.user,
        fileInfo: req.file ? {
          filename: req.file.filename,
          originalname: req.file.originalname,
          mimetype: req.file.mimetype,
          size: req.file.size
        } : null
      });

      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (!req.file) {
        console.log("No file in request. Request body:", req.body);
        console.log("Request headers:", req.headers);
        return res.status(400).json({ message: "No video file provided" });
      }

      const drillId = parseInt(req.params.drillId);
      if (isNaN(drillId)) {
        return res.status(400).json({ message: "Invalid drill ID" });
      }

      const videoUrl = `/uploads/${req.file.filename}`;

      const userDrill = await storage.uploadDrillVideo(req.user.id, drillId, videoUrl);
      console.log("Upload successful:", userDrill);
      res.json(userDrill);
    } catch (error: any) {
      console.error("Upload error:", error);
      res.status(500).json({ message: error.message || "Failed to upload video" });
    }
  });

  app.post("/api/drills/:drillId/submit", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const drillId = parseInt(req.params.drillId);
      if (isNaN(drillId)) {
        return res.status(400).json({ message: "Invalid drill ID" });
      }

      await storage.submitDrill(req.user.id, drillId);
      res.json({ success: true });
    } catch (error: any) {
      console.error("Submit error:", error);
      res.status(500).json({ message: error.message || "Failed to submit drill" });
    }
  });

  // Admin drill routes
  app.get("/api/admin/drills", async (req, res) => {
    try {
      if (!isAdminAuthenticated(req)) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const { sport, status, username } = req.query;
      const filters = {
        sport: sport as string,
        status: status as string,
        username: username as string
      };

      const drills = await storage.getAllUserDrillsForAdmin(filters);
      res.json(drills);
    } catch (error) {
      res.status(500).json({ message: "Failed to get admin drills" });
    }
  });

  app.post("/api/admin/drills/:userDrillId/approve", async (req, res) => {
    try {
      if (!isAdminAuthenticated(req)) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const userDrillId = parseInt(req.params.userDrillId);
      await storage.approveDrill(userDrillId, 1); // Using hardcoded admin ID for now
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to approve drill" });
    }
  });

  app.post("/api/admin/drills/:userDrillId/reject", async (req, res) => {
    try {
      if (!isAdminAuthenticated(req)) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const userDrillId = parseInt(req.params.userDrillId);
      await storage.rejectDrill(userDrillId, 1); // Using hardcoded admin ID for now
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to reject drill" });
    }
  });

  // Message routes
  app.get("/api/conversations", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const conversations = await storage.getUserConversations(req.user.id);
      res.json(conversations);
    } catch (error) {
      console.error("Failed to get conversations:", error);
      res.status(500).json({ message: "Failed to get conversations" });
    }
  });

  app.get("/api/conversations/:conversationId/messages", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const conversationId = parseInt(req.params.conversationId);
      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      const messages = await storage.getConversationMessages(conversationId);
      res.json(messages);
    } catch (error) {
      console.error("Failed to get messages:", error);
      res.status(500).json({ message: "Failed to get messages" });
    }
  });

  app.post("/api/conversations/:userId", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const otherUserId = parseInt(req.params.userId);
      if (isNaN(otherUserId)) {
        return res.status(400).json({ message: "Invalid user ID" });
      }

      const conversation = await storage.getOrCreateConversation(req.user.id, otherUserId);
      res.json(conversation);
    } catch (error) {
      console.error("Failed to create conversation:", error);
      res.status(500).json({ message: "Failed to create conversation" });
    }
  });

  app.post("/api/conversations/:conversationId/messages", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const conversationId = parseInt(req.params.conversationId);
      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      const { content } = req.body;
      if (!content || content.trim() === '') {
        return res.status(400).json({ message: "Message content is required" });
      }

      const message = await storage.createMessage({
        conversationId,
        senderId: req.user.id,
        content: content.trim()
      });

      // Update user's last active timestamp and clear retention logs
      await storage.updateUserLastActive(req.user.id);
      await storage.clearUserRetentionLogs(req.user.id);

      res.json(message);
    } catch (error) {
      console.error("Failed to send message:", error);
      res.status(500).json({ message: "Failed to send message" });
    }
  });

  app.delete("/api/conversations/:conversationId", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const conversationId = parseInt(req.params.conversationId);
      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      await storage.deleteConversation(conversationId, req.user.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete conversation:", error);
      res.status(500).json({ message: "Failed to delete conversation" });
    }
  });

  app.patch("/api/conversations/:conversationId/read", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const conversationId = parseInt(req.params.conversationId);
      if (isNaN(conversationId)) {
        return res.status(400).json({ message: "Invalid conversation ID" });
      }

      await storage.markMessagesAsRead(conversationId, req.user.id);
      await storage.markConversationAsRead(conversationId, req.user.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to mark messages as read:", error);
      res.status(500).json({ message: "Failed to mark messages as read" });
    }
  });

  // Get unread conversations count
  app.get("/api/conversations/unread-count", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const unreadCount = await storage.getUnreadConversationsCount(req.user.id);
      res.json({ count: unreadCount });
    } catch (error) {
      console.error("Failed to get unread conversations count:", error);
      res.status(500).json({ message: "Failed to get unread conversations count" });
    }
  });

  // Search users for messaging
  app.get("/api/users/search", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const query = req.query.q as string;
      if (!query) {
        return res.json([]);
      }

      const users = await storage.searchUsers(query, req.user.id);
      res.json(users);
    } catch (error) {
      console.error("Failed to search users:", error);
      res.status(500).json({ message: "Failed to search users" });
    }
  });

  // Tryout routes
  app.get("/api/tryouts", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      const tryouts = await storage.getAllTryouts();
      res.json(tryouts);
    } catch (error) {
      console.error("Failed to get tryouts:", error);
      res.status(500).json({ message: "Failed to get tryouts" });
    }
  });

  app.post("/api/tryouts", async (req, res) => {
    try {
      if (!isAdminAuthenticated(req)) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const tryoutData = req.body;
      const tryout = await storage.createTryout(tryoutData);
      res.json(tryout);
    } catch (error) {
      console.error("Failed to create tryout:", error);
      res.status(500).json({ message: "Failed to create tryout" });
    }
  });

  app.delete("/api/tryouts/:tryoutId", async (req, res) => {
    try {
      if (!isAdminAuthenticated(req)) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const tryoutId = parseInt(req.params.tryoutId);
      if (isNaN(tryoutId)) {
        return res.status(400).json({ message: "Invalid tryout ID" });
      }

      await storage.deleteTryout(tryoutId);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to delete tryout:", error);
      res.status(500).json({ message: "Failed to delete tryout" });
    }
  });

  app.post("/api/tryouts/:tryoutId/apply", upload.single('video'), async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (!req.file) {
        return res.status(400).json({ message: "Video file is required" });
      }

      const tryoutId = parseInt(req.params.tryoutId);
      if (isNaN(tryoutId)) {
        return res.status(400).json({ message: "Invalid tryout ID" });
      }

      const { fullName, contactNumber, email } = req.body;
      
      if (!fullName || !contactNumber || !email) {
        return res.status(400).json({ message: "All fields are required" });
      }

      const videoUrl = `/uploads/${req.file.filename}`;

      const application = await storage.createTryoutApplication({
        userId: req.user.id,
        tryoutId,
        fullName,
        contactNumber,
        email,
        videoUrl,
        status: "under_review"
      });

      res.json(application);
    } catch (error) {
      console.error("Failed to apply for tryout:", error);
      res.status(500).json({ message: "Failed to apply for tryout" });
    }
  });

  app.get("/api/user/tryout-applications", async (req, res) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      const applications = await storage.getUserTryoutApplications(req.user.id);
      res.json(applications);
    } catch (error) {
      console.error("Failed to get user applications:", error);
      res.status(500).json({ message: "Failed to get user applications" });
    }
  });

  // Admin tryout routes
  app.get("/api/admin/tryout-applications", async (req, res) => {
    try {
      if (!isAdminAuthenticated(req)) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const { status } = req.query;
      const applications = await storage.getAllTryoutApplications(status as string);
      res.json(applications);
    } catch (error) {
      console.error("Failed to get tryout applications:", error);
      res.status(500).json({ message: "Failed to get tryout applications" });
    }
  });

  app.patch("/api/admin/tryout-applications/:applicationId/status", async (req, res) => {
    try {
      if (!isAdminAuthenticated(req)) {
        return res.status(401).json({ message: "Admin access required" });
      }

      const applicationId = parseInt(req.params.applicationId);
      if (isNaN(applicationId)) {
        return res.status(400).json({ message: "Invalid application ID" });
      }

      const { status } = req.body;
      if (!["approved", "rejected"].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      await storage.updateTryoutApplicationStatus(applicationId, status);
      res.json({ success: true });
    } catch (error) {
      console.error("Failed to update application status:", error);
      res.status(500).json({ message: "Failed to update application status" });
    }
  });

  // Simple translation function for Hindi
  const translateToHindi = (text: string): string => {
    if (!text) return text;
    
    const translations: Record<string, string> = {
      'cricket': 'क्रिकेट',
      'football': 'फुटबॉल',
      'soccer': 'फुटबॉल',
      'basketball': 'बास्केटबॉल',
      'tennis': 'टेनिस',
      'badminton': 'बैडमिंटन',
      'hockey': 'हॉकी',
      'kabaddi': 'कबड्डी',
      'athletics': 'एथलेटिक्स',
      'wrestling': 'कुश्ती',
      'boxing': 'बॉक्सिंग',
      'chess': 'शतरंज',
      'team': 'टीम',
      'teams': 'टीमों',
      'player': 'खिलाड़ी',
      'players': 'खिलाड़ियों',
      'match': 'मैच',
      'matches': 'मैचों',
      'game': 'खेल',
      'games': 'खेलों',
      'tournament': 'टूर्नामेंट',
      'championship': 'चैंपियनशिप',
      'series': 'श्रृंखला',
      'season': 'सीज़न',
      'league': 'लीग',
      'indian': 'भारतीय',
      'india': 'भारत',
      'world': 'विश्व',
      'international': 'अंतर्राष्ट्रीय',
      'national': 'राष्ट्रीय',
      'victory': 'जीत',
      'win': 'जीत',
      'wins': 'जीत',
      'won': 'जीता',
      'defeat': 'हार',
      'lost': 'हारा',
      'final': 'फाइनल',
      'semi-final': 'सेमी-फाइनल',
      'training': 'प्रशिक्षण',
      'coach': 'कोच',
      'captain': 'कप्तान',
      'debut': 'पदार्पण',
      'record': 'रिकॉर्ड',
      'score': 'स्कोर',
      'performance': 'प्रदर्शन',
      'medal': 'पदक',
      'gold': 'स्वर्ण',
      'silver': 'रजत',
      'bronze': 'कांस्य',
      'champion': 'चैंपियन',
      'competition': 'प्रतियोगिता',
      'stadium': 'स्टेडियम',
      'ground': 'मैदान',
      'field': 'मैदान',
      'olympics': 'ओलंपिक',
      'commonwealth': 'राष्ट्रमंडल',
      'asian games': 'एशियाई खेल',
      'world cup': 'विश्व कप',
      'ipl': 'आईपीएल',
      'isl': 'आईएसएल',
      'pro kabaddi': 'प्रो कबड्डी',
      'pv sindhu': 'पीवी सिंधु',
      'virat kohli': 'विराट कोहली',
      'ms dhoni': 'एमएस धोनी',
      'rohit sharma': 'रोहित शर्मा',
      'mary kom': 'मैरी कॉम',
      'sania mirza': 'सानिया मिर्जा',
      'abhinav bindra': 'अभिनव बिंद्रा',
      'bcci': 'बीसीसीआई',
      'aiff': 'एआईएफएफ',
      'hockey india': 'हॉकी इंडिया',
      'badminton association': 'बैडमिंटन संघ',
      'wrestling federation': 'कुश्ती महासंघ'
    };

    let translatedText = text;
    
    // Replace common sports terms (case insensitive)
    Object.entries(translations).forEach(([en, hi]) => {
      const regex = new RegExp(`\\b${en}\\b`, 'gi');
      translatedText = translatedText.replace(regex, hi);
    });
    
    return translatedText;
  };

  // Sports News API endpoint
  app.get("/api/sports-news", async (req, res) => {
    try {
      const newsApiKey = process.env.NEWS_API_KEY;
      
      if (!newsApiKey) {
        return res.status(500).json({ message: "News API key not configured" });
      }

      // Get pagination parameters
      const page = parseInt(req.query.page as string) || 1;
      const pageSize = 12;

      // Get current date for fresh news filtering  
      const today = new Date();
      const daysBack = page === 1 ? 1 : Math.min(page * 2, 30); // Gradually go further back
      const fromDate = new Date(today);
      fromDate.setDate(fromDate.getDate() - daysBack);
      const fromDateString = fromDate.toISOString().split('T')[0];

      // Fetch global sports news with priority for Indian sports content
      const promises = [
        // High-priority Indian sports content
        fetch(
          `https://newsapi.org/v2/everything?q=(India+OR+Indian)+AND+(cricket+OR+chess+OR+kabaddi+OR+hockey+OR+wrestling+OR+badminton+OR+athletics)&language=en&sortBy=publishedAt&from=${fromDateString}&page=${page}&pageSize=6&apiKey=${newsApiKey}`,
          { headers: { 'User-Agent': 'SportsApp/1.0' } }
        ),
        // Global sports headlines with mixed coverage
        fetch(
          `https://newsapi.org/v2/top-headlines?category=sports&language=en&page=${page}&pageSize=8&apiKey=${newsApiKey}`,
          { headers: { 'User-Agent': 'SportsApp/1.0' } }
        ),
        // Indian sports headlines (country-specific)
        fetch(
          `https://newsapi.org/v2/top-headlines?country=in&category=sports&page=${page}&pageSize=5&apiKey=${newsApiKey}`,
          { headers: { 'User-Agent': 'SportsApp/1.0' } }
        ),
        // Global sports with trending keywords
        fetch(
          `https://newsapi.org/v2/everything?q=football+OR+soccer+OR+basketball+OR+tennis+OR+golf+OR+Olympics+OR+championship+OR+tournament&language=en&sortBy=popularity&from=${fromDateString}&page=${Math.ceil(page/2)}&pageSize=8&apiKey=${newsApiKey}`,
          { headers: { 'User-Agent': 'SportsApp/1.0' } }
        ),
        // Specific Indian sports leagues and tournaments
        fetch(
          `https://newsapi.org/v2/everything?q=IPL+OR+ISL+OR+PKL+OR+BCCI+OR+"Indian+Premier+League"+OR+"Pro+Kabaddi"+OR+"Indian+chess"&language=en&sortBy=publishedAt&from=${fromDateString}&page=${page}&pageSize=5&apiKey=${newsApiKey}`,
          { headers: { 'User-Agent': 'SportsApp/1.0' } }
        )
      ];

      const responses = await Promise.allSettled(promises);
      let allArticles: any[] = [];

      // Process successful responses
      for (const response of responses) {
        if (response.status === 'fulfilled' && response.value.ok) {
          const data = await response.value.json();
          if (data.articles) {
            allArticles = allArticles.concat(data.articles);
          }
        }
      }

      // Remove duplicates based on title
      const uniqueArticles = allArticles.filter((article, index, self) => 
        index === self.findIndex(a => a.title === article.title)
      );

      // Enhanced sports keywords including global and Indian sports
      const sportsKeywords = [
        'cricket', 'football', 'soccer', 'hockey', 'badminton', 'kabaddi', 'wrestling', 'boxing', 
        'tennis', 'athletics', 'track', 'field', 'swimming', 'basketball', 'volleyball', 'golf',
        'chess', 'formula 1', 'f1', 'nfl', 'nba', 'mlb', 'premier league', 'la liga', 'champions league',
        'ipl', 'isl', 'pkl', 'bcci', 'aiff', 'sai', 'olympics', 'commonwealth', 'asian games', 'fifa',
        'match', 'tournament', 'championship', 'league', 'team', 'player', 'coach', 'stadium',
        'sports', 'game', 'score', 'win', 'victory', 'defeat', 'final', 'semifinal', 'trophy',
        'world cup', 'super bowl', 'playoff', 'qualifier', 'medal', 'record', 'mvp', 'captain'
      ];

      // Priority scoring for Indian sports content
      const getRelevanceScore = (article: any) => {
        const titleLower = (article.title || '').toLowerCase();
        const descLower = (article.description || '').toLowerCase();
        let score = 0;

        // High priority for Indian sports
        const indianKeywords = ['india', 'indian', 'cricket', 'chess', 'kabaddi', 'ipl', 'bcci', 'pkl'];
        const indianScore = indianKeywords.filter(keyword => 
          titleLower.includes(keyword) || descLower.includes(keyword)
        ).length;
        score += indianScore * 3; // 3x multiplier for Indian content

        // Medium priority for global major sports
        const majorSports = ['football', 'soccer', 'tennis', 'basketball', 'olympics', 'fifa', 'nfl', 'nba'];
        const majorScore = majorSports.filter(keyword => 
          titleLower.includes(keyword) || descLower.includes(keyword)
        ).length;
        score += majorScore * 2; // 2x multiplier for major sports

        // Base score for general sports content
        const generalScore = sportsKeywords.filter(keyword => 
          titleLower.includes(keyword) || descLower.includes(keyword)
        ).length;
        score += generalScore;

        return score;
      };

      const filteredArticles = uniqueArticles
        .filter((article: any) => {
          const titleLower = (article.title || '').toLowerCase();
          const descLower = (article.description || '').toLowerCase();
          
          // Check if article contains sports keywords
          const isSportsRelated = sportsKeywords.some(keyword => 
            titleLower.includes(keyword) || descLower.includes(keyword)
          );
          
          return article.title && 
                 article.description && 
                 article.title !== "[Removed]" &&
                 article.description !== "[Removed]" &&
                 article.urlToImage &&
                 isSportsRelated;
        })
        .map((article: any) => ({
          ...article,
          titleHi: translateToHindi(article.title),
          descriptionHi: translateToHindi(article.description),
          relevanceScore: getRelevanceScore(article)
        }))
        .sort((a: any, b: any) => {
          // Sort by relevance first, then by recency
          if (b.relevanceScore !== a.relevanceScore) {
            return b.relevanceScore - a.relevanceScore;
          }
          return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
        })
        .slice(0, pageSize);

      res.json({
        articles: filteredArticles,
        totalResults: filteredArticles.length,
        page: page,
        hasMore: filteredArticles.length === pageSize
      });
    } catch (error) {
      console.error("Error fetching Indian sports news:", error);
      res.status(500).json({ message: "Failed to fetch Indian sports news" });
    }
  });

  // Initialize OpenAI
  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
  });

  // AI Chat endpoint
  app.post("/api/ai-chat", async (req, res) => {
    let message = '';
    try {
      const messageFromBody = req.body.message;
      
      if (!messageFromBody || typeof messageFromBody !== 'string') {
        return res.status(400).json({ error: 'Message is required' });
      }

      message = messageFromBody;
      const userMessage = message.toLowerCase().trim();

      // Handle basic greetings locally
      const greetings = ['hi', 'hello', 'hey', 'hii', 'helo', 'hai'];
      if (greetings.some(greeting => userMessage === greeting || userMessage.startsWith(greeting + ' ') || userMessage.startsWith(greeting + ','))) {
        return res.json({ 
          reply: "Hey! How can I help you? Please ask me anything related to sports or SportsApp features!" 
        });
      }

      // Handle SportsApp features questions locally
      if (userMessage.includes('feature') && (userMessage.includes('sportsapp') || userMessage.includes('app'))) {
        return res.json({ 
          reply: "SportsApp has amazing features! You can:\n\n🏏 Post updates, photos, and videos in the Feed\n🎯 Upload and practice sports drills\n💬 Chat with other sports enthusiasts\n🏆 Participate in tryouts and competitions\n📰 Read the latest sports news\n🏅 Earn and redeem points for rewards\n👤 Create your sports profile and connect with others\n\nWhat would you like to know more about?" 
        });
      }

      // For complex sports questions, try OpenAI API
      // System prompt to ensure sports/SportsApp related responses only
      const systemPrompt = `You are an AI assistant for a website called SportsApp. Only answer questions that are related to sports (such as rules, players, matches, techniques, training, news, or general sports knowledge) or questions related to the features and usage of the SportsApp platform (like creating posts, profiles, tryouts, drills, messaging, etc.). 

If the user asks anything unrelated to sports or SportsApp, politely reply: "Please ask a question related to sports or SportsApp."

Be helpful, friendly, and concise. Keep responses under 200 words when possible.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o", // the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: message }
        ],
        max_tokens: 300,
        temperature: 0.7,
      });

      const aiReply = response.choices[0].message.content || "Sorry, I couldn't generate a response.";
      
      res.json({ reply: aiReply });
    } catch (error: any) {
      console.error('AI Chat error:', error);
      
      // Provide helpful local responses when OpenAI is unavailable
      const userMessage = (message || '').toLowerCase().trim();
      
      // Handle sports-related questions locally when API is down
      if (userMessage.includes('cricket')) {
        return res.json({ 
          reply: "Cricket is a fantastic sport! On SportsApp, you can find cricket drills, connect with other cricket enthusiasts, share your cricket moments, and stay updated with the latest cricket news in our community!" 
        });
      }
      
      if (userMessage.includes('football') || userMessage.includes('soccer')) {
        return res.json({ 
          reply: "Football is the world's most popular sport! On SportsApp, you can share your football moments, find training drills, connect with other players, and stay updated with the latest football news. Check out our Drills section for football-specific training exercises!" 
        });
      }
      
      if (userMessage.includes('basketball')) {
        return res.json({ 
          reply: "Basketball is an exciting sport! SportsApp lets you share your basketball highlights, find training drills, connect with other players, and participate in basketball discussions. Visit our Feed to see what other basketball enthusiasts are sharing!" 
        });
      }
      
      if (userMessage.includes('tryout') || userMessage.includes('apply') || userMessage.includes('competition')) {
        return res.json({ 
          reply: "Great question! You can apply for tryouts in SportsApp by going to the Tryouts section. Upload your sports videos, fill out your application, and showcase your skills! Our admin team reviews all applications and you'll get notified about your status. Good luck with your tryout application!" 
        });
      }
      
      if (userMessage.includes('drill') || userMessage.includes('training') || userMessage.includes('practice')) {
        return res.json({ 
          reply: "SportsApp has an amazing drill system! You can upload your own training videos, practice existing drills from other athletes, and earn points for approved submissions. We support 7 different sports categories. Visit the Drills section to start improving your skills!" 
        });
      }
      
      if (userMessage.includes('message') || userMessage.includes('chat') || userMessage.includes('talk')) {
        return res.json({ 
          reply: "Stay connected with SportsApp's real-time messaging! You can chat with other athletes, share tips, and build your sports network. Click the message icon in the top navigation to start conversations with fellow sports enthusiasts!" 
        });
      }
      
      if (userMessage.includes('news') || userMessage.includes('updates') || userMessage.includes('latest')) {
        return res.json({ 
          reply: "Stay updated with the latest sports news on SportsApp! Our news section covers global sports with special focus on Indian sports. Get real-time updates, match results, and breaking sports stories all in one place!" 
        });
      }
      
      if (userMessage.includes('coach') || userMessage.includes('analysis') || userMessage.includes('technique')) {
        return res.json({ 
          reply: "Looking to improve your sports techniques? SportsApp has a great drill system where you can practice and upload your training videos. Connect with other athletes, share tips, and improve together!" 
        });
      }
      
      if (userMessage.includes('points') || userMessage.includes('reward') || userMessage.includes('redeem')) {
        return res.json({ 
          reply: "Earn points on SportsApp by posting content, uploading approved drills, and engaging with the community! You can redeem your points for rewards through our redemption system. Check your profile to see your current points balance!" 
        });
      }
      
      if (userMessage.includes('sport') || userMessage.includes('game') || userMessage.includes('play')) {
        return res.json({ 
          reply: "Sports are amazing! SportsApp is your ultimate sports companion where you can share your sports journey, learn new techniques through our drill system, chat with fellow athletes, and stay updated with sports news. What sport are you passionate about?" 
        });
      }
      
      // Handle non-sports questions with a polite redirect
      if (!userMessage.includes('sport') && !userMessage.includes('game') && 
          !userMessage.includes('cricket') && !userMessage.includes('football') && 
          !userMessage.includes('basketball') && !userMessage.includes('feature') && 
          !userMessage.includes('app') && !userMessage.includes('drill') && 
          !userMessage.includes('coach') && !userMessage.includes('news') && 
          !userMessage.includes('tryout') && !userMessage.includes('message') && 
          !userMessage.includes('chat') && !userMessage.includes('post') &&
          !userMessage.includes('apply') && !userMessage.includes('competition') &&
          !userMessage.includes('training') && !userMessage.includes('practice') &&
          !userMessage.includes('talk') && !userMessage.includes('updates') &&
          !userMessage.includes('latest') && !userMessage.includes('analysis') &&
          !userMessage.includes('technique') && !userMessage.includes('points') &&
          !userMessage.includes('reward') && !userMessage.includes('redeem') &&
          !userMessage.includes('play')) {
        return res.json({ 
          reply: "Please ask a question related to sports or SportsApp features. I'm here to help with anything about sports, training, or using SportsApp!" 
        });
      }
      
      // Generic fallback for sports-related questions when OpenAI is unavailable
      return res.json({ 
        reply: "I'm having trouble accessing advanced AI features right now, but I can still help! SportsApp offers many great features like posting updates, practicing drills, sports news, messaging, and more. What would you like to explore?" 
      });
    }
  });

  // =====================================================
  // Retention Email Management API Routes
  // =====================================================
  
  // Get retention email settings
  app.get("/api/admin/retention/settings", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      let settings = await storage.getRetentionEmailSettings();
      
      // Create default settings if none exist
      if (!settings) {
        settings = await storage.upsertRetentionEmailSettings({
          isEnabled: false,
          tier1Days: 2,
          tier2Days: 5,
          tier3Days: 10,
          tier1Subject: "We miss you on SportsApp!",
          tier1Body: "It's been a while! Come back and check new content from athletes.",
          tier2Subject: "Your SportsApp feed is waiting for you!",
          tier2Body: "A lot has happened in 5 days. Jump back in and see what's new!",
          tier3Subject: "Special offer just for you!",
          tier3Body: "Redeem your points now and unlock double rewards. Limited-time comeback offer!",
        });
      }
      
      res.json(settings);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Update retention email settings
  app.put("/api/admin/retention/settings", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const {
        isEnabled,
        tier1Days,
        tier2Days,
        tier3Days,
        tier1Subject,
        tier1Body,
        tier2Subject,
        tier2Body,
        tier3Subject,
        tier3Body,
      } = req.body;

      const settings = await storage.upsertRetentionEmailSettings({
        isEnabled,
        tier1Days: tier1Days ? parseInt(tier1Days) : undefined,
        tier2Days: tier2Days ? parseInt(tier2Days) : undefined,
        tier3Days: tier3Days ? parseInt(tier3Days) : undefined,
        tier1Subject,
        tier1Body,
        tier2Subject,
        tier2Body,
        tier3Subject,
        tier3Body,
      });

      res.json(settings);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get retention email logs
  app.get("/api/admin/retention/logs", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const limit = parseInt(req.query.limit as string) || 100;
      const logs = await storage.getRetentionEmailLogs(limit);
      res.json(logs);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Manually trigger retention emails (for testing)
  app.post("/api/admin/retention/trigger", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const result = await triggerRetentionEmails();
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Send a test email to verify configuration
  app.post("/api/admin/retention/test-email", async (req, res) => {
    if (!isAdminAuthenticated(req)) {
      return res.status(401).json({ error: "Admin authentication required" });
    }

    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: "Email address is required" });
      }
      
      const result = await sendTestEmail(email);
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
