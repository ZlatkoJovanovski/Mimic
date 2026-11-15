import { Redirect } from 'expo-router';

/** The app opens on the character list. Without this, "/" matches no screen in a release build. */
export default function Index() {
  return <Redirect href="/characters" />;
}
