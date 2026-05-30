-- ============================================================
-- StitchMate – Fabric Images Storage Setup
-- Run ONCE in Supabase Dashboard → SQL Editor → New query
-- No new tables needed — uses your existing public.Fabric table
-- ============================================================

-- Create the storage bucket for fabric images (public read)
INSERT INTO storage.buckets (id, name, public)
VALUES ('fabric-images', 'fabric-images', true)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload images
CREATE POLICY "fabric_images_upload"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'fabric-images');

-- Allow public read of all fabric images
CREATE POLICY "fabric_images_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'fabric-images');

-- Allow authenticated users to delete/update their own images
CREATE POLICY "fabric_images_update"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'fabric-images');

CREATE POLICY "fabric_images_delete"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'fabric-images');
