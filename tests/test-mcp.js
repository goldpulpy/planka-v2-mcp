import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { plankaRequest } from "../dist/common/utils.js";

// Run with npm run test:e2e against a disposable local Planka instance.
// All advertised operations go through MCP. Direct API calls manage test fixtures and verify cleanup.
const base = new URL(process.env.PLANKA_BASE_URL || "http://localhost:3000");
assert(
  ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname),
  "This workflow creates a temporary user and webhook on a local Planka instance.",
);
const client = new Client({ name: "workflow-check", version: "1.0.0" });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: ["dist/index.js"],
    env: { ...process.env, DOTENV_CONFIG_QUIET: "true" },
    stderr: "inherit",
  }),
);
const { tools } = await client.listTools();
const remaining = new Set(
  tools.flatMap(({ name, inputSchema }) =>
    inputSchema.properties.action.enum.map((action) => `${name}.${action}`),
  ),
);
const total = remaining.size;

console.log(tools.length, "tools", total, "actions");
const prefix = `mcp-test-${randomUUID().slice(0, 8)}`;
let projectId, hookId, userId;

const contains = (items, id) =>
  assert(
    items.some((x) => x.id === id),
    "Missing expected item",
  );
function tool(key) {
  const name = `mcp_kanban_${key}`;
  return async (action, args = {}, check = () => {}) => {
    const result = await client.callTool({ name, arguments: { action, ...args } });
    const content = result.content[0].text;
    if (result.isError) throw Error(`${name}.${action} ${content.slice(0, 450)}`);
    const data = JSON.parse(content);
    assert(data != null);
    check(data);
    remaining.delete(`${name}.${action}`);

    console.log("OK", key, action);
    return data;
  };
}
const manager = (resource) => tool(`${resource}_manager`);
const project = manager("project_board");
const list = manager("list");
const card = manager("card");
const stopwatch = tool("stopwatch");
const label = manager("label");
const taskList = manager("task_list");
const task = manager("task");
const comment = manager("comment");
const membership = manager("membership");
const cardMembership = manager("card_membership");
const filter = tool("board_filters");
const webhook = manager("webhook");
const remove = (fn, id) => fn("delete", { id }, (r) => assert.equal(r.success, true));
const expectError = (fn, action, args, re) => assert.rejects(fn(action, args), re);
try {
  await expectError(card, "create", { name: prefix }, /listId/);
  await expectError(task, "batch_create", { tasks: [] }, /tasks array/);
  await expectError(
    webhook,
    "create",
    { name: prefix, url: "https://example.invalid/" },
    /scope|projectId/,
  );
  projectId = (await project("create_project", { name: prefix, type: "private" })).id;
  await project("get_projects", {}, (r) => contains(r.items, projectId));
  await project("get_project", { id: projectId }, (r) => assert.equal(r.name, prefix));
  await project("update_project", { id: projectId, description: "Workflow run" }, (r) =>
    assert.equal(r.description, "Workflow run"),
  );
  const boardId = (await project("create_board", { projectId, name: prefix, position: 1000 })).id;
  await project("get_boards", { projectId }, (r) => contains(r, boardId));
  await project("get_board", { id: boardId }, (r) => assert.equal(r.id, boardId));
  await project(
    "update_board",
    { id: boardId, name: "Release", defaultView: "grid", showCardCounter: true },
    (r) => assert.equal(r.name, "Release"),
  );
  const lists = await list("get_all", { boardId });
  const archive = lists.find((x) => x.type === "archive");
  const backlog = lists.find((x) => x.name === "Backlog");
  const listId = (await list("create", { boardId, name: "QA", position: 900000 })).id;
  await list("get_one", { id: listId }, (r) => assert.equal(r.name, "QA"));
  await list("update", { id: listId, name: "Testing" }, (r) => assert.equal(r.name, "Testing"));
  await list("update", { id: listId, type: "closed" }, (r) => assert.equal(r.type, "closed"));
  await list("update", { id: listId, type: "active" }, (r) => assert.equal(r.type, "active"));
  const cardId = (
    await card("create", {
      listId: backlog.id,
      name: "Review change",
      position: 1000,
      type: "story",
    })
  ).id;
  await card("get_all", { listId: backlog.id }, (r) => contains(r, cardId));
  await card("get_one", { id: cardId }, (r) => assert.equal(r.id, cardId));
  await card(
    "update",
    { id: cardId, description: "Release candidate", dueDate: "2030-01-02T00:00:00.000Z" },
    (r) => assert.equal(r.description, "Release candidate"),
  );
  await card("update", { id: cardId, isCompleted: true }, (r) =>
    assert.equal(r.isDueCompleted, true),
  );
  await card("update", { id: cardId, isDueCompleted: false }, (r) =>
    assert.equal(r.isDueCompleted, false),
  );
  await card("move", { id: cardId, listId, position: 1000 }, (r) => assert.equal(r.listId, listId));
  const copy = await card("duplicate", { id: cardId, position: 2000 });
  assert.notEqual(copy.id, cardId);
  const compound = await card("create_with_tasks", {
    listId,
    name: "Ship",
    tasks: ["Build", "Deploy"],
    comment: "Ready",
    position: 3000,
  });
  assert.equal(compound.tasks.length, 2);
  await stopwatch("start", { id: cardId }, (r) => assert(r.stopwatch.startedAt));
  await stopwatch("get", { id: cardId }, (r) => assert.equal(r.isRunning, true));
  await stopwatch("stop", { id: cardId }, (r) => assert.equal(r.stopwatch.startedAt, null));
  await stopwatch("reset", { id: cardId });
  await stopwatch("get", { id: cardId }, (r) => assert.equal(r.total, 0));
  const labelId = (
    await label("create", { boardId, name: "Priority", color: "lagoon-blue", position: 900000 })
  ).id;
  await label("get_all", { boardId }, (r) => contains(r, labelId));
  await label("update", { id: labelId, name: "Urgent" }, (r) => assert.equal(r.name, "Urgent"));
  await label("add_to_card", { labelId, cardId });
  const taskListId = (await taskList("create", { cardId, name: "Steps", position: 1000 })).id;
  await taskList("get_all", { cardId }, (r) => contains(r, taskListId));
  await taskList("get_one", { id: taskListId }, (r) => assert.equal(r.id, taskListId));
  await taskList("update", { id: taskListId, name: "Checklist" }, (r) =>
    assert.equal(r.name, "Checklist"),
  );
  const taskId = (await task("create", { taskListId, name: "Review", position: 1000 })).id;
  await task("get_all", { taskListId }, (r) => contains(r, taskId));
  await task("get_all", { cardId }, (r) => contains(r, taskId));
  await task("get_one", { cardId, id: taskId }, (r) => assert.equal(r.id, taskId));
  await task("update", { id: taskId, name: "Approve" }, (r) => assert.equal(r.name, "Approve"));
  await task("complete_task", { id: taskId }, (r) => assert.equal(r.isCompleted, true));
  await task(
    "batch_create",
    {
      tasks: [
        { taskListId, name: "Verify" },
        { cardId, name: "Confirm" },
      ],
    },
    (r) => assert.equal(r.successes.length, 2),
  );
  const commentId = (await comment("create", { cardId, text: "Check this" })).id;
  await comment("get_all", { cardId }, (r) => contains(r, commentId));
  await comment("get_one", { cardId, id: commentId }, (r) => assert.equal(r.text, "Check this"));
  await comment("update", { cardId, id: commentId, text: "Approved" }, (r) =>
    assert.equal(r.text, "Approved"),
  );
  const body = new FormData();
  body.append("type", "file");
  body.append("name", "fixture.txt");
  body.append("file", new Blob(["test"], { type: "text/plain" }), "fixture.txt");
  const attachment = await plankaRequest(`/api/cards/${cardId}/attachments`, {
    method: "POST",
    body,
  });
  await card("get_details", { cardId }, (r) => {
    contains(r.taskItems, taskId);
    contains(r.comments, commentId);
    contains(r.attachments, attachment.item.id);
  });
  await plankaRequest(`/api/attachments/${attachment.item.id}`, { method: "DELETE" });
  await project(
    "get_board_summary",
    { boardId, includeComments: true, includeTaskDetails: true },
    (r) => {
      assert.equal(r.stats.urgentCount, 1);
      assert.equal(r.stats.testingCount, 3);
    },
  );
  await project("get_project_summary", { projectId }, (r) => {
    assert.equal(r.stats.boardCount, 1);
    assert.equal(r.stats.totalCards, 3);
  });
  await filter("filter", { boardId, search: "release candidate", labelIds: [labelId] }, (r) => {
    assert.equal(r.length, 1);
    contains(r, cardId);
  });
  await filter("save", { boardId, name: "Priority", labelIds: [labelId] });
  await filter("get_saved", { boardId }, (r) => assert.equal(r[0].name, "Priority"));
  await filter("filter", { boardId, name: "Priority" }, (r) => contains(r, cardId));
  await expectError(filter, "filter", { boardId, name: "Priority", search: "test" }, /either/);
  await filter("delete", { boardId, name: "Priority" });
  await expectError(filter, "filter", { boardId, name: "Priority" }, /not found/);
  await filter("filter", { boardId, excludedLabelIds: [labelId], noMember: true }, (r) =>
    assert.equal(r.length, 2),
  );
  await label("remove_from_card", { cardId, labelId });
  await remove(label, labelId);
  await remove(comment, commentId);
  await remove(task, taskId);
  await remove(taskList, taskListId);
  await card("update", { id: copy.id, isClosed: true }, (r) => assert.equal(r.listId, archive.id));
  await filter("filter", { boardId, listIds: [archive.id] }, (r) => contains(r, copy.id));
  await remove(card, copy.id);
  await remove(card, compound.card.id);
  const users = await cardMembership("get_users");
  const members = await membership("get_all", { boardId });
  const owner = users.find((x) => x.id === members[0].userId);
  for (const identity of [
    { userId: owner.id },
    { email: owner.email },
    { username: owner.username },
  ]) {
    if (!Object.values(identity)[0]) continue;
    await cardMembership("create", { cardId, ...identity });
    await cardMembership("get_all", { cardId }, (r) =>
      assert(r.some((x) => x.userId === owner.id)),
    );
    await filter("filter", { boardId, userIds: [owner.id] }, (r) => contains(r, cardId));
    await cardMembership("delete", { cardId, ...identity });
  }
  await remove(card, cardId);
  await remove(list, listId);
  await list("get_all", { boardId }, (r) => assert(!r.some((x) => x.id === listId)));
  hookId = (
    await webhook("create", { name: prefix, boardId, url: `https://example.invalid/${prefix}` })
  ).id;
  await webhook("get_all", {}, (r) => contains(r, hookId));
  await webhook("update", { id: hookId, name: `${prefix}-changed` }, (r) =>
    assert.equal(r.name, `${prefix}-changed`),
  );
  await expectError(webhook, "update", { id: hookId, boardId: null }, /allowUnscoped/);
  await remove(webhook, hookId);
  await webhook("get_all", {}, (r) => assert(!r.some((x) => x.id === hookId)));
  hookId = undefined;
  const username = prefix.replaceAll("-", "");
  const fixture = await plankaRequest("/api/users", {
    method: "POST",
    body: {
      name: prefix,
      username,
      email: `${username}@example.invalid`,
      password: randomUUID(),
      role: "boardUser",
    },
  });
  userId = fixture.item.id;
  const member = await membership("create", { boardId, projectId, userId, role: "viewer" });
  await membership("get_one", { boardId, id: member.id }, (r) => assert.equal(r.userId, userId));
  await membership("update", { id: member.id, role: "editor" }, (r) =>
    assert.equal(r.role, "editor"),
  );
  await remove(membership, member.id);
  await project("delete_board", { id: boardId }, (r) => assert.equal(r.success, true));
} finally {
  if (hookId) await remove(webhook, hookId).catch(console.error);
  if (projectId)
    await project("delete_project", { id: projectId }, (r) => assert.equal(r.success, true)).catch(
      console.error,
    );
  if (userId)
    await plankaRequest(`/api/users/${userId}`, { method: "DELETE" })
      .then(() => console.log("Removed test user"))
      .catch(console.error);
  await client.close();
  console.log("Passed", total - remaining.size, "of", total);
}
assert.equal(remaining.size, 0);
const projects = await plankaRequest("/api/projects");
assert(!projects.items.some((x) => x.id === projectId));
const accounts = await plankaRequest("/api/users");
assert(!accounts.items.some((x) => x.id === userId));
console.log("Verified project, webhook and user cleanup");
