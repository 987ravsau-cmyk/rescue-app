import express from "express";
import { supabase } from "../src/supabaseClient.js";
import Logger from '../src/utils/logger.js';
import { authenticateToken } from '../src/middleware/auth.js';

const router = express.Router();
const eventsLogger = new Logger('events');

// Get all events sorted by date
router.get("/", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .order('date', { ascending: true });
    
    if (error) throw error;
    
    return res.json(data);
  } catch (error) {
    eventsLogger.error("❌ Failed to fetch events:", { error: error.message });
    return res.status(500).json({ error: "Database error: " + error.message });
  }
});

// Get a specific event by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ error: "Event not found" });
    }
    
    return res.json(data);
  } catch (error) {
    eventsLogger.error("❌ Failed to fetch event:", { error: error.message });
    return res.status(500).json({ error: "Database error: " + error.message });
  }
});

// Create a new event (authenticated users only)
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { title, description, date, time, location } = req.body;
    
    // Basic validation
    if (!title || !date) {
      return res.status(400).json({ error: "Title and date are required" });
    }
    
    const { data, error } = await supabase
      .from('events')
      .insert({
        title,
        description,
        date,
        time: time || null,
        location: location || null
      })
      .select()
      .single();
    
    if (error) throw error;
    
    eventsLogger.info("✅ New event created:", { eventId: data.id, title: data.title });
    
    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: req.user.id,
      action: 'event_created',
      details: {
        event_id: data.id,
        title: data.title
      }
    });
    
    return res.status(201).json(data);
  } catch (error) {
    eventsLogger.error("❌ Failed to create event:", { error: error.message });
    return res.status(500).json({ error: "Database error: " + error.message });
  }
});

// Update an event (only creator can update)
router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, date, time, location } = req.body;
    
    // Check if event exists
    const { data: existingEvent, error: fetchError } = await supabase
      .from('events')
      .select('*')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    
    if (!existingEvent) {
      return res.status(404).json({ error: "Event not found" });
    }
    
    const { data, error } = await supabase
      .from('events')
      .update({
        title,
        description,
        date,
        time: time || null,
        location: location || null
      })
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    eventsLogger.info("✅ Event updated:", { eventId: data.id });
    
    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: req.user.id,
      action: 'event_updated',
      details: {
        event_id: data.id,
        title: data.title
      }
    });
    
    return res.json(data);
  } catch (error) {
    eventsLogger.error("❌ Failed to update event:", { error: error.message });
    return res.status(500).json({ error: "Database error: " + error.message });
  }
});

// Delete an event
router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if event exists
    const { data: existingEvent, error: fetchError } = await supabase
      .from('events')
      .select('*')
      .eq('id', id)
      .single();
    
    if (fetchError) throw fetchError;
    
    if (!existingEvent) {
      return res.status(404).json({ error: "Event not found" });
    }
    
    const { error } = await supabase
      .from('events')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    eventsLogger.info("✅ Event deleted:", { eventId: id });
    
    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: req.user.id,
      action: 'event_deleted',
      details: {
        event_id: id
      }
    });
    
    return res.status(204).send();
  } catch (error) {
    eventsLogger.error("❌ Failed to delete event:", { error: error.message });
    return res.status(500).json({ error: "Database error: " + error.message });
  }
});

export default router;