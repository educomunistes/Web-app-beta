import { useEffect, useState, useCallback, useRef } from "react";
import type { Project, ModBlock } from "@/lib/supabase";
import { supabase, MATERIALS, HARVEST_TOOLS } from "@/lib/supabase";
import { PageHeader } from "@/components/PageHeader";
import { Field, TextInput, NumberInput, Select, Toggle } from "@/components/FormControls";
import { Boxes, Plus, Trash2, Edit3, X, Search, Upload } from "lucide-react";

function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

interface BlocksManagerProps {
  project: Project;
}

const emptyBlock = (projectId: string): Omit<ModBlock, "id" | "created_at"> => ({
  project_id: projectId,
  block_id: "new_block",
  display_name: "New Block",
  hardness: 1.5,
  resistance: 6.0,
  material: "ROCK",
  harvest_tool: "pickaxe",
  harvest_level: 0,
  is_transparent: false,
  light_level: 0,
  texture_name: "new_block",
  custom_texture: null,
});

export function BlocksManager({ project }: BlocksManagerProps) {
  const [blocks, setBlocks] = useState<ModBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ModBlock | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("blocks")
      .select("*")
      .eq("project_id", project.id)
      .order("created_at", { ascending: true });
    setBlocks(data || []);
    setLoading(false);
  }, [project.id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (draft: Omit<ModBlock, "id" | "created_at">) => {
    const { data, error } = await supabase.from("blocks").insert(draft).select().single();
    if (!error && data) {
      setBlocks((prev) => [...prev, data]);
      setIsCreating(false);
    }
  };

  const handleUpdate = async (draft: Omit<ModBlock, "id" | "created_at">) => {
    if (!editing) return;
    const { data, error } = await supabase
      .from("blocks")
      .update({
        block_id: draft.block_id,
        display_name: draft.display_name,
        hardness: draft.hardness,
        resistance: draft.resistance,
        material: draft.material,
        harvest_tool: draft.harvest_tool,
        harvest_level: draft.harvest_level,
        is_transparent: draft.is_transparent,
        light_level: draft.light_level,
        texture_name: draft.texture_name,
        custom_texture: draft.custom_texture,
      })
      .eq("id", editing.id)
      .select()
      .single();
    if (!error && data) {
      setBlocks((prev) => prev.map((b) => (b.id === data.id ? data : b)));
      setEditing(null);
    }
  };

  const handleDelete = async (id: string) => {
    await supabase.from("blocks").delete().eq("id", id);
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const filtered = blocks.filter(
    (b) =>
      b.display_name.toLowerCase().includes(search.toLowerCase()) ||
      b.block_id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      <PageHeader
        title="Blocks"
        subtitle={`${blocks.length} block${blocks.length !== 1 ? "s" : ""} in ${project.display_name}`}
        icon={<Boxes className="w-6 h-6" />}
        actions={
          <button
            onClick={() => setIsCreating(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            New block
          </button>
        }
      />

      {blocks.length > 0 && (
        <div className="relative mb-6 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search blocks..."
            className="w-full bg-[#0d1117] border border-gray-700 rounded-lg pl-10 pr-3 py-2.5 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-emerald-500"
          />
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-xl bg-[#161b22] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-700 p-12 text-center">
          <Boxes className="w-10 h-10 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400 mb-1">
            {blocks.length === 0 ? "No blocks yet" : "No blocks match your search"}
          </p>
          {blocks.length === 0 && (
            <>
              <p className="text-sm text-gray-500 mb-4">
                Create your first custom block to add to your mod.
              </p>
              <button
                onClick={() => setIsCreating(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white text-sm font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                New block
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((block) => (
            <div
              key={block.id}
              className="group rounded-xl bg-[#161b22] border border-gray-800 p-5 hover:border-gray-700 transition-colors"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <div className="w-12 h-12 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center shrink-0 overflow-hidden">
                    {block.custom_texture ? (
                      <img
                        src={block.custom_texture}
                        alt={block.display_name}
                        className="w-full h-full object-contain"
                        style={{ imageRendering: "pixelated" }}
                      />
                    ) : (
                      <Boxes className="w-5 h-5 text-emerald-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold text-white truncate">{block.display_name}</h3>
                    <p className="text-xs text-gray-500 font-mono truncate">{block.block_id}</p>
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400">
                        {block.material}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400">
                        Hardness: {block.hardness}
                      </span>
                      {block.is_transparent && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400">
                          Transparent
                        </span>
                      )}
                      {block.light_level > 0 && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-500/15 text-yellow-400">
                          Light: {block.light_level}
                        </span>
                      )}
                      {block.custom_texture && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
                          Custom texture
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => setEditing(block)}
                    className="p-2 rounded-lg text-gray-400 hover:text-emerald-400 hover:bg-gray-800 transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(block.id)}
                    className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-gray-800 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {(editing || isCreating) && (
        <BlockEditor
          block={editing}
          projectId={project.id}
          modId={project.mod_id}
          onSave={editing ? handleUpdate : handleCreate}
          onClose={() => {
            setEditing(null);
            setIsCreating(false);
          }}
        />
      )}
    </div>
  );
}

type BlockDraft = Omit<ModBlock, "id" | "created_at">;

interface BlockEditorProps {
  block: ModBlock | null;
  projectId: string;
  modId: string;
  onSave: (block: BlockDraft) => void;
  onClose: () => void;
}

function BlockEditor({ block, projectId, modId, onSave, onClose }: BlockEditorProps) {
  const [form, setForm] = useState<BlockDraft>(block || emptyBlock(projectId));
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const update = (field: keyof BlockDraft, value: string | number | boolean | null) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);

    if (file.type !== "image/png") {
      setUploadError("Only PNG files are supported.");
      return;
    }

    if (file.size > 512 * 1024) {
      setUploadError("Image must be 512 KB or smaller.");
      return;
    }

    try {
      const dataUrl = await readFileAsDataURL(file);
      update("custom_texture", dataUrl);
      const baseName = file.name.replace(/\.png$/i, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (baseName && (!form.texture_name || form.texture_name === form.block_id)) {
        update("texture_name", baseName);
      }
    } catch {
      setUploadError("Failed to read the file. Please try again.");
    }
  };

  const handleRemoveTexture = () => {
    update("custom_texture", null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      const fakeEvent = {
        target: { files: [file] },
      } as unknown as React.ChangeEvent<HTMLInputElement>;
      await handleFileChange(fakeEvent);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#161b22] border border-gray-700 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 sticky top-0 bg-[#161b22]">
          <h3 className="font-semibold text-white">{block ? "Edit block" : "New block"}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 space-y-5">
          <Field label="Display name">
            <TextInput
              value={form.display_name}
              onChange={(e) => update("display_name", e.target.value)}
            />
          </Field>
          <Field label="Block ID" hint={`Referenced as ${modId}:<id> in recipes`}>
            <TextInput
              value={form.block_id}
              onChange={(e) =>
                update("block_id", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
              }
            />
          </Field>

          <Field
            label="Texture (PNG)"
            hint="Upload a 16×16 PNG. It will be bundled into the mod automatically."
          >
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              className="rounded-lg border-2 border-dashed border-gray-700 p-4 transition-colors hover:border-gray-600"
            >
              {form.custom_texture ? (
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-lg bg-[#0d1117] border border-gray-700 flex items-center justify-center shrink-0 overflow-hidden">
                    <img
                      src={form.custom_texture}
                      alt="Texture preview"
                      className="w-full h-full object-contain"
                      style={{ imageRendering: "pixelated" }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-300">Texture uploaded</p>
                    <p className="text-xs text-gray-500 truncate">
                      Will be saved as textures/block/{form.texture_name || form.block_id}.png
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRemoveTexture}
                    className="p-2 rounded-lg text-gray-400 hover:text-red-400 hover:bg-gray-800 transition-colors shrink-0"
                    title="Remove texture"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex flex-col items-center gap-2 py-4 text-gray-500 hover:text-gray-400 transition-colors"
                >
                  <div className="w-10 h-10 rounded-full bg-gray-800 flex items-center justify-center">
                    <Upload className="w-5 h-5" />
                  </div>
                  <span className="text-sm">Click or drag a PNG file here</span>
                  <span className="text-xs text-gray-600">16×16 recommended · 512 KB max</span>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            {uploadError && (
              <p className="text-xs text-red-400 mt-1.5">{uploadError}</p>
            )}
          </Field>

          <Field label="Texture name" hint="Name of the texture file (without extension). Auto-filled from upload, but you can change it.">
            <TextInput
              value={form.texture_name}
              onChange={(e) =>
                update("texture_name", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
              }
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Material">
              <Select
                value={form.material}
                onChange={(e) => update("material", e.target.value)}
              >
                {MATERIALS.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </Select>
            </Field>
            <Field label="Harvest tool">
              <Select
                value={form.harvest_tool}
                onChange={(e) => update("harvest_tool", e.target.value)}
              >
                {HARVEST_TOOLS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </Field>
            <Field label="Hardness" hint="How long it takes to mine">
              <TextInput
                type="number"
                step="0.1"
                min={0}
                value={form.hardness}
                onChange={(e) => update("hardness", parseFloat(e.target.value) || 0)}
              />
            </Field>
            <Field label="Resistance" hint="Blast resistance">
              <TextInput
                type="number"
                step="0.1"
                min={0}
                value={form.resistance}
                onChange={(e) => update("resistance", parseFloat(e.target.value) || 0)}
              />
            </Field>
            <Field label="Harvest level" hint="0=wood, 1=stone, 2=iron, 3=diamond">
              <NumberInput
                min={0}
                max={3}
                value={form.harvest_level}
                onChange={(e) => update("harvest_level", parseInt(e.target.value) || 0)}
              />
            </Field>
            <Field label="Light level" hint="0-15">
              <NumberInput
                min={0}
                max={15}
                value={form.light_level}
                onChange={(e) => update("light_level", parseInt(e.target.value) || 0)}
              />
            </Field>
          </div>

          <div className="rounded-lg bg-[#0d1117] border border-gray-800 p-4">
            <Toggle
              checked={form.is_transparent}
              onChange={(v) => update("is_transparent", v)}
              label="Transparent"
              hint="Allows light to pass through (like glass)"
            />
          </div>
        </div>
        <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-800 sticky bottom-0 bg-[#161b22]">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm text-gray-300 hover:bg-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={() => onSave(form)}
            className="px-4 py-2 rounded-lg text-sm bg-emerald-500 hover:bg-emerald-400 text-white font-semibold transition-colors"
          >
            {block ? "Save changes" : "Create block"}
          </button>
        </div>
      </div>
    </div>
  );
}
