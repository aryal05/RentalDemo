-- =====================================================================
-- Check for existing users in auth.users and user_profiles
-- Run this in Supabase SQL Editor to see all users
-- =====================================================================

-- Check auth.users table (Supabase authentication)
SELECT 
  id,
  email,
  email_confirmed_at,
  created_at,
  updated_at,
  raw_user_meta_data
FROM auth.users
ORDER BY created_at DESC;

-- Check user_profiles table (your custom profiles)
SELECT 
  id,
  email,
  full_name,
  role,
  phone,
  created_at,
  updated_at
FROM public.user_profiles
ORDER BY created_at DESC;

-- Check for super_admin specifically
SELECT 
  up.id,
  up.email,
  up.full_name,
  up.role,
  up.created_at,
  au.email_confirmed_at
FROM public.user_profiles up
LEFT JOIN auth.users au ON up.id = au.id
WHERE up.role = 'super_admin';
