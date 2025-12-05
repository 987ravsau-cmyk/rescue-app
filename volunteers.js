import express from 'express';
import { supabase } from "../src/supabaseClient.js";
import { authenticateToken } from '../src/middleware/auth.js';

const router = express.Router();

// Register as a volunteer
router.post('/register', authenticateToken, async (req, res) => {
  try {
    const { skills, availability } = req.body;
    const userId = req.user.id;
    
    // Check if user is already registered as volunteer
    const { data: existingVolunteers, error: fetchError } = await supabase
      .from('volunteers')
      .select('id')
      .eq('id', userId);
    
    if (fetchError) throw fetchError;
    
    if (existingVolunteers.length > 0) {
      return res.status(400).json({ 
        ok: false, 
        error: 'You are already registered as a volunteer' 
      });
    }
    
    // Insert volunteer with new schema
    const { data: volunteer, error: insertError } = await supabase
      .from('volunteers')
      .insert({
        id: userId,
        skills: skills || null,
        availability: availability || null
      })
      .select()
      .single();
    
    if (insertError) throw insertError;
    
    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: userId,
      action: 'volunteer_registered',
      details: {}
    });
    
    res.json({ ok: true, volunteer });
  } catch (error) {
    console.error('Error registering volunteer:', error);
    res.status(500).json({ ok: false, error: 'Failed to register as volunteer' });
  }
});

// Get volunteer profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const { data: volunteer, error } = await supabase
      .from('volunteers')
      .select(`
        id,
        skills,
        availability,
        created_at,
        profiles (full_name, email)
      `)
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    if (!volunteer) {
      return res.status(404).json({ ok: false, error: 'Volunteer profile not found' });
    }
    
    res.json({ ok: true, volunteer });
  } catch (error) {
    console.error('Error fetching volunteer profile:', error);
    res.status(500).json({ ok: false, error: 'Failed to fetch volunteer profile' });
  }
});

// Update volunteer profile
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { skills, availability } = req.body;
    const userId = req.user.id;
    
    const { data: volunteer, error } = await supabase
      .from('volunteers')
      .update({
        skills: skills || null,
        availability: availability || null,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single();
    
    if (error) throw error;
    
    if (!volunteer) {
      return res.status(404).json({ ok: false, error: 'Volunteer profile not found' });
    }
    
    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: userId,
      action: 'volunteer_updated',
      details: {}
    });
    
    res.json({ ok: true, volunteer });
  } catch (error) {
    console.error('Error updating volunteer profile:', error);
    res.status(500).json({ ok: false, error: 'Failed to update volunteer profile' });
  }
});

export default router;