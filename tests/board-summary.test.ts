import { beforeEach, describe, expect, jest, test } from "@jest/globals";
import { board, card, comment, label, list, task, taskList } from "./fixtures.js";

const plankaRequest = jest.fn<(path: string) => Promise<unknown>>();

jest.unstable_mockModule("../common/utils.js", () => ({
  plankaRequest,
  getUserIdByEmail: jest.fn(),
}));

const { getBoardSummary, getBoardSummarySchema } = await import("../tools/board-summary.js");

describe("getBoardSummary", () => {
  beforeEach(() => {
    plankaRequest.mockReset();
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  test("defaults optional schema flags to false", () => {
    expect(getBoardSummarySchema.parse({ boardId: "board-1" })).toEqual({
      boardId: "board-1",
      includeTaskDetails: false,
      includeComments: false,
    });
  });

  test("aggregates lists, cards, labels, tasks, comments, and workflow statistics", async () => {
    const doneList = { ...list, id: "list-2", name: "Done" };
    const testingList = { ...list, id: "list-3", name: "Testing" };
    const bugLabel = { ...label, id: "label-bug", name: "Bug" };
    const urgentLabel = { ...label, id: "label-urgent", name: "Urgent" };
    const responses = new Map<string, unknown>([
      [
        "/api/boards/board-1",
        {
          item: board,
          included: {
            lists: [list, doneList, testingList],
            labels: [bugLabel, urgentLabel],
            cardLabels: [
              { cardId: card.id, labelId: bugLabel.id },
              { cardId: card.id, labelId: urgentLabel.id },
              { cardId: "card-3", labelId: bugLabel.id },
              { cardId: "other-card", labelId: urgentLabel.id },
            ],
          },
        },
      ],
      ["/api/lists/list-1/cards", { items: [card] }],
      ["/api/lists/list-2/cards", { items: [{ ...card, id: "card-2", listId: doneList.id }] }],
      ["/api/lists/list-3/cards", { items: [{ ...card, id: "card-3", listId: testingList.id }] }],
      ["/api/cards/card-1", { included: { taskLists: [taskList] } }],
      ["/api/cards/card-2", { included: { taskLists: [] } }],
      ["/api/cards/card-3", { included: { taskLists: [] } }],
      [
        "/api/task-lists/task-list-1",
        {
          included: { tasks: [task, { ...task, id: "task-2", isCompleted: true }] },
        },
      ],
      ["/api/cards/card-1/comments", { items: [comment] }],
      ["/api/cards/card-2/comments", { items: [] }],
      ["/api/cards/card-3/comments", { items: [] }],
    ]);
    plankaRequest.mockImplementation(async (path) => responses.get(path));

    const summary = await getBoardSummary({
      boardId: "board-1",
      includeTaskDetails: true,
      includeComments: true,
    });

    expect(summary.stats).toEqual({
      totalCards: 3,
      backlogCount: 1,
      inProgressCount: 0,
      testingCount: 1,
      doneCount: 1,
      urgentCount: 1,
      bugCount: 2,
      completionPercentage: 33,
    });
    expect(summary.workflowState).toEqual({
      hasCardsInBacklog: true,
      hasCardsInProgress: false,
      hasCardsInTesting: true,
      nextActionSuggestion: "Review cards in Testing that need feedback",
    });
    expect(summary.lists[0]?.cards[0]?.tasks).toEqual({
      items: [task, { ...task, id: "task-2", isCompleted: true }],
      total: 2,
      completed: 1,
      completionPercentage: 50,
    });
    expect(summary.lists[0]?.cards[0]?.comments).toEqual([comment]);
  });

  test("omits task and comment details unless requested", async () => {
    plankaRequest
      .mockResolvedValueOnce({
        item: board,
        included: { lists: [list], labels: [], cardLabels: [] },
      })
      .mockResolvedValueOnce({ items: [card] });

    const summary = await getBoardSummary({
      boardId: "board-1",
      includeTaskDetails: false,
      includeComments: false,
    });

    expect(summary.lists[0]?.cards[0]).toMatchObject({ id: "card-1" });
    expect(summary.lists[0]?.cards[0]?.tasks).toBeUndefined();
    expect(summary.lists[0]?.cards[0]?.comments).toBeUndefined();
    expect(plankaRequest).toHaveBeenCalledTimes(2);
  });

  test("includes unnamed archive and trash lists returned by Planka", async () => {
    const systemLists = ["archive", "trash"].map((type) => ({
      ...list,
      id: type,
      type,
      name: null,
      position: null,
    }));
    plankaRequest
      .mockResolvedValueOnce({
        item: board,
        included: { lists: systemLists, labels: [], cardLabels: [] },
      })
      .mockResolvedValue({ items: [] });

    const summary = await getBoardSummary(getBoardSummarySchema.parse({ boardId: board.id }));

    expect(summary.lists).toEqual(
      systemLists.map((systemList) => ({ ...systemList, cards: [], cardCount: 0 })),
    );
  });

  test("rejects a summary when a list lookup fails", async () => {
    plankaRequest
      .mockResolvedValueOnce({
        item: board,
        included: { lists: [list], labels: [], cardLabels: [] },
      })
      .mockRejectedValueOnce(new Error("offline"));

    await expect(
      getBoardSummary(getBoardSummarySchema.parse({ boardId: board.id })),
    ).rejects.toThrow("offline");
  });

  test("throws when the board cannot be found", async () => {
    plankaRequest.mockRejectedValueOnce(new Error("Board not found"));

    await expect(
      getBoardSummary(getBoardSummarySchema.parse({ boardId: "missing-board" })),
    ).rejects.toThrow("Board not found");
  });
});
