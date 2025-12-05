import express from 'express';
import { supabase } from "../src/supabaseClient.js";
import { authenticateToken } from '../src/middleware/auth.js';

const router = express.Router();

// Register as an organization
router.post('/register', authenticateToken, async (req, res) => {
  try {
    const { org_name, address, phone, contact_details } = req.body;
    const userId = req.user.id;
    
    // Validate required fields
    if (!org_name) {
      return res.status(400).json({ 
        ok: false, 
        error: 'Organization name is required' 
      });
    }
    
    // Check if user is already registered as organization
    const { data: existingOrgs, error: fetchError } = await supabase
      .from('organizations')
      .select('id')
      .eq('id', userId);
    
    if (fetchError) throw fetchError;
    
    if (existingOrgs.length > 0) {
      return res.status(400).json({ 
        ok: false, 
        error: 'You are already registered as an organization' 
      });
    }
    
    // Insert organization with new schema
    const { data: organization, error: insertError } = await supabase
      .from('organizations')
      .insert({
        id: userId,
        org_name,
        address: address || null,
        phone: phone || null,
        contact_details: contact_details || null
      })
      .select()
      .single();
    
    if (insertError) throw insertError;
    
    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: userId,
      action: 'organization_registered',
      details: {
        org_name
      }
    });
    
    res.json({ ok: true, organization });
  } catch (error) {
    console.error('Error registering organization:', error);
    res.status(500).json({ ok: false, error: 'Failed to register as organization' });
  }
});

// Get organization profile
router.get('/profile', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const { data: organization, error } = await supabase
      .from('organizations')
      .select(`
        id,
        org_name,
        address,
        phone,
        contact_details,
        created_at,
        profiles (full_name, email)
      `)
      .eq('id', userId)
      .single();
    
    if (error) throw error;
    
    if (!organization) {
      return res.status(404).json({ ok: false, error: 'Organization profile not found' });
    }
    
    res.json({ ok: true, organization });
  } catch (error) {
    console.error('Error fetching organization profile:', error);
    res.status(500).json({ ok: false, error: 'Failed to fetch organization profile' });
  }
});

// Update organization profile
router.put('/profile', authenticateToken, async (req, res) => {
  try {
    const { org_name, address, phone, contact_details } = req.body;
    const userId = req.user.id;
    
    const { data: organization, error } = await supabase
      .from('organizations')
      .update({
        org_name: org_name || null,
        address: address || null,
        phone: phone || null,
        contact_details: contact_details || null,
        updated_at: new Date().toISOString()
      })
      .eq('id', userId)
      .select()
      .single();
    
    if (error) throw error;
    
    if (!organization) {
      return res.status(404).json({ ok: false, error: 'Organization profile not found' });
    }
    
    // Log activity
    await supabase.from('activity_logs').insert({
      user_id: userId,
      action: 'organization_updated',
      details: {
        org_name: organization.org_name
      }
    });
    
    res.json({ ok: true, organization });
  } catch (error) {
    console.error('Error updating organization profile:', error);
    res.status(500).json({ ok: false, error: 'Failed to update organization profile' });
  }
});

// Get organization's claimed foods
router.get('/claimed-foods', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    
    const { data: claimedFoods, error } = await supabase
      .from('claims')
      .select(`
        id,
        food_id,
        claimed_at,
        foods (
          id,
          food_name,
          quantity,
          expiry_date,
          image_url,
          restaurants (restaurant_name)
        )
      `)
      .eq('org_id', userId)
      .order('claimed_at', { ascending: false });
    
    if (error) throw error;
    
    res.json({ ok: true, claimedFoods });
  } catch (error) {
    console.error('Error fetching claimed foods:', error);
    res.status(500).json({ ok: false, error: 'Failed to fetch claimed foods' });
  }
});

export default router;