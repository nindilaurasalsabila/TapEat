import { usePathname, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

const tabs = [
  { label: "Beranda", icon: "⌂", path: "/" },
  { label: "Riwayat", icon: "▤", path: "/order-history" },
  { label: "Profil", icon: "○", path: "/profile" },
];

export default function BuyerBottomNav() {
  const router = useRouter();
  const pathname = usePathname();

  const currentIndex = tabs.findIndex((tab) => tab.path === pathname);

  return (
    <View style={styles.container}>
      {tabs.map((tab, index) => {
        const active = pathname === tab.path;

        return (
          <Pressable
            key={tab.path}
            style={({ pressed }) => [
              styles.item,
              pressed && styles.pressedItem,
            ]}
            disabled={active}
            onPress={() => {
              if (active) return;

              const direction = index > currentIndex ? "forward" : "back";

              router.navigate({
                pathname: tab.path as any,
                params: { tabDirection: direction },
              } as any);
            }}
          >
            <Text style={[styles.icon, active && styles.activeIcon]}>
              {tab.icon}
            </Text>

            <Text style={[styles.label, active && styles.activeLabel]}>
              {tab.label}
            </Text>

            <View
              style={[styles.indicator, !active && styles.inactiveIndicator]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 72,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F0DDE5",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingBottom: 5,
    elevation: 8,
    shadowColor: "#8F4564",
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    zIndex: 100,
  },
  item: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  pressedItem: {
    opacity: 0.65,
  },
  icon: {
    fontSize: 23,
    color: "#B9A5AE",
  },
  activeIcon: {
    color: "#C66D8E",
  },
  label: {
    fontSize: 10,
    color: "#A28A95",
    fontWeight: "500",
  },
  activeLabel: {
    color: "#B9577C",
    fontWeight: "800",
  },
  indicator: {
    position: "absolute",
    bottom: 0,
    width: 24,
    height: 3,
    borderRadius: 3,
    backgroundColor: "#C66D8E",
  },
  inactiveIndicator: {
    opacity: 0,
  },
});
