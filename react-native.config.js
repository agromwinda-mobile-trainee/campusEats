/**
 * react-native-maps 1.23 : le TurboModule natif RNMapsAirModule n’est compilé qu’avec la New Architecture.
 * Il ne faut pas désactiver newArchEnabled (sinon erreur « RNMapsAirModule could not be found »).
 *
 * Avec la New Architecture activée, les view managers AIRMap* restent « legacy » : cette liste évite
 * l’erreur « bubblingEventTypes of null » sur MapView.
 * @see https://github.com/react-native-maps/react-native-maps/issues/4833
 */
// Liste alignée sur react-native-maps README (Fabric / interop)
const mapLegacy = [
  "AIRMap",
  "AIRMapCallout",
  "AIRMapCalloutSubview",
  "AIRMapCircle",
  "AIRMapHeatmap",
  "AIRMapLocalTile",
  "AIRMapMarker",
  "AIRMapOverlay",
  "AIRMapPolygon",
  "AIRMapPolyline",
  "AIRMapUrlTile",
  "AIRMapWMSTile",
];

module.exports = {
  project: {
    ios: {
      unstable_reactLegacyComponentNames: mapLegacy,
    },
    android: {
      unstable_reactLegacyComponentNames: mapLegacy,
    },
  },
};
