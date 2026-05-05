import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { Audio } from "expo-av";

import { AppNavigator } from "@/app/navigation/AppNavigator";
import { QueryProvider } from "@/app/providers/QueryProvider";

export default function App() {
  useEffect(() => {
    void Audio.setAudioModeAsync({ playsInSilentModeIOS: true });
  }, []);

  return (
    <QueryProvider>
      <StatusBar style="light" />
      <AppNavigator />
    </QueryProvider>
  );
}
