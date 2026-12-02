import { existsSync, mkdirSync, readFileSync, renameSync, copyFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { getDemoDb, restoreDemoDb } from "@/lib/demo/store";

/**
 * Keeps the in-memory store alive across restarts by saving a JSON snapshot.
 * Location: PICKAPP_DATA_FILE (default `.data/demo-db.json` inside apps/backend); set it to `off` to disable.
 * Delete the file to start again from the sample stores. Changes are written about once a second and on exit.
 */
export function enableDemoPersistence() {
  const configured = process.env.PICKAPP_DATA_FILE?.trim();
  if (configured?.toLowerCase() === "off") return;
  const file = path.resolve(configured || path.join(process.cwd(), ".data", "demo-db.json"));

  let last = "";
  if (existsSync(file)) {
    try {
      const raw = readFileSync(file, "utf8");
      if (restoreDemoDb(JSON.parse(raw))) {
        last = JSON.stringify(getDemoDb());
        console.log(`Restored saved data from ${file}`);
      } else {
        throw new Error("unexpected shape");
      }
    } catch (error) {
      // Never overwrite something we could not read: keep a copy and start from the sample data.
      const backup = `${file}.unreadable-${Date.now()}`;
      copyFileSync(file, backup);
      console.warn(`Could not read ${file} (${error instanceof Error ? error.message : "error"}). Copy kept at ${backup}; starting from sample data.`);
    }
  }

  const save = () => {
    const json = JSON.stringify(getDemoDb());
    if (json === last) return;
    mkdirSync(path.dirname(file), { recursive: true });
    const temporary = `${file}.tmp`;
    writeFileSync(temporary, json);
    renameSync(temporary, file); // atomic: a crash never leaves half a file
    last = json;
  };

  setInterval(() => {
    try {
      save();
    } catch (error) {
      console.error("Could not save data", error);
    }
  }, 1000).unref();
  process.on("exit", () => {
    try {
      save();
    } catch {
      // nothing else to do while exiting
    }
  });
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, () => process.exit(0));
  console.log(`Saving data to ${file}`);
}
