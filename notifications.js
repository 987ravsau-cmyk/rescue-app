import express from "express";
import jwt from "jsonwebtoken";
import { body, validationResult, param } from "express-validator";
import sanitizeHtml from "sanitize-html";
import Logger from "../src/utils/logger.js";
import { AuthenticationError } from "../src/middleware/errorHandler.js";

const router = express.Router();

// Create logger for notifications routes
const notificationsLogger = new Logger('notifications');

/**
 * @swagger
 * tags:
 *   name: Notifications
 *   description: User notifications
 */

// Authentication middleware
function requireAuth(req, res, next){
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
  notificationsLogger.debug("🔐 Auth header:", { header: hdr, requestId: req.requestId });
  notificationsLogger.debug("🔐 Token:", { token, requestId: req.requestId });
  
  if(!token) {
    notificationsLogger.warn("❌ Authentication required but no token provided", { requestId: req.requestId });
    return next(new AuthenticationError("Authentication required"));
  }
  try{ 
    req.user = jwt.verify(token, process.env.JWT_SECRET); 
    notificationsLogger.info(`✅ User authenticated: ${req.user.email}`, { user: req.user, requestId: req.requestId });
    next(); 
  }
  catch(e){ 
    notificationsLogger.warn("❌ Invalid or expired token", { error: e.message, requestId: req.requestId });
    return next(new AuthenticationError("Invalid or expired token"));
  }
}

// Get user notifications
router.get("/", requireAuth, async (req, res) => {
  notificationsLogger.info("🔔 Fetching user notifications", { 
    user: req.user.email, 
    role: req.user.role,
    requestId: req.requestId 
  });
  
  try {
    const { rows } = await req.pool.query(
      "SELECT id, message, is_read, created_at FROM notifications WHERE user_email = $1 ORDER BY created_at DESC LIMIT 20",
      [req.user.email]
    );
    
    notificationsLogger.info(`✅ Found ${rows.length} notifications for ${req.user.email}`, { 
      count: rows.length,
      requestId: req.requestId
    });
    
    // Sanitize notification messages
    const sanitizedRows = rows.map(row => ({
      ...row,
      message: sanitizeHtml(row.message, {
        allowedTags: [],
        allowedAttributes: {}
      })
    }));
    
    return res.json({ ok: true, notifications: sanitizedRows });
  } catch (e) {
    notificationsLogger.error("❌ Get notifications error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Mark notification as read
router.put("/:id/read", requireAuth, async (req, res) => {
  const notificationId = req.params.id;
  
  notificationsLogger.info("🔔 Marking notification as read", { 
    user: req.user.email, 
    notificationId,
    requestId: req.requestId 
  });
  
  try {
    const { rowCount } = await req.pool.query(
      "UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_email = $2",
      [notificationId, req.user.email]
    );
    
    if (rowCount === 0) {
      notificationsLogger.warn(`❌ Notification not found or doesn't belong to user: ${notificationId}`, { 
        notificationId,
        user: req.user.email,
        requestId: req.requestId
      });
      return res.status(404).json({ error: "Notification not found or doesn't belong to you" });
    }
    
    notificationsLogger.info(`✅ Notification marked as read: ${notificationId}`, { 
      notificationId,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, message: "Notification marked as read" });
  } catch (e) {
    notificationsLogger.error("❌ Mark notification read error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Delete notification
router.delete("/:id", requireAuth, async (req, res) => {
  const notificationId = req.params.id;
  
  notificationsLogger.info("🔔 Deleting notification", { 
    user: req.user.email, 
    notificationId,
    requestId: req.requestId 
  });
  
  try {
    const { rowCount } = await req.pool.query(
      "DELETE FROM notifications WHERE id = $1 AND user_email = $2",
      [notificationId, req.user.email]
    );
    
    if (rowCount === 0) {
      notificationsLogger.warn(`❌ Notification not found or doesn't belong to user: ${notificationId}`, { 
        notificationId,
        user: req.user.email,
        requestId: req.requestId
      });
      return res.status(404).json({ error: "Notification not found or doesn't belong to you" });
    }
    
    notificationsLogger.info(`✅ Notification deleted: ${notificationId}`, { 
      notificationId,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, message: "Notification deleted" });
  } catch (e) {
    notificationsLogger.error("❌ Delete notification error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

// Get unread notifications count
router.get("/unread-count", requireAuth, async (req, res) => {
  notificationsLogger.info("🔔 Fetching unread notifications count", { 
    user: req.user.email, 
    requestId: req.requestId 
  });
  
  try {
    const { rows } = await req.pool.query(
      "SELECT COUNT(*) as count FROM notifications WHERE user_email = $1 AND is_read = FALSE",
      [req.user.email]
    );
    
    const count = parseInt(rows[0].count) || 0;
    
    notificationsLogger.info(`✅ Found ${count} unread notifications for ${req.user.email}`, { 
      count,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, count });
  } catch (e) {
    notificationsLogger.error("❌ Get unread count error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

export default router;