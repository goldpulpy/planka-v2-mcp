import { z } from "zod";
import { PlankaCardSchema, PlankaListSchema } from "../common/types.js";
import { plankaRequest } from "../common/utils.js";

const ids = z.array(z.string().min(1)).optional();
export const BoardFilterSchema = z.object({
  listIds: ids.describe("Lists to search. By default, search active and closed lists"),
  userIds: ids.describe("Match any of these card members or task assignees"),
  noMember: z.boolean().optional().describe("Only cards without a card member"),
  labelIds: ids.describe("Match any of these labels"),
  excludedLabelIds: ids.describe("Exclude cards with any of these labels"),
  search: z.string().trim().max(128).optional().describe("Words to find in names or descriptions"),
});

type BoardFilter = z.infer<typeof BoardFilterSchema>;

const cardData = z.object({
  cards: z.array(PlankaCardSchema),
  cardMemberships: z.array(z.object({ cardId: z.string(), userId: z.string() })),
  cardLabels: z.array(z.object({ cardId: z.string(), labelId: z.string() })),
  taskLists: z.array(z.object({ id: z.string(), cardId: z.string() })),
  tasks: z.array(z.object({ taskListId: z.string(), assigneeUserId: z.string().nullish() })),
});

type CardData = z.infer<typeof cardData>;

function filterCards(data: CardData, filter: BoardFilter) {
  const members = new Set(data.cardMemberships.map(({ cardId }) => cardId));
  const assigned = new Set<string>();
  const included = new Set<string>();
  const excluded = new Set<string>();
  const userIds = new Set(filter.userIds);
  const labelIds = new Set(filter.labelIds);
  const excludedLabelIds = new Set(filter.excludedLabelIds);

  for (const { cardId, userId } of data.cardMemberships) {
    if (userIds.has(userId)) assigned.add(cardId);
  }
  const taskLists = new Map(data.taskLists.map(({ id, cardId }) => [id, cardId]));
  for (const task of data.tasks) {
    const cardId = taskLists.get(task.taskListId);
    if (cardId && task.assigneeUserId && userIds.has(task.assigneeUserId)) assigned.add(cardId);
  }
  for (const { cardId, labelId } of data.cardLabels) {
    if (labelIds.has(labelId)) included.add(cardId);
    if (excludedLabelIds.has(labelId)) excluded.add(cardId);
  }

  const words = filter.search?.toLowerCase().split(/[ ,;]+/) ?? [];
  return data.cards.filter((card) => {
    if (filter.noMember && members.has(card.id)) return false;
    if (userIds.size && !assigned.has(card.id)) return false;
    if (labelIds.size && !included.has(card.id)) return false;
    if (excluded.has(card.id)) return false;
    const text = `${card.name} ${card.description ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

// Archive and trash are omitted from board responses. Page only explicitly requested lists.
async function getEndlessCards(listId: string, filter: BoardFilter) {
  const page = z.object({
    items: z.array(PlankaCardSchema.extend({ listChangedAt: z.string() })),
    included: cardData.omit({ cards: true }),
  });
  const result: CardData["cards"] = [];
  const query = new URLSearchParams();
  while (true) {
    const path = `/api/lists/${listId}/cards`;
    const response = await plankaRequest(query.size ? `${path}?${query}` : path);
    const { items, included } = page.parse(response);
    result.push(...filterCards({ ...included, cards: items }, filter));
    const last = items.at(-1);
    if (!last || items.length < 50) return result;
    if (query.get("before[id]") === last.id) throw new Error("Planka repeated the same card page");
    query.set("before[id]", last.id);
    query.set("before[listChangedAt]", last.listChangedAt);
  }
}

export async function filterBoardCards(boardId: string, filter: BoardFilter) {
  const response = await plankaRequest(`/api/boards/${boardId}`);
  const { included } = z
    .object({
      included: cardData.extend({
        lists: z.array(PlankaListSchema.pick({ id: true, type: true })),
      }),
    })
    .parse(response);
  const selected = new Set(filter.listIds);
  const lists = included.lists.filter((list) => !selected.size || selected.has(list.id));
  if (selected.size > lists.length)
    throw new Error("A requested list does not belong to this board");

  const cards = filterCards(included, filter).filter(
    (card) => !selected.size || selected.has(card.listId),
  );
  if (selected.size) {
    for (const list of lists) {
      if (list.type === "archive" || list.type === "trash") {
        cards.push(...(await getEndlessCards(list.id, filter)));
      }
    }
  }
  return cards;
}

// The browser's saved filters live in localStorage. Keep MCP presets private to this process.
const savedFilters = new Map<string, Map<string, BoardFilter>>();

export function saveFilter(boardId: string, name: string, filter: BoardFilter) {
  const filters = savedFilters.get(boardId) ?? new Map<string, BoardFilter>();
  filters.set(name, filter);
  savedFilters.set(boardId, filters);
  return { name, filter };
}

export function getSavedFilters(boardId: string) {
  return Array.from(savedFilters.get(boardId) ?? [], ([name, filter]) => ({ name, filter }));
}

export function getSavedFilter(boardId: string, name: string) {
  const filter = savedFilters.get(boardId)?.get(name);
  if (!filter) throw new Error("Saved filter not found for this board");
  return filter;
}

export function deleteFilter(boardId: string, name: string) {
  if (!savedFilters.get(boardId)?.delete(name))
    throw new Error("Saved filter not found for this board");
  return { success: true };
}
