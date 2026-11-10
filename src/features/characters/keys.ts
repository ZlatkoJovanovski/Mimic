/** Query key factory for characters. Mutations invalidate exact keys from here. */
export const characterKeys = {
  all: ['characters'] as const,
  list: (filter: { campaignId?: string } = {}) => [...characterKeys.all, 'list', filter] as const,
  /** Cards for the character list: summaries plus values derived by the rules engine. */
  cards: () => [...characterKeys.all, 'cards'] as const,
  detail: (id: string) => [...characterKeys.all, 'detail', id] as const,
};
