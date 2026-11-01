import { Feather } from "@expo/vector-icons";
import Slider from "@react-native-community/slider";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as MediaLibrary from "expo-media-library";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useMemo, useRef, useState } from "react";
import {
  Alert,
  Dimensions,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from "react-native-gesture-handler";
import { SafeAreaView } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";

const SCREEN_W = Dimensions.get("window").width;
const SCREEN_H = Dimensions.get("window").height;
const STAGE_W = Math.min(SCREEN_W - 32, 700);
const STAGE_H = Math.round(Math.min(STAGE_W * 0.62, 260));
const D = STAGE_H;
const SOURCE_MENU_W = Math.min(SCREEN_W * 0.64, 280);

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

const BLUE = "#0a6cff";
const PURPLE = "#6969f5";

type Step = "upload" | "crop" | "result";
type Format = "jpg" | "png" | "pdf";
type SizeKey = "256" | "500" | "1080" | "original";

type Tf = {
  x: number;
  y: number;
  zoom: number;
  rot: number;
};

const INITIAL: Tf = {
  x: 0,
  y: 0,
  zoom: 1,
  rot: 0,
};

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

const wrapDeg = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

const SIZES: [SizeKey, string][] = [
  ["256", "256×256 px"],
  ["500", "500×500 px"],
  ["1080", "1080×1080 px"],
  ["original", "Original"],
];

function Radio({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable style={s.radioRow} onPress={onPress}>
      <View style={[s.radioOuter, selected && { borderColor: BLUE }]}>
        {selected && <View style={s.radioInner} />}
      </View>

      <Text style={s.radioText}>{label}</Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const [step, setStep] = useState<Step>("upload");

  const [img, setImg] = useState<{
    uri: string;
    w: number;
    h: number;
  } | null>(null);

  const [tf, setTf] = useState<Tf>(INITIAL);
  const [format, setFormat] = useState<Format>("png");
  const [size, setSize] = useState<SizeKey>("original");
  const [busy, setBusy] = useState(false);
  const [sourceMenuVisible, setSourceMenuVisible] = useState(false);

  const captureViewRef = useRef<View>(null);

  const tfRef = useRef(tf);
  tfRef.current = tf;

  const startPan = useRef(INITIAL);
  const startPinch = useRef(INITIAL);
  const startTwist = useRef(INITIAL);

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .onBegin(() => {
        startPan.current = tfRef.current;
      })
      .onUpdate((e) => {
        const st = startPan.current;

        setTf((p) => ({
          ...p,
          x: st.x + e.translationX,
          y: st.y + e.translationY,
        }));
      });

    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onBegin(() => {
        startPinch.current = tfRef.current;
      })
      .onUpdate((e) => {
        const st = startPinch.current;

        setTf((p) => ({
          ...p,
          zoom: clamp(st.zoom * e.scale, MIN_ZOOM, MAX_ZOOM),
        }));
      });

    const twist = Gesture.Rotation()
      .runOnJS(true)
      .onBegin(() => {
        startTwist.current = tfRef.current;
      })
      .onUpdate((e) => {
        const st = startTwist.current;

        setTf((p) => ({
          ...p,
          rot: wrapDeg(st.rot + (e.rotation * 180) / Math.PI),
        }));
      });

    return Gesture.Simultaneous(pan, pinch, twist);
  }, []);

  const fit = img ? Math.min(STAGE_W / img.w, STAGE_H / img.h) : 1;

  const dispW = img ? img.w * fit : 0;
  const dispH = img ? img.h * fit : 0;

  const transform = [
    { translateX: tf.x },
    { translateY: tf.y },
    { scale: tf.zoom },
    { rotate: `${tf.rot}deg` },
  ];

  const originalPx = clamp(Math.round(D / (fit * tf.zoom)), 64, 4096);

  const outPx = size === "original" ? originalPx : Number(size);

  const loadImage = (
    uri: string,
    w: number,
    h: number,
    fileSize?: number | null,
  ) => {
    if (fileSize && fileSize > 10 * 1024 * 1024) {
      Alert.alert("File too large", "Please choose an image under 10 MB.");
      return;
    }

    setImg({ uri, w, h });
    setTf(INITIAL);
    setStep("crop");
  };

  // Always read the real size from the image itself.
  // Android camera photos can report width/height swapped.
  const loadFromUri = (uri: string, fileSize?: number | null) => {
    Image.getSize(
      uri,
      (w, h) => loadImage(uri, w, h, fileSize),
      () => Alert.alert("Error", "Could not read this image."),
    );
  };

  const fromLibrary = async () => {
    try {
      // Expo Go needs photo-library permission on native devices.
      // On web, skip this await so the browser picker opens from the tap.
      if (Platform.OS !== "web") {
        const permission =
          await ImagePicker.requestMediaLibraryPermissionsAsync();

        if (!permission.granted) {
          Alert.alert(
            "Permission required",
            "Allow photo library access in your device settings.",
          );
          return;
        }
      }

      const r = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
      });

      if (r.canceled) return;

      const a = r.assets[0];

      loadFromUri(a.uri, a.fileSize);
    } catch (e) {
      Alert.alert("Error", String(e));
    }
  };

  const fromCamera = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();

      if (!perm.granted) {
        Alert.alert(
          "Permission required",
          "Allow camera access in your device settings.",
        );
        return;
      }

      const r = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 1,
      });

      if (r.canceled) return;

      const a = r.assets[0];

      loadFromUri(a.uri, a.fileSize);
    } catch (e) {
      Alert.alert("Error", String(e));
    }
  };

  const fromFiles = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: "image/*",
        copyToCacheDirectory: true,
      });

      if (r.canceled) return;

      const a = r.assets[0];

      loadFromUri(a.uri, a.size);
    } catch (e) {
      Alert.alert("Error", String(e));
    }
  };

  const showSourceMenu = () => setSourceMenuVisible(true);

  const openSource = (action: () => Promise<void>) => {
    setSourceMenuVisible(false);

    // Keep browser file inputs inside the original tap gesture.
    if (Platform.OS === "web") {
      void action();
    } else {
      // Let the custom modal close before opening another native picker.
      setTimeout(() => void action(), 300);
    }
  };

  const startOver = () => {
    setImg(null);
    setTf(INITIAL);
    setFormat("png");
    setSize("original");
    setStep("upload");
  };

  const cropAndDownload = async () => {
    if (!captureViewRef.current || busy) return;

    setBusy(true);

    try {
      if (format === "pdf") {
        const b64 = await captureRef(captureViewRef.current, {
          format: "png",
          quality: 1,
          result: "base64",
          width: outPx,
          height: outPx,
        });

        const html = `
          <html>
            <head>
              <style>
                @page { margin: 0; }
                html, body {
                  margin: 0;
                  padding: 0;
                }
                img {
                  width: 100%;
                  height: 100%;
                  display: block;
                }
              </style>
            </head>
            <body>
              <img src="data:image/png;base64,${b64}" />
            </body>
          </html>
        `;

        const page = Math.min(outPx, 1080);

        const { uri } = await Print.printToFileAsync({
          html,
          width: page,
          height: page,
        });

        await Sharing.shareAsync(uri, {
          mimeType: "application/pdf",
          UTI: "com.adobe.pdf",
        });

        return;
      }

      const uri = await captureRef(captureViewRef.current, {
        format,
        quality: 1,
        result: "tmpfile",
        width: outPx,
        height: outPx,
      });

      try {
        // Ask only for what we need (photo permission on Android)
        const perm = await MediaLibrary.requestPermissionsAsync(
          true,
          Platform.OS === "android" ? ["photo"] : undefined,
        );

        if (!perm.granted) {
          throw new Error("Permission to save the image was denied");
        }

        // saveToLibraryAsync is deprecated in the new expo-media-library
        // and throws at runtime. Asset.create() is the replacement.
        await MediaLibrary.Asset.create(uri);

        Alert.alert(
          "Saved",
          Platform.OS === "android"
            ? "Your circle-cropped image was saved to your Gallery."
            : "Your circle-cropped image was saved to Photos.",
        );
      } catch (saveErr) {
        console.warn("MediaLibrary failed:", saveErr);

        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, {
            mimeType: format === "png" ? "image/png" : "image/jpeg",
            UTI: format === "png" ? "public.png" : "public.jpeg",
          });
        } else {
          throw saveErr;
        }
      }
    } catch (e) {
      console.error("Download error:", e);
      Alert.alert("Unable to download", String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <GestureHandlerRootView style={s.root}>
      <SafeAreaView style={s.safeArea}>
        <ScrollView
          scrollEnabled
          contentContainerStyle={[
            s.content,
            step === "upload" && s.uploadContent,
          ]}
        >
          {/* TITLE */}
          <Text style={[s.title, step === "upload" && s.uploadTitle]}>
            Circle Crop Image
          </Text>

          {/* DESCRIPTION */}
          <Text style={[s.subtitle, step === "upload" && s.uploadSubtitle]}>
            {step === "result"
              ? "Upload an image, crop it into a perfect circle, and download the result."
              : "Crop images instantly in perfect circles for social media, display picture, headshot and more with multiple file formats, multiple file sizes and original size."}
          </Text>

          {/* SCREEN 1: UPLOAD */}
          {step === "upload" && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Upload your image"
              style={({ pressed }) => [
                s.dropBox,
                s.originalDropBox,
                pressed && s.dropBoxPressed,
              ]}
              onPress={showSourceMenu}
            >
              <Text style={s.dropText}>Upload Your Image</Text>

              <Text style={s.dropText}>Drag &amp; drop or click to select</Text>

              <Text style={s.dropText}>your image (Max 10 MB)</Text>
            </Pressable>
          )}

          {/* SCREEN 2: CROP */}
          {step === "crop" && img && (
            <>
              <GestureDetector gesture={gesture}>
                <View style={s.stage}>
                  <Image
                    source={{ uri: img.uri }}
                    style={{
                      position: "absolute",
                      left: (STAGE_W - dispW) / 2,
                      top: (STAGE_H - dispH) / 2,
                      width: dispW,
                      height: dispH,
                      transform,
                    }}
                  />

                  <View pointerEvents="none" style={s.circleLine} />
                </View>
              </GestureDetector>

              <Text style={s.label}>Zoom</Text>

              <Slider
                style={s.slider}
                minimumValue={MIN_ZOOM}
                maximumValue={MAX_ZOOM}
                value={tf.zoom}
                onValueChange={(v) =>
                  setTf((p) => ({
                    ...p,
                    zoom: v,
                  }))
                }
                minimumTrackTintColor={BLUE}
                maximumTrackTintColor="#e5e7eb"
                thumbTintColor={Platform.OS === "android" ? BLUE : undefined}
              />

              <Text style={s.value}>{Math.round(tf.zoom * 100)}%</Text>

              <Text style={s.label}>Rotate Image</Text>

              <Slider
                style={s.slider}
                minimumValue={-180}
                maximumValue={180}
                step={1}
                value={tf.rot}
                onValueChange={(v) =>
                  setTf((p) => ({
                    ...p,
                    rot: v,
                  }))
                }
                minimumTrackTintColor={BLUE}
                maximumTrackTintColor="#e5e7eb"
                thumbTintColor={Platform.OS === "android" ? BLUE : undefined}
              />
              <Text style={s.value}>{Math.round(tf.rot) || 0}°</Text>

              <View style={s.btnRow}>
                <Pressable style={s.btnLight} onPress={startOver}>
                  <Text style={s.btnLightText}>Cancel</Text>
                </Pressable>

                <Pressable
                  style={s.btnPrimary}
                  onPress={() => setStep("result")}
                >
                  <Text style={s.btnPrimaryText}>Crop Image</Text>
                </Pressable>
              </View>
            </>
          )}

          {/* SCREEN 3: RESULT */}
          {step === "result" && img && (
            <>
              <View style={s.shadowWrap}>
                <View
                  ref={captureViewRef}
                  collapsable={false}
                  style={{
                    width: D,
                    height: D,
                    backgroundColor: format === "png" ? "transparent" : "#fff",
                  }}
                >
                  <View style={s.circle}>
                    <Image
                      source={{ uri: img.uri }}
                      style={{
                        position: "absolute",
                        left: (D - dispW) / 2,
                        top: (D - dispH) / 2,
                        width: dispW,
                        height: dispH,
                        transform,
                      }}
                    />
                  </View>
                </View>
              </View>

              <Text style={s.sectionTitle}>Download</Text>

              <View style={s.radioGroup}>
                {(["jpg", "png", "pdf"] as Format[]).map((f) => (
                  <Radio
                    key={f}
                    label={`.${f}`}
                    selected={format === f}
                    onPress={() => setFormat(f)}
                  />
                ))}
              </View>

              <Text style={s.sectionTitle}>Size</Text>

              <View style={s.radioGroup}>
                {SIZES.map(([key, label]) => (
                  <Radio
                    key={key}
                    label={label}
                    selected={size === key}
                    onPress={() => setSize(key)}
                  />
                ))}
              </View>

              <View style={s.btnRow}>
                <Pressable style={s.btnLight} onPress={startOver}>
                  <Text style={s.btnLightText}>Start Over</Text>
                </Pressable>

                <Pressable
                  style={[s.btnPrimary, busy && { opacity: 0.6 }]}
                  onPress={cropAndDownload}
                  disabled={busy}
                >
                  <Text style={s.btnPrimaryText}>
                    {busy ? "Processing..." : "Crop and Download"}
                  </Text>
                </Pressable>
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>

      <Modal
        transparent
        visible={sourceMenuVisible}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSourceMenuVisible(false)}
      >
        <Pressable
          style={s.sourceOverlay}
          onPress={() => setSourceMenuVisible(false)}
        >
          <Pressable
            style={s.sourceMenu}
            onPress={(event) => event.stopPropagation()}
          >
            <Pressable
              style={({ pressed }) => [
                s.sourceOption,
                pressed && s.sourceOptionPressed,
              ]}
              onPress={() => openSource(fromLibrary)}
            >
              <Feather name="image" size={21} color="#fff" />
              <Text style={s.sourceOptionText}>Photo Library</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                s.sourceOption,
                pressed && s.sourceOptionPressed,
              ]}
              onPress={() => openSource(fromCamera)}
            >
              <Feather name="camera" size={21} color="#fff" />
              <Text style={s.sourceOptionText}>Take Photo</Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                s.sourceOption,
                pressed && s.sourceOptionPressed,
              ]}
              onPress={() => openSource(fromFiles)}
            >
              <Feather name="folder" size={21} color="#fff" />
              <Text style={s.sourceOptionText}>Choose File</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#ffffff",
  },

  safeArea: {
    flex: 1,
    backgroundColor: "#ffffff",
  },

  content: {
    alignItems: "center",
    padding: 16,
    paddingBottom: 40,
  },

  // Upload screen layout
  uploadContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 40,
  },

  // Main heading
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#1e2b3a",
    marginTop: 12,
    textAlign: "center",
  },

  uploadTitle: {
    fontSize: 26,
    fontWeight: "800",
    marginTop: 0,
    marginBottom: 0,
  },

  // Description
  subtitle: {
    fontSize: 14,
    lineHeight: 21,
    color: "#666666",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 20,
  },

  uploadSubtitle: {
    width: "100%",
    maxWidth: 330,
    fontSize: 18,
    lineHeight: 27,
    color: "#666666",
    textAlign: "center",
    marginTop: 24,
    marginBottom: 48,
  },

  // Upload area
  dropBox: {
    width: STAGE_W,
    height: 220,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "#c8c8c8",
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },

  originalDropBox: {
    width: Math.min(SCREEN_W - 64, 336),
    height: 200,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: "#6969f5",
    borderRadius: 12,
    paddingHorizontal: 20,
  },

  dropBoxPressed: {
    borderColor: PURPLE,
    backgroundColor: "#fafaff",
  },

  dropText: {
    color: "#1e2b3a",
    fontSize: 18,
    lineHeight: 27,
    textAlign: "center",
  },

  sourceOverlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingTop: SCREEN_H * 0.16,
  },
  sourceMenu: {
    width: SOURCE_MENU_W,
    paddingHorizontal: SOURCE_MENU_W * 0.05,
    paddingVertical: SOURCE_MENU_W * 0.036,
    borderRadius: SOURCE_MENU_W * 0.11,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    backgroundColor: "rgba(48,48,51,0.94)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 12,
  },
  sourceOption: {
    minHeight: SOURCE_MENU_W * 0.167,
    flexDirection: "row",
    alignItems: "center",
    gap: SOURCE_MENU_W * 0.05,
    paddingHorizontal: SOURCE_MENU_W * 0.054,
    borderRadius: SOURCE_MENU_W * 0.075,
  },
  sourceOptionPressed: {
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  sourceOptionText: {
    color: "#fff",
    fontSize: 17,
  },

  // Crop stage
  stage: {
    width: STAGE_W,
    height: STAGE_H,
    backgroundColor: "#808080",
    borderRadius: 12,
    overflow: "hidden",
  },

  circleLine: {
    position: "absolute",
    left: (STAGE_W - D) / 2,
    top: 0,
    width: D,
    height: D,
    borderRadius: D / 2,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.9)",
  },

  label: {
    fontSize: 17,
    fontWeight: "600",
    color: "#1e2b3a",
    marginTop: 18,
  },

  slider: {
    width: Math.min(STAGE_W, 500) * 0.9,
    height: 36,
    marginTop: 6,
  },

  value: {
    fontSize: 14,
    color: "#666666",
    marginTop: 2,
  },

  // Buttons
  btnRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
  },

  btnLight: {
    backgroundColor: "#f4f4f5",
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 8,
  },

  btnLightText: {
    color: "#1e2b3a",
    fontSize: 16,
    fontWeight: "700",
  },

  btnPrimary: {
    backgroundColor: PURPLE,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 8,
  },

  btnPrimaryText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },

  // Output preview
  shadowWrap: {
    width: D,
    height: D,
    borderRadius: D / 2,
    backgroundColor: "#ffffff",
    shadowColor: "#000000",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    elevation: 8,
    marginTop: 10,
    marginBottom: 24,
  },

  circle: {
    width: D,
    height: D,
    borderRadius: D / 2,
    overflow: "hidden",
  },

  // Download settings
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1e2b3a",
    marginTop: 12,
    marginBottom: 8,
  },

  radioGroup: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    columnGap: 18,
    rowGap: 8,
  },

  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },

  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#767676",
    alignItems: "center",
    justifyContent: "center",
  },

  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: BLUE,
  },

  radioText: {
    fontSize: 15,
    color: "#1e2b3a",
  },
});
