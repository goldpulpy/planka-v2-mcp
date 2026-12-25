import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import {
  board,
  boardMembership,
  card,
  cardMembership,
  comment,
  label,
  list,
  project,
  taskList,
} from "./fixtures.js";

type PlankaRequest = (path: string, options?: Record<string, unknown>) => Promise<unknown>;

const plankaRequest = jest.fn<PlankaRequest>();

jest.unstable_mockModule("../common/utils.js", () => ({
  getUserIdByEmail: jest.fn(),
  plankaRequest,
}));

const projects = await import("../operations/projects.js");
const lists = await import("../operations/lists.js");
const labels = await import("../operations/labels.js");
const comments = await import("../operations/comments.js");
const users = await import("../operations/users.js");
const webhooks = await import("../operations/webhooks.js");
const filters = await import("../tools/board-filters.js");
const cards = await import("../operations/cards.js");
const cardMemberships = await import("../operations/cardMemberships.js");
const taskLists = await import("../operations/taskLists.js");
const tasks = await import("../operations/tasks.js");
const boardMemberships = await import("../operations/boardMemberships.js");

describe("operation CRUD wrappers", () => {
  beforeEach(() => {
    plankaRequest.mockReset();
  });

  test("project operations call the expected endpoints and shape responses", async () => {
    plankaRequest
      .mockResolvedValueOnce({ items: [project] })
      .mockResolvedValueOnce({ item: project })
      .mockResolvedValueOnce({ item: { ...project, type: "private" } })
      .mockResolvedValueOnce({ item: { ...project, name: "Renamed" } })
      .mockResolvedValueOnce({});

    await expect(projects.getProjects(2, 150)).resolves.toEqual({
      items: [project],
    });
    await expect(projects.getProject("project-1")).resolves.toEqual(project);
    await expect(
      projects.createProject({ name: "Project", type: "private" }),
    ).resolves.toMatchObject({
      name: "Project",
    });
    await expect(projects.updateProject("project-1", { name: "Renamed" })).resolves.toMatchObject({
      name: "Renamed",
    });
    await expect(projects.deleteProject("project-1")).resolves.toEqual({
      success: true,
    });

    expect(plankaRequest).toHaveBeenNthCalledWith(1, "/api/projects?page=2&perPage=100", {
      method: "GET",
    });
    expect(plankaRequest).toHaveBeenNthCalledWith(3, "/api/projects", {
      method: "POST",
      body: { name: "Project", type: "private" },
    });
    expect(plankaRequest).toHaveBeenNthCalledWith(5, "/api/projects/project-1", {
      method: "DELETE",
    });
  });

  test("list operations read included lists and default new lists to active", async () => {
    plankaRequest
      .mockResolvedValueOnce({ item: list })
      .mockResolvedValueOnce({ included: { lists: [list] } })
      .mockResolvedValueOnce({ item: { ...list, name: "Doing" } })
      .mockResolvedValueOnce({ item: { ...list, name: "Done" } })
      .mockResolvedValueOnce({});

    await expect(lists.createList({ boardId: "board-1", name: "Backlog" })).resolves.toEqual(list);
    await expect(lists.getLists("board-1")).resolves.toEqual([list]);
    await expect(lists.getList("list-1")).resolves.toMatchObject({
      id: "list-1",
    });
    await expect(lists.updateList("list-1", { name: "Done" })).resolves.toMatchObject({
      name: "Done",
    });
    await expect(lists.deleteList("list-1")).resolves.toEqual({
      success: true,
    });

    expect(plankaRequest).toHaveBeenNthCalledWith(1, "/api/boards/board-1/lists", {
      method: "POST",
      body: { name: "Backlog", position: undefined, type: "active" },
    });
  });

  test("label operations cover CRUD and card label endpoints", async () => {
    plankaRequest
      .mockResolvedValueOnce({ item: label })
      .mockResolvedValueOnce({ included: { labels: [label] } })
      .mockResolvedValueOnce({ item: label })
      .mockResolvedValueOnce({ item: { ...label, name: "Urgent" } })
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({})
      .mockResolvedValueOnce({});

    await expect(
      labels.createLabel({
        boardId: "board-1",
        name: "Bug",
        color: "berry-red",
      }),
    ).resolves.toEqual(label);
    await expect(labels.getLabels("board-1")).resolves.toEqual([label]);
    await expect(labels.getLabel("label-1")).resolves.toEqual(label);
    await expect(labels.updateLabel("label-1", { name: "Urgent" })).resolves.toMatchObject({
      name: "Urgent",
    });
    await expect(labels.deleteLabel("label-1")).resolves.toEqual({
      success: true,
    });
    await expect(labels.addLabelToCard("card-1", "label-1")).resolves.toEqual({
      success: true,
    });
    await expect(labels.removeLabelFromCard("card-1", "label-1")).resolves.toEqual({
      success: true,
    });

    expect(plankaRequest).toHaveBeenNthCalledWith(1, "/api/boards/board-1/labels", {
      method: "POST",
      body: { name: "Bug", color: "berry-red", position: 65535 },
    });
    expect(plankaRequest).toHaveBeenNthCalledWith(
      7,
      "/api/cards/card-1/card-labels/labelId:label-1",
      { method: "DELETE" },
    );
  });

  test("comment operations filter by card and use comment mutation endpoints", async () => {
    plankaRequest
      .mockResolvedValueOnce({ item: comment })
      .mockResolvedValueOnce({ items: [comment] })
      .mockResolvedValueOnce({ items: [comment] })
      .mockResolvedValueOnce({ item: { ...comment, text: "Updated" } })
      .mockResolvedValueOnce({});

    await expect(comments.createComment({ cardId: "card-1", text: "Looks good" })).resolves.toEqual(
      comment,
    );
    await expect(comments.getComments("card-1")).resolves.toEqual([comment]);
    await expect(comments.getComment("card-1", "comment-1")).resolves.toEqual(comment);
    await expect(comments.updateComment("comment-1", { text: "Updated" })).resolves.toMatchObject({
      text: "Updated",
    });
    await expect(comments.deleteComment("comment-1")).resolves.toEqual({
      success: true,
    });

    expect(plankaRequest).toHaveBeenNthCalledWith(1, "/api/cards/card-1/comments", {
      method: "POST",
      body: { text: "Looks good" },
    });
  });

  test.each([50, 51])("getComments returns all %i comments in order", async (count) => {
    const items = Array.from({ length: count }, (_, index) => ({
      ...comment,
      id: String(100 - index),
    }));
    plankaRequest
      .mockResolvedValueOnce({ items: items.slice(0, 50) })
      .mockResolvedValueOnce({ items: items.slice(50) });

    await expect(comments.getComments(card.id)).resolves.toEqual(items);
    expect(plankaRequest).toHaveBeenNthCalledWith(2, "/api/cards/card-1/comments?beforeId=51");
    expect(plankaRequest).toHaveBeenCalledTimes(2);
  });

  test("getComments rejects a repeated page instead of returning partial results", async () => {
    const items = Array.from({ length: 50 }, (_, index) => ({
      ...comment,
      id: String(100 - index),
    }));
    plankaRequest.mockResolvedValue({ items });
    await expect(comments.getComments(card.id)).rejects.toThrow("repeated the same comment page");
    expect(plankaRequest).toHaveBeenCalledTimes(2);
  });

  test("description mentions resolve board members and preserve other text", async () => {
    const description = "Ask @SAM. @sam.smith. @other or email sam@example.test. @[sam](user-1)";
    const expected =
      "Ask @[sam](user-1). @[sam.smith](user-3). @other or email sam@example.test. @[sam](user-1)";
    plankaRequest
      .mockResolvedValueOnce({ item: list })
      .mockResolvedValueOnce({
        item: board,
        included: {
          boardMemberships: [boardMembership, { userId: "user-3" }],
          users: [
            { id: "user-1", username: "sam" },
            { id: "user-2", username: "other" },
            { id: "user-3", username: "sam.smith" },
          ],
        },
      })
      .mockResolvedValueOnce({ item: { ...card, description: expected } });

    await cards.createCard({ listId: list.id, name: card.name, type: "project", description });
    expect(plankaRequest).toHaveBeenNthCalledWith(3, "/api/lists/list-1/cards", {
      method: "POST",
      body: expect.objectContaining({ description: expected }),
    });
  });

  test("replies find the author on an older page and post a mention on the same card", async () => {
    plankaRequest
      .mockResolvedValueOnce({ items: [{ ...comment, id: "newer" }] })
      .mockResolvedValueOnce({
        items: [{ ...comment, userId: "user-1" }],
        included: { users: [{ id: "user-1", username: "sam" }] },
      })
      .mockResolvedValueOnce({ item: comment });

    await comments.createComment({ cardId: card.id, replyToId: comment.id, text: "Thanks" });
    expect(plankaRequest).toHaveBeenNthCalledWith(2, "/api/cards/card-1/comments?beforeId=newer");
    expect(plankaRequest).toHaveBeenNthCalledWith(3, "/api/cards/card-1/comments", {
      method: "POST",
      body: { text: "@[sam](user-1) Thanks" },
    });
  });

  test("a reply to an author without a username fails before posting", async () => {
    plankaRequest.mockResolvedValueOnce({
      items: [{ ...comment, userId: "user-1" }],
      included: { users: [{ id: "user-1", username: null }] },
    });
    await expect(
      comments.createComment({
        cardId: card.id,
        replyToId: comment.id,
        text: "Thanks",
      }),
    ).rejects.toThrow("no username");
    expect(plankaRequest).toHaveBeenCalledTimes(1);
  });

  test("scoped webhooks reject older servers and omit returned access tokens", async () => {
    const options = { name: "Updates", url: "https://example.test/hook", projectId: project.id };
    plankaRequest
      .mockResolvedValueOnce({ item: { version: "2.2.1" } })
      .mockResolvedValueOnce({ item: { version: "2.3.1" } })
      .mockResolvedValueOnce({ item: { ...options, id: "hook-1", accessToken: "secret" } });

    await expect(webhooks.createWebhook(options)).rejects.toThrow("require Planka 2.3");
    expect(plankaRequest).toHaveBeenCalledTimes(1);
    await expect(webhooks.createWebhook(options)).resolves.toEqual({ ...options, id: "hook-1" });
    expect(plankaRequest).toHaveBeenNthCalledWith(3, "/api/webhooks", {
      method: "POST",
      body: options,
    });
  });

  test("removing the last webhook scope requires explicit opt-in", async () => {
    const hook = { id: "hook-1", boardId: board.id };
    const options = { boardId: null };
    const bootstrap = { item: { version: "2.3.1" } };
    plankaRequest
      .mockResolvedValueOnce(bootstrap)
      .mockResolvedValueOnce({ items: [hook] })
      .mockResolvedValueOnce(bootstrap)
      .mockResolvedValueOnce({ item: { ...hook, ...options } });

    await expect(webhooks.updateWebhook(hook.id, options)).rejects.toThrow("allowUnscoped");
    expect(plankaRequest).toHaveBeenCalledTimes(2);
    await expect(webhooks.updateWebhook(hook.id, options, true)).resolves.toMatchObject(options);
    expect(plankaRequest).toHaveBeenNthCalledWith(4, "/api/webhooks/hook-1", {
      method: "PATCH",
      body: options,
    });
  });

  test("a webhook can lose one scope while retaining another", async () => {
    const hook = { id: "hook-1", boardId: board.id, projectId: project.id };
    plankaRequest
      .mockResolvedValueOnce({ item: { version: "2.3.1" } })
      .mockResolvedValueOnce({ items: [hook] })
      .mockResolvedValueOnce({ item: { ...hook, boardId: null } });

    await expect(webhooks.updateWebhook(hook.id, { boardId: null })).resolves.toEqual({
      ...hook,
      boardId: null,
    });
  });

  test("board filters combine list, membership, task assignee and label criteria", async () => {
    plankaRequest.mockResolvedValue({
      included: {
        lists: [
          list,
          { id: "list-2", type: "closed" },
          { id: "archive", type: "archive", name: null },
        ],
        cards: [
          card,
          { ...card, id: "assigned" },
          { ...card, id: "blocked" },
          { ...card, id: "elsewhere", listId: "list-2" },
        ],
        cardMemberships: [{ cardId: "assigned", userId: "user-1" }],
        cardLabels: [{ cardId: "blocked", labelId: "red" }],
        taskLists: [taskList],
        tasks: [{ taskListId: taskList.id, assigneeUserId: "user-1" }],
      },
    });
    await expect(filters.filterBoardCards(board.id, { userIds: ["user-1"] })).resolves.toEqual([
      card,
      { ...card, id: "assigned" },
    ]);
    const filter = { listIds: [list.id], noMember: true, excludedLabelIds: ["red"] };
    filters.saveFilter(board.id, "Open", filter);
    expect(filters.getSavedFilters("other-board")).toEqual([]);
    await expect(
      filters.filterBoardCards(board.id, filters.getSavedFilter(board.id, "Open")),
    ).resolves.toEqual([card]);
    filters.deleteFilter(board.id, "Open");
    expect(filters.getSavedFilters(board.id)).toEqual([]);
  });

  test("user operations return parsed users with pagination defaults", async () => {
    const user = { id: "user-1", email: "user@example.test", name: "User" };
    plankaRequest.mockResolvedValueOnce({ items: [user] }).mockResolvedValueOnce({ item: user });

    await expect(users.getUsers()).resolves.toEqual([user]);
    await expect(users.getUser("user-1")).resolves.toEqual(user);

    expect(plankaRequest).toHaveBeenNthCalledWith(1, "/api/users?page=1&perPage=100");
    expect(plankaRequest).toHaveBeenNthCalledWith(2, "/api/users/user-1");
  });

  test("card membership operations use included data and relationship endpoints", async () => {
    plankaRequest
      .mockResolvedValueOnce({
        included: { cardMemberships: [cardMembership] },
      })
      .mockResolvedValueOnce({ item: cardMembership })
      .mockResolvedValueOnce({});

    await expect(cardMemberships.getCardMemberships("card-1")).resolves.toEqual([cardMembership]);
    await expect(cardMemberships.createCardMembership("card-1", "user-1")).resolves.toEqual(
      cardMembership,
    );
    await expect(cardMemberships.deleteCardMembership("card-1", "user-1")).resolves.toEqual({
      success: true,
    });

    expect(plankaRequest).toHaveBeenNthCalledWith(2, "/api/cards/card-1/card-memberships", {
      method: "POST",
      body: { userId: "user-1" },
    });
    expect(plankaRequest).toHaveBeenNthCalledWith(
      3,
      "/api/cards/card-1/card-memberships/userId:user-1",
      { method: "DELETE" },
    );
  });

  test("task creation stops before writing if the card lookup fails or omits task lists", async () => {
    plankaRequest
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ item: card, included: {} });
    const options = { cardId: card.id, name: "Task" };
    await expect(tasks.createTask(options)).rejects.toThrow("offline");
    await expect(tasks.createTask(options)).rejects.toThrow("taskLists");
    expect(plankaRequest.mock.calls).toEqual([["/api/cards/card-1"], ["/api/cards/card-1"]]);
  });

  test("task list operations use card and task-list endpoints", async () => {
    plankaRequest
      .mockResolvedValueOnce({ item: taskList })
      .mockResolvedValueOnce({ included: { taskLists: [taskList] } })
      .mockResolvedValueOnce({ item: taskList })
      .mockResolvedValueOnce({ item: { ...taskList, name: "Checklist" } })
      .mockResolvedValueOnce({});

    await expect(taskLists.createTaskList({ cardId: "card-1", name: "Tasks" })).resolves.toEqual(
      taskList,
    );
    await expect(taskLists.getTaskLists("card-1")).resolves.toEqual([taskList]);
    await expect(taskLists.getTaskList("task-list-1")).resolves.toEqual(taskList);
    await expect(
      taskLists.updateTaskList("task-list-1", { name: "Checklist" }),
    ).resolves.toMatchObject({
      name: "Checklist",
    });
    await expect(taskLists.deleteTaskList("task-list-1")).resolves.toEqual({
      success: true,
    });

    expect(plankaRequest).toHaveBeenNthCalledWith(1, "/api/cards/card-1/task-lists", {
      method: "POST",
      body: { name: "Tasks", position: 65535 },
    });
  });

  test("board memberships read included memberships and mutate by ID", async () => {
    plankaRequest
      .mockResolvedValueOnce({ item: boardMembership })
      .mockResolvedValueOnce({
        included: { boardMemberships: [boardMembership] },
      })
      .mockResolvedValueOnce({
        included: { boardMemberships: [boardMembership] },
      })
      .mockResolvedValueOnce({ item: { ...boardMembership, role: "viewer" } })
      .mockResolvedValueOnce({});

    await expect(
      boardMemberships.createBoardMembership({
        boardId: "board-1",
        projectId: "project-1",
        userId: "user-1",
        role: "editor",
      }),
    ).resolves.toEqual(boardMembership);
    await expect(boardMemberships.getBoardMemberships("board-1")).resolves.toEqual([
      boardMembership,
    ]);
    await expect(
      boardMemberships.getBoardMembership("board-1", "board-membership-1"),
    ).resolves.toEqual(boardMembership);
    await expect(
      boardMemberships.updateBoardMembership("board-membership-1", {
        id: "ignored",
        role: "viewer",
      }),
    ).resolves.toMatchObject({ role: "viewer" });
    await expect(boardMemberships.deleteBoardMembership("board-membership-1")).resolves.toEqual({
      success: true,
    });

    expect(plankaRequest).toHaveBeenNthCalledWith(1, "/api/boards/board-1/board-memberships", {
      method: "POST",
      body: { boardId: "board-1", userId: "user-1", role: "editor" },
    });
    expect(plankaRequest).toHaveBeenNthCalledWith(4, "/api/board-memberships/board-membership-1", {
      method: "PATCH",
      body: { role: "viewer" },
    });
  });
});
