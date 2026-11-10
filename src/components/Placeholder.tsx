import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { useT } from '@/i18n';

/** Temporary screen body for routes that are built in later phases. */
export function Placeholder() {
  const t = useT();
  return (
    <Screen>
      <EmptyState title={t('placeholder.title')} message={t('placeholder.message')} />
    </Screen>
  );
}
