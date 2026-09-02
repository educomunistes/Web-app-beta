DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'blocks' AND column_name = 'custom_texture'
  ) THEN
    ALTER TABLE blocks ADD COLUMN custom_texture text;
  END IF;
END $$;
