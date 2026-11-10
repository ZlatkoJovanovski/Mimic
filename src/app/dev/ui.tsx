import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { EmptyState } from '@/components/ui/EmptyState';
import { IconButton } from '@/components/ui/IconButton';
import { ListItem } from '@/components/ui/ListItem';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { Stepper } from '@/components/ui/Stepper';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useSettings, type ColorSchemeSetting } from '@/stores/settings';

// Dev-only showcase of all UI primitives (open via /dev/ui).
export default function UiShowcase() {
  const [n, setN] = useState(10);
  const [seg, setSeg] = useState<'a' | 'b' | 'c'>('a');
  const [sheet, setSheet] = useState(false);
  const [concentration, setConcentration] = useState(true);
  const [ritual, setRitual] = useState(false);
  const [last, setLast] = useState('nothing yet');
  const { control } = useForm({ defaultValues: { name: '' } });
  const scheme = useSettings((s) => s.colorScheme);
  const setScheme = useSettings((s) => s.setColorScheme);

  return (
    <Screen>
      <Text variant="display">UI kit</Text>
      <SegmentedControl<ColorSchemeSetting>
        options={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
        value={scheme}
        onChange={setScheme}
      />
      <Card>
        <Text variant="title">Buttons</Text>
        <Text tone="muted">Last pressed: {last}</Text>
        <Button label="Primary" onPress={() => setLast('Primary')} />
        <Button label="Secondary" variant="secondary" onPress={() => setLast('Secondary')} />
        <Button label="Danger" variant="danger" onPress={() => setLast('Danger')} />
        <Button label="Disabled" disabled onPress={() => {}} />
        <View style={{ flexDirection: 'row' }}>
          <IconButton
            icon={{ ios: 'dice', android: 'casino' }}
            accessibilityLabel="Roll"
            onPress={() => setLast('Roll icon')}
          />
          <IconButton
            icon={{ ios: 'gearshape', android: 'settings' }}
            accessibilityLabel="Settings"
            onPress={() => setLast('Settings icon')}
          />
        </View>
      </Card>
      <Card>
        <Text variant="title">Stepper</Text>
        <Stepper label="Level" value={n} min={1} max={20} onChange={setN} />
      </Card>
      <Card>
        <Text variant="title">Segmented and chips</Text>
        <SegmentedControl
          options={[
            { value: 'a', label: 'Overview' },
            { value: 'b', label: 'Spells' },
            { value: 'c', label: 'Inventory' },
          ]}
          value={seg}
          onChange={setSeg}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip
            label="Concentration"
            selected={concentration}
            onPress={() => setConcentration((v) => !v)}
          />
          <Chip label="Ritual" selected={ritual} onPress={() => setRitual((v) => !v)} />
        </View>
      </Card>
      <Card>
        <Text variant="title">Text field</Text>
        <TextField control={control} name="name" label="Character name" placeholder="Mimic" />
      </Card>
      <Card style={{ padding: 0 }}>
        <ListItem title="Elara" subtitle="Level 3 Wizard" onPress={() => setLast('Elara')} />
        <ListItem title="Borin" subtitle="Level 5 Fighter" onPress={() => setLast('Borin')} />
      </Card>
      <EmptyState
        title="Nothing here yet"
        message="Create your first character."
        actionLabel="Open sheet"
        onAction={() => setSheet(true)}
      />
      <Sheet visible={sheet} title="Sheet" onClose={() => setSheet(false)}>
        <Text>Tap outside or press back to close.</Text>
      </Sheet>
    </Screen>
  );
}
