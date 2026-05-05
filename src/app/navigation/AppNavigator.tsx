import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";

import { LoginScreen } from "@/features/auth/screens/LoginScreen";
import { RegisterScreen } from "@/features/auth/screens/RegisterScreen";
import { useAuthStore } from "@/features/auth/hooks/useAuthStore";
import { HomeFeedScreen } from "@/features/feed/screens/HomeFeedScreen";
import { NearbyFeedScreen } from "@/features/feed/screens/NearbyFeedScreen";
import { TrendingFeedScreen } from "@/features/feed/screens/TrendingFeedScreen";
import { EditProfileScreen } from "@/features/profile/screens/EditProfileScreen";
import { ProfileScreen } from "@/features/profile/screens/ProfileScreen";
import { UserProfileScreen } from "@/features/profile/screens/UserProfileScreen";
import { CreateReviewScreen } from "@/features/reviews/screens/CreateReviewScreen";
import { ReviewsListScreen } from "@/features/reviews/screens/ReviewsListScreen";
import { CreateVideoScreen } from "@/features/videos/screens/CreateVideoScreen";
import { UserVideosFeedScreen } from "@/features/profile/screens/UserVideosFeedScreen";
import { VideoDetailScreen } from "@/features/videos/screens/VideoDetailScreen";
import { BookmarksScreen } from "@/features/bookmarks/screens/BookmarksScreen";
import { SearchScreen } from "@/features/search/screens/SearchScreen";
import { NotificationsScreen } from "@/features/notifications/screens/NotificationsScreen";
import { syncCurrentUserFromApi } from "@/features/auth/utils/syncCurrentUser";
import { tokenStorage } from "@/shared/api/tokenStorage";

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const getTabIconName = (
  routeName: string,
  focused: boolean
): keyof typeof Ionicons.glyphMap => {
  switch (routeName) {
    case "ForYou":
      return focused ? "play-circle" : "play-circle-outline";
    case "Trending":
      return focused ? "flame" : "flame-outline";
    case "Nearby":
      return focused ? "location" : "location-outline";
    case "Reviews":
      return focused ? "chatbox-ellipses" : "chatbox-ellipses-outline";
    case "CreateVideo":
      return focused ? "add-circle" : "add-circle-outline";
    case "Profile":
      return focused ? "person-circle" : "person-circle-outline";
    default:
      return focused ? "ellipse" : "ellipse-outline";
  }
};

const PrivateTabs = () => (
  <Tabs.Navigator
    screenOptions={({ route }) => ({
      headerShown: false,
      tabBarStyle: { backgroundColor: "#000", borderTopColor: "#1a1a1a" },
      tabBarActiveTintColor: "#fe2c55",
      tabBarInactiveTintColor: "#555",
      tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      tabBarIcon: ({ color, size, focused }) => (
        <Ionicons name={getTabIconName(route.name, focused)} size={size} color={color} />
      ),
    })}
  >
    <Tabs.Screen name="ForYou" component={HomeFeedScreen} options={{ tabBarLabel: "Feed" }} />
    <Tabs.Screen name="Trending" component={TrendingFeedScreen} options={{ tabBarLabel: "Tendance" }} />
    <Tabs.Screen
      name="CreateVideo"
      component={CreateVideoScreen}
      options={{
        tabBarLabel: "Ajouter",
      }}
    />
    <Tabs.Screen name="Nearby" component={NearbyFeedScreen} options={{ tabBarLabel: "Autour" }} />
    <Tabs.Screen name="Reviews" component={ReviewsListScreen} options={{ tabBarLabel: "Avis" }} />
    <Tabs.Screen name="Profile" component={ProfileScreen} options={{ tabBarLabel: "Profil" }} />
  </Tabs.Navigator>
);

export const AppNavigator = () => {
  const { tokens, bootstrapped, setTokens, setBootstrapped } = useAuthStore();

  useEffect(() => {
    (async () => {
      try {
        const saved = await tokenStorage.getTokens();
        setTokens(saved);
      } catch {
        // Fail-safe: prevent infinite splash if secure storage is temporarily unavailable.
        setTokens(null);
      } finally {
        setBootstrapped(true);
      }
    })();
  }, [setBootstrapped, setTokens]);

  useEffect(() => {
    if (!bootstrapped || !tokens) return;
    syncCurrentUserFromApi().catch(() => {});
  }, [bootstrapped, tokens]);

  if (!bootstrapped) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center", backgroundColor: "#000" }}>
        <ActivityIndicator size="large" color="#fe2c55" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: "#000" },
        }}
      >
        {!tokens ? (
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name="Tabs" component={PrivateTabs} />
            <Stack.Screen name="EditProfile" component={EditProfileScreen} />
            <Stack.Screen name="VideoDetail" component={VideoDetailScreen} />
            <Stack.Screen name="UserVideosFeed" component={UserVideosFeedScreen} />
            <Stack.Screen name="CreateVideo" component={CreateVideoScreen} />
            <Stack.Screen name="CreateReview" component={CreateReviewScreen} />
            <Stack.Screen name="UserProfile" component={UserProfileScreen} />
            <Stack.Screen name="Search" component={SearchScreen} />
            <Stack.Screen name="Bookmarks" component={BookmarksScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
};
