import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { RenameScreen } from "./src/screens/RenameScreen";

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <RenameScreen />
    </SafeAreaProvider>
  );
}
