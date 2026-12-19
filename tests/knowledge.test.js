import test from "node:test";
import assert from "node:assert/strict";
import React, { act } from "react";
import { JSDOM } from "jsdom";
import { readFileSync } from "node:fs";

test("知识库：外部编辑冲突、按项目和会话隔离、移除上下文", async context => {
  const source = readFileSync("dist/main.js");
  const { default: activate } = await import("data:text/javascript;base64," + source.toString("base64"));
  const { window } = new JSDOM("<main></main>");
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.querySelector("main"));
  context.after(() => { act(() => root.unmount()); window.close(); });
  let panel, before, session;
  const files = new Map(), storage = new Map();
  activate({
    react: React,
    storage: { get: async key => storage.get(key), set: async (key,value) => storage.set(key,value) },
    documentStorage: {
      getLocation: async () => ({ path: "/library" }),
      list: async () => [...files.keys()],
      readText: async path => files.get(path) ?? null,
      async writeTextAtomic(path,content,version) {
        if ((files.get(path)?.version ?? null) !== version) throw Error("conflict");
        files.set(path, { content, version: "1" });
        return { version: "1" };
      }
    },
    ui: { registerPanelTab: def => panel = def.component, registerComposerStatusItem() {} },
    events: { on: (name,handler) => session = handler },
    hooks: { registerTurnHooks: hooks => before = hooks.beforeTurn }
  });
  const path = "/first/demo";
  const turn = (workspace = path, id = "one") => before({ workspace: { path: workspace }, engine: "codex", sessionId: id });
  const click = async label => act(async () => [...document.querySelectorAll("button")].find(button => button.textContent === label).click());
  const type = async text => act(async () => {
    const field = document.querySelector("textarea");
    Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype,"value").set.call(field,text);
    field.dispatchEvent(new window.Event("input", { bubbles:true }));
  });
  session({ engine: "codex", sessionId: "one" });
  await act(async () => root.render(React.createElement(panel,{workspacePath:path})));
  await click("新建笔记");
  await type("原文");
  await click("保存");
  const [file] = files.keys();
  assert.match(file,/笔记\/.+\.md$/);
  await click("加入上下文");
  assert.match(JSON.stringify(await turn()),/原文/);
  assert.equal(await turn("/second/demo"),undefined);
  assert.equal(await turn(path,"two"),undefined);
  await click("编辑");
  await type("新草稿");
  files.set(file,{ content:"外部编辑",version:"2" });
  await click("保存");
  assert.equal(files.get(file).content,"外部编辑");
  assert.equal(document.querySelector("textarea").value,"新草稿");
  await click("取消");
  await click("刷新");
  assert.match(JSON.stringify(await turn()),/外部编辑/);
  await click("移出上下文");
  assert.equal(await turn(),undefined);
  await click("导入项目知识");
  const legacy = { workspace:path, notes:[{text:"旧笔记"}], todos:[{text:"检查",done:false}], plan:"上线" };
  await type(JSON.stringify({ ...legacy, workspace:"/second/demo" }));
  await click("保存");
  assert.equal(files.size,1);
  await type(JSON.stringify(legacy));
  await click("保存");
  assert.equal(files.size,4);
  await click("待办");
  await act(async () => document.querySelector('input[type="checkbox"]').click());
  assert.ok([...files.values()].some(file => file.content === "- [x] 检查"));
  await click("导入项目知识");
  await type(JSON.stringify(legacy));
  await click("保存");
  assert.match(document.body.textContent,/已有不同内容/);
  assert.equal(files.size,4);
});
