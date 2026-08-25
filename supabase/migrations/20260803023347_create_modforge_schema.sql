/*
# ModForge Studio - Database Schema

Creates the full schema for a Minecraft mod creation platform.

## New Tables

### projects
Central table for mod projects. Each project tracks metadata and target MC version.
- id (uuid, pk)
- mod_id (text) – lowercase mod identifier
- display_name, version, author, package_group, description
- mc_version (text) – '1.12.2' | '1.16.5' | '1.20.1'
- created_at, updated_at

### items
Custom items belonging to a project.
- id, project_id (fk → projects)
- item_id, display_name, max_stack_size
- is_food, food_healing, food_saturation
- texture_name, custom_texture (text, base64 or URL)
- created_at

### blocks
Custom blocks belonging to a project.
- id, project_id (fk → projects)
- block_id, display_name
- hardness, resistance, material, harvest_tool, harvest_level
- is_transparent, light_level, texture_name
- created_at

### recipes
Crafting/smelting recipes belonging to a project.
- id, project_id (fk → projects)
- recipe_id, recipe_type ('shaped' | 'shapeless' | 'smelting' | 'stonecutting')
- output_item, output_count
- pattern (text[] for shaped grid)
- ingredients (jsonb – key→item mappings or list)
- experience, cook_time (for smelting)
- created_at

## Security
- RLS enabled on all tables with anon+authenticated access (single-tenant, no auth)
*/

CREATE TABLE IF NOT EXISTS projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mod_id text NOT NULL DEFAULT 'mymod',
  display_name text NOT NULL DEFAULT 'My Mod',
  version text NOT NULL DEFAULT '1.0.0',
  author text NOT NULL DEFAULT '',
  package_group text NOT NULL DEFAULT 'com.example',
  description text NOT NULL DEFAULT '',
  mc_version text NOT NULL DEFAULT '1.20.1',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  item_id text NOT NULL DEFAULT 'my_item',
  display_name text NOT NULL DEFAULT 'My Item',
  max_stack_size integer NOT NULL DEFAULT 64,
  is_food boolean NOT NULL DEFAULT false,
  food_healing integer NOT NULL DEFAULT 0,
  food_saturation real NOT NULL DEFAULT 0,
  texture_name text NOT NULL DEFAULT 'my_item',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS blocks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  block_id text NOT NULL DEFAULT 'my_block',
  display_name text NOT NULL DEFAULT 'My Block',
  hardness real NOT NULL DEFAULT 1.5,
  resistance real NOT NULL DEFAULT 6.0,
  material text NOT NULL DEFAULT 'ROCK',
  harvest_tool text NOT NULL DEFAULT 'pickaxe',
  harvest_level integer NOT NULL DEFAULT 0,
  is_transparent boolean NOT NULL DEFAULT false,
  light_level integer NOT NULL DEFAULT 0,
  texture_name text NOT NULL DEFAULT 'my_block',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS recipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  recipe_id text NOT NULL DEFAULT 'my_recipe',
  recipe_type text NOT NULL DEFAULT 'shaped',
  output_item text NOT NULL DEFAULT 'mymod:my_item',
  output_count integer NOT NULL DEFAULT 1,
  pattern text[] NOT NULL DEFAULT ARRAY['   ','   ','   '],
  ingredients jsonb NOT NULL DEFAULT '{}',
  experience real NOT NULL DEFAULT 0.1,
  cook_time integer NOT NULL DEFAULT 200,
  created_at timestamptz DEFAULT now()
);

-- RLS
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE recipes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_select_projects" ON projects;
CREATE POLICY "anon_select_projects" ON projects FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_projects" ON projects;
CREATE POLICY "anon_insert_projects" ON projects FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_projects" ON projects;
CREATE POLICY "anon_update_projects" ON projects FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_projects" ON projects;
CREATE POLICY "anon_delete_projects" ON projects FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_items" ON items;
CREATE POLICY "anon_select_items" ON items FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_items" ON items;
CREATE POLICY "anon_insert_items" ON items FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_items" ON items;
CREATE POLICY "anon_update_items" ON items FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_items" ON items;
CREATE POLICY "anon_delete_items" ON items FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_blocks" ON blocks;
CREATE POLICY "anon_select_blocks" ON blocks FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_blocks" ON blocks;
CREATE POLICY "anon_insert_blocks" ON blocks FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_blocks" ON blocks;
CREATE POLICY "anon_update_blocks" ON blocks FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_blocks" ON blocks;
CREATE POLICY "anon_delete_blocks" ON blocks FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "anon_select_recipes" ON recipes;
CREATE POLICY "anon_select_recipes" ON recipes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "anon_insert_recipes" ON recipes;
CREATE POLICY "anon_insert_recipes" ON recipes FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "anon_update_recipes" ON recipes;
CREATE POLICY "anon_update_recipes" ON recipes FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "anon_delete_recipes" ON recipes;
CREATE POLICY "anon_delete_recipes" ON recipes FOR DELETE TO anon, authenticated USING (true);
