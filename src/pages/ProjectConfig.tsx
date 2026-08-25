import { useState, useEffect } from "react";
import type { Project } from "@/lib/supabase";
import { MC_VERSIONS } from "@/lib/supabase";
import { PageHeader } from "@/components/PageHeader";
import { Field, TextInput, TextArea } from "@/components/FormControls";
import { FileCode2, Save, Check } from "lucide-react";

interface ProjectConfigProps {
  project: Project;
  onSave: (p: Project) => void;
}

export function ProjectConfig({ project, onSave }: ProjectConfigProps) {
  const [form, setForm] = useState<Project>(project);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setForm(project);
  }, [project]);

  const update = (field: keyof Project, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    await onSave(form);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <PageHeader
        title="Project Configuration"
        subtitle="Set the metadata and target Minecraft version for your mod"
        icon={<FileCode2 className="w-6 h-6" />}
        actions={
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
          >
            {saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {saved ? "Saved" : saving ? "Saving..." : "Save changes"}
          </button>
        }
      />

      <div className="rounded-xl bg-[#161b22] border border-gray-800 p-6 mb-6">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-5">
          General
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Mod display name" hint="Shown to players in the mods list">
            <TextInput
              value={form.display_name}
              onChange={(e) => update("display_name", e.target.value)}
              placeholder="My Awesome Mod"
            />
          </Field>
          <Field label="Mod ID" hint="Lowercase, no spaces. Used as the internal identifier">
            <TextInput
              value={form.mod_id}
              onChange={(e) => update("mod_id", e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
              placeholder="mymod"
            />
          </Field>
          <Field label="Version">
            <TextInput
              value={form.version}
              onChange={(e) => update("version", e.target.value)}
              placeholder="1.0.0"
            />
          </Field>
          <Field label="Author">
            <TextInput
              value={form.author}
              onChange={(e) => update("author", e.target.value)}
              placeholder="Your name"
            />
          </Field>
          <Field label="Package group" hint="Java package, e.g. com.example.mymod">
            <TextInput
              value={form.package_group}
              onChange={(e) => update("package_group", e.target.value)}
              placeholder="com.example"
            />
          </Field>
          <Field label="Description">
            <TextArea
              value={form.description}
              onChange={(e) => update("description", e.target.value)}
              rows={3}
              placeholder="A brief description of your mod"
            />
          </Field>
        </div>
      </div>

      <div className="rounded-xl bg-[#161b22] border border-gray-800 p-6">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-5">
          Minecraft Version
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {MC_VERSIONS.map((v) => {
            const active = form.mc_version === v;
            const forgeVersion = v === "1.12.2" ? "Forge 14.23.5" : v === "1.16.5" ? "Forge 36.2.39" : "Forge 47.2.0";
            const javaVersion = v === "1.20.1" ? "Java 17" : "Java 8";
            return (
              <button
                key={v}
                onClick={() => update("mc_version", v)}
                className={`text-left rounded-xl border p-5 transition-all ${
                  active
                    ? "border-emerald-500 bg-emerald-500/10 ring-1 ring-emerald-500/30"
                    : "border-gray-700 bg-[#0d1117] hover:border-gray-600"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className={`text-lg font-bold ${active ? "text-emerald-400" : "text-white"}`}>
                    {v}
                  </span>
                  <div className={`w-5 h-5 rounded-full border-2 ${active ? "border-emerald-500 bg-emerald-500" : "border-gray-600"}`}>
                    {active && <div className="w-full h-full rounded-full bg-white scale-50" />}
                  </div>
                </div>
                <div className="space-y-1 text-xs">
                  <div className={active ? "text-emerald-300/70" : "text-gray-500"}>{forgeVersion}</div>
                  <div className={active ? "text-emerald-300/70" : "text-gray-500"}>{javaVersion}</div>
                </div>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-gray-500 mt-4">
          The selected version determines the Forge MDK, Gradle config, and Java code templates used when exporting.
        </p>
      </div>
    </div>
  );
}
