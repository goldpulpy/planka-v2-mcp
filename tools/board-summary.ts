import { z } from "zod";
import { PlankaCardLabelSchema, PlankaLabelSchema, PlankaListSchema } from "../common/types.js";
import { getBoardWithIncluded } from "../operations/boards.js";
import { getCards } from "../operations/cards.js";
import { getComments } from "../operations/comments.js";
import { getTasks } from "../operations/tasks.js";

/**
 * Zod schema for the getBoardSummary function parameters
 * @property {string} boardId - The ID of the board to get a summary for
 * @property {boolean} [includeTaskDetails=false] - Whether to include detailed task information for each card
 * @property {boolean} [includeComments=false] - Whether to include comments for each card
 */
export const getBoardSummarySchema = z.object({
  boardId: z.string().describe("The ID of the board to get a summary for"),
  includeTaskDetails: z
    .boolean()
    .optional()
    .default(false)
    .describe("Whether to include detailed task information for each card"),
  includeComments: z
    .boolean()
    .optional()
    .default(false)
    .describe("Whether to include comments for each card"),
});

/**
 * Type definition for getBoardSummary parameters
 */
export type GetBoardSummaryParams = z.infer<typeof getBoardSummarySchema>;

const BoardSummaryIncludedSchema = z.object({
  lists: z.array(PlankaListSchema),
  labels: z.array(PlankaLabelSchema),
  cardLabels: z.array(PlankaCardLabelSchema.pick({ cardId: true, labelId: true })),
});

/**
 * Retrieves a comprehensive summary of a board including lists, cards, tasks, and statistics
 *
 * This function aggregates data from multiple sources to provide a complete view of a board,
 * including its lists, cards, tasks, and labels. It also calculates various statistics and
 * provides workflow state analysis.
 *
 * @param {GetBoardSummaryParams} params - Parameters for retrieving board summary
 * @param {string} params.boardId - The ID of the board to get a summary for
 * @param {boolean} [params.includeTaskDetails=false] - Whether to include detailed task information for each card
 * @param {boolean} [params.includeComments=false] - Whether to include comments for each card
 * @returns {Promise<object>} Comprehensive board summary including lists, cards, tasks, statistics, and workflow state
 * @throws {Error} If the board is not found
 */
export async function getBoardSummary(params: GetBoardSummaryParams) {
  const { boardId, includeTaskDetails, includeComments } = params;

  try {
    const { item: board, included } = await getBoardWithIncluded(boardId);
    const { lists, labels, cardLabels } = BoardSummaryIncludedSchema.parse(included);

    // Get all cards for each list
    const listsWithCards = await Promise.all(
      lists.map(async (list) => {
        const listCards = await getCards(list.id);

        // Get tasks for each card if requested
        const cardsWithDetails = await Promise.all(
          listCards.map(async (card) => {
            const taskDetails = includeTaskDetails ? await getTasks(card.id) : [];
            const cardComments = includeComments ? await getComments(card.id) : undefined;

            // Calculate task completion percentage
            const completedTasks = taskDetails.filter((task) => task.isCompleted).length;
            const totalTasks = taskDetails.length;
            const completionPercentage =
              totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

            return {
              ...card,
              tasks: includeTaskDetails
                ? {
                    items: taskDetails,
                    total: totalTasks,
                    completed: completedTasks,
                    completionPercentage,
                  }
                : undefined,
              comments: cardComments,
            };
          }),
        );

        return {
          ...list,
          cards: cardsWithDetails,
          cardCount: cardsWithDetails.length,
        };
      }),
    );

    const cardIds = new Set(listsWithCards.flatMap((list) => list.cards.map((card) => card.id)));
    const totalCards = cardIds.size;

    // Find specific lists by name
    const backlogList = listsWithCards.find((list) => list.name?.toLowerCase() === "backlog");
    const inProgressList = listsWithCards.find(
      (list) => list.name?.toLowerCase() === "in progress",
    );
    const testingList = listsWithCards.find((list) => list.name?.toLowerCase() === "testing");
    const doneList = listsWithCards.find((list) => list.name?.toLowerCase() === "done");

    const labelNames = new Map(labels.map((label) => [label.id, label.name?.toLowerCase()]));
    const urgentCards = new Set<string>();
    const bugCards = new Set<string>();
    for (const { cardId, labelId } of cardLabels) {
      if (!cardIds.has(cardId)) continue;
      const name = labelNames.get(labelId);
      if (name === "urgent") urgentCards.add(cardId);
      if (name === "bug") bugCards.add(cardId);
    }

    return {
      board,
      lists: listsWithCards,
      labels,
      stats: {
        totalCards,
        backlogCount: backlogList?.cardCount || 0,
        inProgressCount: inProgressList?.cardCount || 0,
        testingCount: testingList?.cardCount || 0,
        doneCount: doneList?.cardCount || 0,
        urgentCount: urgentCards.size,
        bugCount: bugCards.size,
        completionPercentage:
          totalCards > 0 ? Math.round(((doneList?.cardCount || 0) / totalCards) * 100) : 0,
      },
      workflowState: {
        hasCardsInBacklog: (backlogList?.cardCount || 0) > 0,
        hasCardsInProgress: (inProgressList?.cardCount || 0) > 0,
        hasCardsInTesting: (testingList?.cardCount || 0) > 0,
        nextActionSuggestion: getNextActionSuggestion(
          backlogList?.cardCount || 0,
          inProgressList?.cardCount || 0,
          testingList?.cardCount || 0,
        ),
      },
    };
  } catch (error) {
    console.error("Error in getBoardSummary:", error);
    throw error;
  }
}

/**
 * Helper function to suggest the next action based on board state
 *
 * @param {number} backlogCount - Number of cards in the Backlog list
 * @param {number} inProgressCount - Number of cards in the In Progress list
 * @param {number} testingCount - Number of cards in the Testing list
 * @returns {string} A suggestion for the next action to take
 */
function getNextActionSuggestion(
  backlogCount: number,
  inProgressCount: number,
  testingCount: number,
): string {
  if (testingCount > 0) {
    return "Review cards in Testing that need feedback";
  } else if (inProgressCount > 0) {
    return "Continue working on cards in In Progress";
  } else if (backlogCount > 0) {
    return "Start working on a card from Backlog";
  } else {
    return "All tasks complete! Create new cards or projects";
  }
}
