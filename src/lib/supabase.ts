import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Project {
  id: string;
  mod_id: string;
  display_name: string;
  version: string;
  author: string;
  package_group: string;
  description: string;
  mc_version: string;
  created_at: string;
  updated_at: string;
}

export interface ModItem {
  id: string;
  project_id: string;
  item_id: string;
  display_name: string;
  max_stack_size: number;
  is_food: boolean;
  food_healing: number;
  food_saturation: number;
  texture_name: string;
  custom_texture: string | null;
  created_at: string;
}

export interface ModBlock {
  id: string;
  project_id: string;
  block_id: string;
  display_name: string;
  hardness: number;
  resistance: number;
  material: string;
  harvest_tool: string;
  harvest_level: number;
  is_transparent: boolean;
  light_level: number;
  texture_name: string;
  custom_texture: string | null;
  created_at: string;
}

export interface ModRecipe {
  id: string;
  project_id: string;
  recipe_id: string;
  recipe_type: "shaped" | "shapeless" | "smelting";
  output_item: string;
  output_count: number;
  pattern: string[];
  ingredients: Record<string, string>;
  experience: number;
  cook_time: number;
  created_at: string;
}

export const MC_VERSIONS = ["1.12.2", "1.16.5", "1.20.1"] as const;
export type MCVersion = (typeof MC_VERSIONS)[number];

export const MATERIALS = ["ROCK", "WOOD", "IRON", "GROUND", "GLASS", "CLOTH", "SAND"] as const;
export const HARVEST_TOOLS = ["pickaxe", "axe", "shovel", "hoe"] as const;
export const RECIPE_TYPES = ["shaped", "shapeless", "smelting"] as const;
