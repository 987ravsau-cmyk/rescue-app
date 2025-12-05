import express from "express";
import jwt from "jsonwebtoken";
import { body, validationResult, param, query } from "express-validator";
import sanitizeHtml from "sanitize-html";
import Logger from "../src/utils/logger.js";
import { AuthenticationError } from "../src/middleware/errorHandler.js";

const router = express.Router();

// Create logger for messages routes
const messagesLogger = new Logger('messages');

/**
 * @swagger
 * tags:
 *   name: Messages
 *   description: User messaging
 */

// Authentication middleware
function requireAuth(req, res, next){
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
  messagesLogger.debug("🔐 Auth header:", { header: hdr, requestId: req.requestId });
  messagesLogger.debug("🔐 Token:", { token, requestId: req.requestId });
  
  if(!token) {
    messagesLogger.warn("❌ Authentication required but no token provided", { requestId: req.requestId });
    return next(new AuthenticationError("Authentication required"));
  }
  try{ 
    req.user = jwt.verify(token, process.env.JWT_SECRET); 
    messagesLogger.info(`✅ User authenticated: ${req.user.email}`, { user: req.user, requestId: req.requestId });
    next(); 
  }
  catch(e){ 
    messagesLogger.warn("❌ Invalid or expired token", { error: e.message, requestId: req.requestId });
    return next(new AuthenticationError("Invalid or expired token"));
  }
}

// Validation middleware for sending messages
const validateMessage = [
  body('recipient_email')
    .isEmail()
    .withMessage('Recipient email must be valid')
    .normalizeEmail(),
  body('message')
    .trim()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message must be between 1 and 1000 characters')
    .escape(),
  body('food_id')
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage('Food ID must be a positive integer')
];

// Validation for message ID parameter
const validateMessageId = [
  param('id')
    .isInt({ min: 1 })
    .withMessage('Message ID must be a positive integer')
];

// Validation for query parameters
const validateQuery = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
    .toInt(),
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset must be a non-negative integer')
    .toInt()
];

// Send a new message
router.post("/send", requireAuth, validateMessage, async (req, res) => {
  messagesLogger.info("✉️ Sending new message", { 
    sender: req.user.email,
    requestId: req.requestId 
  });
  
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    messagesLogger.warn("❌ Validation errors", { 
      errors: errors.array(),
      requestId: req.requestId 
    });
    return res.status(400).json({ 
      error: "Invalid message data", 
      details: errors.array().map(err => ({
        field: err.param,
        message: err.msg
      }))
    });
  }
  
  const { recipient_email, message, food_id } = req.body;
  
  // Prevent users from messaging themselves
  if (recipient_email === req.user.email) {
    messagesLogger.warn("❌ User attempted to message themselves", { 
      user: req.user.email,
      requestId: req.requestId 
    });
    return res.status(400).json({ error: "You cannot message yourself" });
  }
  
  try {
    // Check if recipient exists and is a different role
    const { rows: recipients } = await req.pool.query(
      "SELECT email, role FROM users WHERE email=$1 AND role != $2",
      [recipient_email, req.user.role]
    );
    
    if (recipients.length === 0) {
      messagesLogger.warn("❌ Recipient not found or invalid", { 
        recipient: recipient_email,
        sender: req.user.email,
        requestId: req.requestId 
      });
      return res.status(400).json({ error: "Invalid recipient" });
    }
    
    // If food_id is provided, verify it exists and belongs to the sender (if sender is restaurant)
    if (food_id) {
      const { rows: foods } = await req.pool.query(
        "SELECT id FROM foods WHERE id=$1 AND restaurant_email=$2",
        [food_id, req.user.email]
      );
      
      if (foods.length === 0 && req.user.role === 'restaurant') {
        messagesLogger.warn("❌ Food not found or doesn't belong to sender", { 
          foodId: food_id,
          sender: req.user.email,
          requestId: req.requestId 
        });
        return res.status(400).json({ error: "Invalid food ID" });
      }
    }
    
    // Sanitize message
    const sanitizedMessage = sanitizeHtml(message, {
      allowedTags: [],
      allowedAttributes: {}
    });
    
    // Insert message into database
    const { rows } = await req.pool.query(
      "INSERT INTO messages (sender_email, recipient_email, message, food_id) VALUES ($1, $2, $3, $4) RETURNING id, created_at",
      [req.user.email, recipient_email, sanitizedMessage, food_id || null]
    );
    
    const newMessage = rows[0];
    
    messagesLogger.info("✅ Message sent successfully", { 
      messageId: newMessage.id,
      sender: req.user.email,
      recipient: recipient_email,
      requestId: req.requestId 
    });
    
    // Create notification for recipient
    try {
      const notificationMessage = `You have a new message from ${req.user.email}`;
      await req.pool.query(
        "INSERT INTO notifications (user_email, message) VALUES ($1, $2)",
        [recipient_email, notificationMessage]
      );
      messagesLogger.info("✅ Notification created for recipient", { 
        recipient: recipient_email,
        requestId: req.requestId 
      });
    } catch (notificationError) {
      messagesLogger.error("❌ Failed to create notification", { 
        error: notificationError.message,
        stack: notificationError.stack,
        requestId: req.requestId
      });
    }
    
    return res.json({ 
      ok: true, 
      message: "Message sent successfully",
      id: newMessage.id,
      created_at: newMessage.created_at
    });
  } catch (e) {
    messagesLogger.error("❌ Send message error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

/**
 * @swagger
 * /messages/send:
 *   post:
 *     summary: Send a new message
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               recipient_email:
 *                 type: string
 *                 format: email
 *               message:
 *                 type: string
 *               food_id:
 *                 type: integer
 *     responses:
 *       200:
 *         description: Message sent successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 message:
 *                   type: string
 *                 id:
 *                   type: integer
 *                 created_at:
 *                   type: string
 *                   format: date-time
 *       400:
 *         description: Invalid message data
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

// Get user's messages (inbox)
router.get("/", requireAuth, validateQuery, async (req, res) => {
  messagesLogger.info("✉️ Fetching user messages", { 
    user: req.user.email,
    requestId: req.requestId 
  });
  
  // Check for validation errors
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    messagesLogger.warn("❌ Validation errors", { 
      errors: errors.array(),
      requestId: req.requestId 
    });
    return res.status(400).json({ 
      error: "Invalid query parameters", 
      details: errors.array().map(err => ({
        field: err.param,
        message: err.msg
      }))
    });
  }
  
  const limit = req.query.limit || 50;
  const offset = req.query.offset || 0;
  
  try {
    const { rows } = await req.pool.query(
      `SELECT m.id, m.sender_email, m.recipient_email, m.message, m.is_read, m.created_at, m.food_id,
              u1.name as sender_name, u2.name as recipient_name
       FROM messages m
       JOIN users u1 ON m.sender_email = u1.email
       JOIN users u2 ON m.recipient_email = u2.email
       WHERE m.sender_email = $1 OR m.recipient_email = $1
       ORDER BY m.created_at DESC
       LIMIT $2 OFFSET $3`,
      [req.user.email, limit, offset]
    );
    
    messagesLogger.info(`✅ Found ${rows.length} messages for ${req.user.email}`, { 
      count: rows.length,
      requestId: req.requestId
    });
    
    // Sanitize messages
    const sanitizedRows = rows.map(row => ({
      ...row,
      message: sanitizeHtml(row.message, {
        allowedTags: [],
        allowedAttributes: {}
      })
    }));
    
    return res.json({ ok: true, messages: sanitizedRows });
  } catch (e) {
    messagesLogger.error("❌ Get messages error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

/**
 * @swagger
 * /messages:
 *   get:
 *     summary: Get user's messages
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 100
 *         description: Number of messages to return
 *       - in: query
 *         name: offset
 *         schema:
 *           type: integer
 *           minimum: 0
 *         description: Number of messages to skip
 *     responses:
 *       200:
 *         description: Messages retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 messages:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: integer
 *                       sender_email:
 *                         type: string
 *                         format: email
 *                       recipient_email:
 *                         type: string
 *                         format: email
 *                       message:
 *                         type: string
 *                       is_read:
 *                         type: boolean
 *                       created_at:
 *                         type: string
 *                         format: date-time
 *                       food_id:
 *                         type: integer
 *                       sender_name:
 *                         type: string
 *                       recipient_name:
 *                         type: string
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

// Mark message as read
router.put("/:id/read", requireAuth, validateMessageId, async (req, res) => {
  const messageId = req.params.id;
  
  messagesLogger.info("✉️ Marking message as read", { 
    user: req.user.email,
    messageId,
    requestId: req.requestId 
  });
  
  try {
    const { rowCount } = await req.pool.query(
      "UPDATE messages SET is_read = TRUE WHERE id = $1 AND recipient_email = $2",
      [messageId, req.user.email]
    );
    
    if (rowCount === 0) {
      messagesLogger.warn(`❌ Message not found or doesn't belong to user: ${messageId}`, { 
        messageId,
        user: req.user.email,
        requestId: req.requestId
      });
      return res.status(404).json({ error: "Message not found or doesn't belong to you" });
    }
    
    messagesLogger.info(`✅ Message marked as read: ${messageId}`, { 
      messageId,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, message: "Message marked as read" });
  } catch (e) {
    messagesLogger.error("❌ Mark message read error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

/**
 * @swagger
 * /messages/{id}/read:
 *   put:
 *     summary: Mark a message as read
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Message marked as read
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Message not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

// Delete a message
router.delete("/:id", requireAuth, validateMessageId, async (req, res) => {
  const messageId = req.params.id;
  
  messagesLogger.info("✉️ Deleting message", { 
    user: req.user.email,
    messageId,
    requestId: req.requestId 
  });
  
  try {
    // Users can only delete messages they sent or received
    const { rowCount } = await req.pool.query(
      "DELETE FROM messages WHERE id = $1 AND (sender_email = $2 OR recipient_email = $2)",
      [messageId, req.user.email]
    );
    
    if (rowCount === 0) {
      messagesLogger.warn(`❌ Message not found or doesn't belong to user: ${messageId}`, { 
        messageId,
        user: req.user.email,
        requestId: req.requestId
      });
      return res.status(404).json({ error: "Message not found or doesn't belong to you" });
    }
    
    messagesLogger.info(`✅ Message deleted: ${messageId}`, { 
      messageId,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, message: "Message deleted" });
  } catch (e) {
    messagesLogger.error("❌ Delete message error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

/**
 * @swagger
 * /messages/{id}:
 *   delete:
 *     summary: Delete a message
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Message deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 message:
 *                   type: string
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       404:
 *         description: Message not found
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

// Get unread messages count
router.get("/unread-count", requireAuth, async (req, res) => {
  messagesLogger.info("✉️ Fetching unread messages count", { 
    user: req.user.email,
    requestId: req.requestId 
  });
  
  try {
    const { rows } = await req.pool.query(
      "SELECT COUNT(*) as count FROM messages WHERE recipient_email = $1 AND is_read = FALSE",
      [req.user.email]
    );
    
    const count = parseInt(rows[0].count) || 0;
    
    messagesLogger.info(`✅ Found ${count} unread messages for ${req.user.email}`, { 
      count,
      requestId: req.requestId
    });
    
    return res.json({ ok: true, count });
  } catch (e) {
    messagesLogger.error("❌ Get unread count error", { 
      message: e.message,
      stack: e.stack,
      requestId: req.requestId
    });
    return res.status(500).json({ error: "Database error: " + e.message }); 
  }
});

/**
 * @swagger
 * /messages/unread-count:
 *   get:
 *     summary: Get unread messages count
 *     tags: [Messages]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Unread messages count retrieved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 ok:
 *                   type: boolean
 *                 count:
 *                   type: integer
 *       401:
 *         description: Authentication required
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Error'
 */

export default router;