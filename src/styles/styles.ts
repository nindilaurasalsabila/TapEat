import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FBF7F8",
    paddingHorizontal: 20,
  },

  header: {
    marginTop: 45,
    marginBottom: 25,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  logo: {
    fontSize: 30,
    fontWeight: "bold",
    color: "#A65F78",
    letterSpacing: -1.2,
  },

  logoIcon: {
    width: 46,
    height: 46,
    borderRadius: 17,
    backgroundColor: "rgba(255,255,255,0.85)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(225,190,202,0.55)",
    elevation: 3,
    shadowColor: "#A97888",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 10,
  },

  logoEmoji: {
    fontSize: 22,
  },

  welcomeCard: {
    backgroundColor: "#D8A1B3",
    borderRadius: 28,
    padding: 24,
    marginBottom: 25,
    overflow: "hidden",
    elevation: 4,
    shadowColor: "#A87587",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
  },

  welcomeSmall: {
    fontSize: 13,
    color: "#FFF8FA",
    marginBottom: 10,
    fontWeight: "600",
  },

  welcomeTitle: {
    fontSize: 29,
    fontWeight: "bold",
    color: "#FFFFFF",
    lineHeight: 37,
    letterSpacing: -0.7,
  },

  welcomeDescription: {
    fontSize: 13,
    color: "#FFF8FA",
    lineHeight: 21,
    marginTop: 12,
    maxWidth: 290,
  },

  menuHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },

  sectionTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#44343B",
    letterSpacing: -0.5,
  },

  sectionSubtitle: {
    fontSize: 12,
    color: "#A3949A",
    marginTop: 4,
  },

  menuBadge: {
    backgroundColor: "rgba(239,216,225,0.55)",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(213,171,187,0.45)",
  },

  menuBadgeText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#A65F78",
  },

  // BENTO GRID
  foodGrid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },

  // KARTU MENU
  foodCard: {
    width: "48%",
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.82)",
    borderRadius: 23,
    padding: 12,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(224,197,207,0.55)",
    elevation: 3,
    shadowColor: "#A77C8B",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.055,
    shadowRadius: 12,
  },

  // KARTU BENTO LEBAR
  foodCardWide: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    backgroundColor: "rgba(255,255,255,0.9)",
    borderRadius: 25,
    borderColor: "rgba(215,177,190,0.6)",
  },

  foodIcon: {
    width: "100%",
    height: 112,
    borderRadius: 18,
    backgroundColor: "#F8EDF1",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 13,
    borderWidth: 1,
    borderColor: "rgba(228,204,213,0.4)",
  },

  foodIconWide: {
    width: 90,
    height: 90,
    flexShrink: 0,
    marginRight: 15,
    marginBottom: 0,
    borderRadius: 20,
  },

  foodEmoji: {
    fontSize: 42,
    textAlign: "center",
  },

  foodContent: {
    width: "100%",
    alignItems: "stretch",
  },

  foodContentWide: {
    flex: 1,
    minWidth: 0,
  },

  category: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#AD7086",
    textTransform: "uppercase",
    letterSpacing: 0.9,
  },

  foodName: {
    fontSize: 15,
    fontWeight: "bold",
    color: "#493841",
    marginTop: 5,
  },

  foodDescription: {
    fontSize: 11,
    color: "#95858D",
    lineHeight: 17,
    marginTop: 5,
  },

  foodBottom: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 13,
    flexWrap: "wrap",
    gap: 7,
  },

  price: {
    fontSize: 13,
    fontWeight: "bold",
    color: "#A65F78",
  },

  button: {
    backgroundColor: "#B87990",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 13,
    elevation: 1,
    shadowColor: "#A65F78",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
  },

  buttonText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "bold",
  },

  footer: {
    alignItems: "center",
    marginTop: 15,
    marginBottom: 35,
    paddingTop: 20,
  },

  footerTitle: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#A65F78",
  },

  footerText: {
    fontSize: 11,
    color: "#A3949A",
    marginTop: 4,
  },

  footerCopyright: {
    fontSize: 10,
    color: "#C1AEB5",
    marginTop: 8,
  },
});
