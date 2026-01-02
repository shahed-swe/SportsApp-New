# SportsApp Environment Variables & API Keys Setup Guide

## 🔑 **Required Environment Variables**

Your SportsApp requires these environment variables to function properly:

### **Current Status:**
✅ **DATABASE_URL** - Already configured  
✅ **NEWS_API_KEY** - Already configured  
✅ **SESSION_SECRET** - Already configured  

## 🚀 **API Keys Setup Instructions**

### **1. News API Key (Already Configured)**
```
Service: NewsAPI.org
Purpose: Global sports news with Indian sports priority
Status: ✅ Already working
```

### **2. Database Configuration (Already Configured)**
```
Service: PostgreSQL Database
Purpose: All app data storage
Status: ✅ Already working with 16 tables and 35 pre-loaded drills
```

## 📋 **Complete Environment Variables List**

### **Required for Full Functionality:**
```env
# Database (✅ Already Set)
DATABASE_URL=postgresql://username:password@host:port/database

# Sports News (✅ Already Set)  
NEWS_API_KEY=your_news_api_key

# Session Security (✅ Already Set)
SESSION_SECRET=your_session_secret

# Application Environment
NODE_ENV=production
PORT=5000
```

### **Optional Environment Variables:**
```env
# File Upload Configuration
MAX_FILE_SIZE=52428800  # 50MB limit
UPLOAD_DIR=./uploads

# Session Configuration  
SESSION_MAX_AGE=86400000  # 24 hours
SESSION_SECURE=true       # Enable in production

# CORS Configuration
CORS_ORIGIN=https://yourdomain.com
```

## 🎯 **Feature Impact**

### **With Current Setup:**
✅ **All Features Working:**
- User authentication and profiles
- Social media feed with posts and comments
- Real-time messaging system
- Sports drill management (35 pre-loaded drills)
- Tryout application system
- Sports news (global coverage with Indian priority)
- Admin panel with complete management
- Points and redemption system

## 💰 **API Cost Breakdown**

### **NewsAPI (Already Working)**
- **Free Tier:** 1,000 requests/month
- **Cost:** Free for development, $449/month for production
- **Current Usage:** Fetches sports news every hour

## 🔧 **Setup Instructions**

### **For Development:**
1. Copy `.env.example` to `.env`
2. Fill in your API keys
3. Test with development database

### **For Production:**
1. Set environment variables in your hosting platform
2. Use production database URL
3. Enable secure session settings
4. Set proper CORS origin

### **Testing Your Setup:**
```bash
# Test database connection
npm run db:push

# Test sports news
curl http://localhost:5000/api/news
```

## 🛡 **Security Best Practices**

### **Environment Variable Security:**
- Never commit `.env` files to version control
- Use different API keys for development and production
- Rotate API keys regularly
- Monitor API usage and costs

### **Database Security:**
- Use SSL/TLS for database connections
- Implement connection pooling
- Regular backups and monitoring

## 📞 **Getting Help**

### **NewsAPI Issues:**
- Documentation: https://newsapi.org/docs
- Account: https://newsapi.org/account
- Status: https://status.newsapi.org/

### **Database Issues:**
- Check connection string format
- Verify database exists and is accessible
- Ensure proper permissions are set

## 🚀 **Quick Start Commands**

```bash
# 1. Start the application
npm run dev

# 2. View the app
# Go to http://localhost:5000
```

Your SportsApp is fully ready with all features working!
