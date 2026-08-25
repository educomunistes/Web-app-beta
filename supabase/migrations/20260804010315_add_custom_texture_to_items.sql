/*
# Add custom_texture column to items table

1. Modified Tables
- `items`
  - Adds `custom_texture` (text, nullable) — stores the uploaded PNG texture
    as a base64 data URI (e.g. "data:image/png;base64,iVBOR..."). When NULL,
    no custom texture was uploaded and the export uses the texture_name
    field as before. When present, the edge function decodes the base64
    payload and writes it as a .png file into the mod's texture directory.

2. Security
- No changes to existing RLS policies. The items table already allows
  anon + authenticated CRUD (single-tenant, no auth). The new column
  is covered by the existing policies automatically.

3. Notes
- The column is nullable so existing rows are unaffected.
- No data is lost — this is purely additive.
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'custom_texture'
  ) THEN
    ALTER TABLE items ADD COLUMN custom_texture text;
  END IF;
END $$;
