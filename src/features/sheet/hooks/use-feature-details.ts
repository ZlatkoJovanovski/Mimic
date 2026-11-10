import { useQuery } from '@tanstack/react-query';

import { getSrdDb } from '@/db/srd/client';
import { getFeatures } from '@/db/srd/repos/features';
import { getTraits } from '@/db/srd/repos/races';

export interface FeatureItem {
  index: string;
  name: string;
  desc: string;
  /** Class level at which a class feature is gained. */
  level: number | null;
  classIndex: string | null;
}

export interface FeatureDetails {
  traits: FeatureItem[];
  features: FeatureItem[];
}

/** Names and text of a character's active racial traits and class features. */
export function useFeatureDetails(indexes: string[]) {
  return useQuery<FeatureDetails>({
    queryKey: ['srd', 'feature-details', indexes.join(',')],
    queryFn: () => {
      const db = getSrdDb();
      const traits = getTraits(db, indexes).map((t) => ({
        index: t.index,
        name: t.name,
        desc: t.desc,
        level: null,
        classIndex: null,
      }));
      const features = getFeatures(db, indexes).map((f) => ({
        index: f.index,
        name: f.name,
        desc: f.desc,
        level: f.level,
        classIndex: f.classIndex,
      }));
      return { traits, features };
    },
    staleTime: Infinity,
  });
}
