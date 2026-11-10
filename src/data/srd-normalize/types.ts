/** Insert row type for a Drizzle table, e.g. `Row<typeof spells>`. */
export type Row<T extends { $inferInsert: unknown }> = T['$inferInsert'];
