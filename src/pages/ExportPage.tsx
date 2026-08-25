import { useState } from "react";
import type { Project } from "@/lib/supabase";
import { PageHeader } from "@/components/PageHeader";
import { Hammer, Download, Loader2, FileCode2, CheckCircle2, AlertCircle, Package } from "lucide-react";
import { downloadProjectZip } from "@/lib/download";

interface ExportPageProps {
  project: Project;
}

interface ExportResult {
  filename: string;
  fileCount: number;
  files: string[];
}

export function ExportPage({ project }: ExportPageProps) {
  const [exporting, setExporting] = useState(false);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    setError(null);
    setResult(null);
    try {
      const r = await downloadProjectZip(project);
      setResult({
        filename: r.filename,
        fileCount: r.fileCount,
        files: r.files,
      });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const javaVersion = project.mc_version === "1.20.1" ? "Java 17" : "Java 8";
  const forgeVersion =
    project.mc_version === "1.12.2"
      ? "1.12.2-14.23.5.2860"
      : project.mc_version === "1.16.5"
      ? "1.16.5-36.2.39"
      : "1.20.1-47.2.0";

  return (
    <div className="max-w-4xl mx-auto px-6 py-10">
      <PageHeader
        title="Export Mod"
        subtitle="Generate a complete Forge project as a downloadable .zip"
        icon={<Hammer className="w-6 h-6" />}
      />

      {/* Summary card */}
      <div className="rounded-xl bg-gradient-to-br from-emerald-500/10 via-[#161b22] to-[#161b22] border border-emerald-500/20 p-6 mb-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <h3 className="text-lg font-bold text-white mb-1">{project.display_name}</h3>
            <p className="text-sm text-gray-400">
              {project.mod_id} · v{project.version}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-400 font-medium">
              MC {project.mc_version}
            </span>
            <span className="px-3 py-1 rounded-full bg-gray-800 border border-gray-700 text-xs text-gray-400 font-medium">
              {javaVersion}
            </span>
            <span className="px-3 py-1 rounded-full bg-gray-800 border border-gray-700 text-xs text-gray-400 font-medium">
              Forge {forgeVersion}
            </span>
          </div>
        </div>
      </div>

      {/* Build details */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="rounded-xl bg-[#161b22] border border-gray-800 p-5">
          <div className="flex items-center gap-3 mb-2">
            <Package className="w-5 h-5 text-emerald-400" />
            <span className="text-sm font-medium text-gray-300">Java sources</span>
          </div>
          <p className="text-xs text-gray-500">
            Main mod class, item/block registration, and per-item/block classes generated from templates.
          </p>
        </div>
        <div className="rounded-xl bg-[#161b22] border border-gray-800 p-5">
          <div className="flex items-center gap-3 mb-2">
            <FileCode2 className="w-5 h-5 text-emerald-400" />
            <span className="text-sm font-medium text-gray-300">Resources</span>
          </div>
          <p className="text-xs text-gray-500">
            Blockstates, models, language files, and recipe JSON for each version's resource layout.
          </p>
        </div>
        <div className="rounded-xl bg-[#161b22] border border-gray-800 p-5">
          <div className="flex items-center gap-3 mb-2">
            <Hammer className="w-5 h-5 text-emerald-400" />
            <span className="text-sm font-medium text-gray-300">Gradle build</span>
          </div>
          <p className="text-xs text-gray-500">
            Version-specific build.gradle, settings.gradle, and gradle.properties ready to compile.
          </p>
        </div>
      </div>

      {/* What's included */}
      <div className="rounded-xl bg-[#161b22] border border-gray-800 p-6 mb-6">
        <h4 className="text-sm font-semibold text-gray-300 mb-4">What you'll get in the .zip</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-6 text-sm">
          {[
            "src/main/java/ — Java source files",
            "src/main/resources/ — assets & data",
            "build.gradle — Gradle build script",
            project.mc_version !== "1.12.2" ? "META-INF/mods.toml — mod metadata" : "mcmod.info — mod metadata",
            "gradle.properties — build properties",
            "gradlew / gradlew.bat — wrapper launchers",
            "setup_gradle.sh — Linux/Mac wrapper setup",
            "setup_gradle.bat — Windows wrapper setup",
            "README.md — build instructions",
            project.mc_version === "1.20.1" ? "settings.gradle — project settings" : null,
          ].filter(Boolean).map((line, i) => (
            <div key={i} className="flex items-center gap-2 text-gray-400">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-mono text-xs">{line}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Action */}
      <div className="rounded-xl bg-[#161b22] border border-gray-800 p-6">
        <button
          onClick={handleExport}
          disabled={exporting}
          className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-white font-semibold transition-colors"
        >
          {exporting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Generating mod package...
            </>
          ) : (
            <>
              <Download className="w-5 h-5" />
              Generate & download .zip
            </>
          )}
        </button>

        {error && (
          <div className="mt-4 flex items-start gap-3 p-4 rounded-lg bg-red-500/10 border border-red-500/20 text-sm text-red-400">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium">Export failed</p>
              <p className="text-red-400/70 text-xs mt-1">{error}</p>
            </div>
          </div>
        )}

        {result && !error && (
          <div className="mt-4 space-y-4">
            <div className="flex items-start gap-3 p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-medium text-emerald-400">Export successful</p>
                <p className="text-sm text-gray-400 mt-1">
                  {result.filename} — {result.fileCount} files generated. Your download should have started.
                </p>
              </div>
            </div>

            <div>
              <button
                onClick={() => setPreviewOpen(!previewOpen)}
                className="text-sm text-gray-400 hover:text-emerald-400 transition-colors flex items-center gap-2"
              >
                <FileCode2 className="w-4 h-4" />
                {previewOpen ? "Hide" : "Show"} file list ({result.files.length})
              </button>
              {previewOpen && (
                <div className="mt-3 rounded-lg bg-[#0d1117] border border-gray-800 p-4 max-h-64 overflow-y-auto">
                  <ul className="space-y-1 text-xs font-mono text-gray-400">
                    {result.files.map((f, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="text-gray-600">{i + 1}.</span>
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="rounded-lg bg-[#0d1117] border border-gray-800 p-4">
              <h4 className="text-sm font-medium text-gray-300 mb-2">Next steps</h4>
              <ol className="space-y-2 text-sm text-gray-400">
                <li className="flex gap-2">
                  <span className="text-emerald-400 font-mono shrink-0">1.</span>
                  Unzip the downloaded file to a folder on your computer.
                </li>
                <li className="flex gap-2">
                  <span className="text-emerald-400 font-mono shrink-0">2.</span>
                  Run the setup script to download the Gradle wrapper: <code className="text-emerald-400 bg-gray-800 px-1.5 py-0.5 rounded">sh setup_gradle.sh</code> on Linux/Mac, or double-click <code className="text-emerald-400 bg-gray-800 px-1.5 py-0.5 rounded">setup_gradle.bat</code> on Windows.
                </li>
                <li className="flex gap-2">
                  <span className="text-emerald-400 font-mono shrink-0">3.</span>
                  Build the mod: <code className="text-emerald-400 bg-gray-800 px-1.5 py-0.5 rounded">./gradlew build</code> (Linux/Mac) or <code className="text-emerald-400 bg-gray-800 px-1.5 py-0.5 rounded">gradlew build</code> (Windows).
                </li>
                <li className="flex gap-2">
                  <span className="text-emerald-400 font-mono shrink-0">4.</span>
                  Find the compiled .jar in <code className="text-emerald-400 bg-gray-800 px-1.5 py-0.5 rounded">build/libs/</code> and drop it into your Minecraft <code className="text-emerald-400 bg-gray-800 px-1.5 py-0.5 rounded">mods/</code> folder.
                </li>
              </ol>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
