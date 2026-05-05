import { useIsFocused } from "@react-navigation/native";

import { FeedScreen } from "@/features/feed/screens/FeedScreen";

export const TrendingFeedScreen = () => {
  const isTabFocused = useIsFocused();
  return <FeedScreen variant="trending" isTabFocused={isTabFocused} />;
};
