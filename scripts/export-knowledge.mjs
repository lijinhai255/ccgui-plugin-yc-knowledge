import { DatabaseSync } from "node:sqlite";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const workspace = resolve(process.argv[2] || ".");
const database = new DatabaseSync(join(homedir(), ".ccgui-next", "app.db"), { readOnly: true });
const row = database.prepare("SELECT value FROM plugin_kv WHERE plugin_id=? AND key=?").get("project-knowledge", "knowledge:v1");
database.close();
const project = row && JSON.parse(row.value).knowledge?.[workspace];
if (!project) throw Error("旧插件没有此项目，请核对项目绝对路径");
const notes = project.notes.map(({ text }) => ({ text }));
const todos = project.todos.map(({ text, done }) => ({ text, done }));
process.stdout.write(JSON.stringify({ workspace, notes, todos, plan: project.plan || "" }));
