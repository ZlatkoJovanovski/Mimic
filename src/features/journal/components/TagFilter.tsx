import { View } from 'react-native';

import { Chip } from '@/components/ui/Chip';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';

interface Props {
  tags: string[];
  active: string | null;
  onChange: (tag: string | null) => void;
}

/** Tap a tag to show only notes with it; tap it again to show everything. */
export function TagFilter({ tags, active, onChange }: Props) {
  const t = useT();
  if (tags.length === 0) return null;
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" tone="muted">
        {t('journal.filterTag')}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {tags.map((x) => (
          <Chip
            key={x}
            label={`#${x}`}
            selected={active === x}
            onPress={() => onChange(active === x ? null : x)}
          />
        ))}
      </View>
    </View>
  );
}
