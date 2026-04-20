import { useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { OrganizeScreen } from "./src/screens/OrganizeScreen";
import { AnalysisScreen } from "./src/screens/AnalysisScreen";
import { BatchScreen } from "./src/screens/BatchScreen";
import { PreviewResponse } from "./src/types";

const Tab = createBottomTabNavigator();

export default function App() {
  const [previewResult, setPreviewResult] = useState<PreviewResponse | null>(null);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <Tab.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: "#f7f9fb" },
            headerTintColor: "#1a146b",
            tabBarActiveTintColor: "#1a146b",
            tabBarInactiveTintColor: "#667085",
          }}
        >
          <Tab.Screen name="Organize">
            {(props) => <OrganizeScreen {...props} onPreviewComplete={setPreviewResult} />}
          </Tab.Screen>
          <Tab.Screen name="Analysis" component={AnalysisScreen} />
          <Tab.Screen name="Batch">
            {(props) => <BatchScreen {...props} previewResult={previewResult} />}
          </Tab.Screen>
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
