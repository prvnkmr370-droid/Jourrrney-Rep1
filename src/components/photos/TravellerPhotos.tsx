/**
 * "Traveller photos" on a place's page: approved photos from other people, the person's own (including ones still
 * waiting for the moderator) and the button to add one. Not shown at all unless the server has photos switched on.
 */
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Image } from "expo-image";
import { router } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Clock, EyeOff, Flag, ImagePlus, Trash2, X } from "lucide-react-native";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";
import { useProfileStore } from "@/store/useProfileStore";
import { photoUri, usePhotosStore, type TravellerPhoto } from "@/store/usePhotosStore";
import { AddPhotoSheet, ReportPhotoSheet, SignInToAddSheet } from "./PhotoSheets";

const MAX_FONT = 1.3;
const THUMB = 136;

/** One photo being looked at: someone else's (it has `from`) or the person's own. */
interface Viewing {
  id: string;
  url: string;
  from?: TravellerPhoto;
  waiting?: boolean;
}

function Thumb({ url, label, waiting, onPress, a11y }: { url: string; label: string; waiting?: boolean; onPress: () => void; a11y: string }) {
  const c = useThemeColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="imagebutton" accessibilityLabel={a11y} style={{ width: THUMB, height: THUMB, borderRadius: 14, overflow: "hidden", backgroundColor: c.surfaceAlt }}>
      <Image source={{ uri: photoUri(url) }} contentFit="cover" cachePolicy="disk" transition={200} style={{ width: THUMB, height: THUMB }} />
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 8, paddingVertical: 5, backgroundColor: "rgba(0,0,0,0.62)", flexDirection: "row", alignItems: "center", gap: 5 }}>
        {waiting && <Clock color="#FBBF24" size={12} />}
        <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={{ flex: 1, fontFamily: "Poppins_600SemiBold", fontSize: 11, color: waiting ? "#FBBF24" : "#FFFFFF" }}>{label}</Text>
      </View>
    </Pressable>
  );
}

function ViewerButton({ label, icon, onPress }: { label: string; icon: React.ReactNode; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: "rgba(255,255,255,0.18)" }} style={{ minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: "rgba(255,255,255,0.35)", flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 14 }}>
      {icon}
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_600SemiBold", fontSize: 14, color: "#FFFFFF" }}>{label}</Text>
    </Pressable>
  );
}

function PhotoViewer({ viewing, placeName, onClose, onReport, onHide, onRemove }: {
  viewing: Viewing | null;
  placeName: string;
  onClose: () => void;
  onReport: (photo: TravellerPhoto) => void;
  onHide: (photo: TravellerPhoto) => void;
  onRemove: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [asking, setAsking] = useState(false);
  useEffect(() => setAsking(false), [viewing?.id]);
  // The last photo stays drawn while the viewer fades away, so it never flashes up as something else.
  const last = useRef(viewing);
  if (viewing) last.current = viewing;
  const photo = last.current;
  const from = photo?.from;
  const caption = from ? `Photo by ${from.by}` : photo?.waiting ? "Your photo · waiting for review" : "Your photo";
  return (
    <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View accessibilityViewIsModal style={{ flex: 1, backgroundColor: "#000000", paddingTop: insets.top + 6, paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12 }}>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close photo" style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.14)" }}>
            <X color="#FFFFFF" size={22} />
          </Pressable>
          <Text numberOfLines={1} maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_600SemiBold", fontSize: 14, color: "#FFFFFF" }}>{caption}</Text>
        </View>
        {photo && <Image source={{ uri: photoUri(photo.url) }} contentFit="contain" cachePolicy="disk" accessibilityLabel={`${caption}, ${placeName}`} style={{ flex: 1, marginVertical: 12 }} />}
        <View style={{ paddingHorizontal: 16, gap: 8 }}>
          {from ? (
            <>
              <ViewerButton label="Report" icon={<Flag color="#FFFFFF" size={17} />} onPress={() => onReport(from)} />
              <ViewerButton label={`Hide photos from ${from.by}`} icon={<EyeOff color="#FFFFFF" size={17} />} onPress={() => onHide(from)} />
            </>
          ) : asking && photo ? (
            <>
              <ViewerButton label="Yes, remove it" icon={<Trash2 color="#FFFFFF" size={17} />} onPress={() => onRemove(photo.id)} />
              <ViewerButton label="Keep it" icon={<X color="#FFFFFF" size={17} />} onPress={() => setAsking(false)} />
            </>
          ) : (
            <ViewerButton label="Remove my photo" icon={<Trash2 color="#FFFFFF" size={17} />} onPress={() => setAsking(true)} />
          )}
        </View>
      </View>
    </Modal>
  );
}

export default function TravellerPhotos({ placeId, placeName, onMessage }: { placeId: string; placeName: string; onMessage: (message: string) => void }) {
  const c = useThemeColors();
  const focused = useIsFocused();
  const token = useProfileStore((s) => s.token);
  const place = usePhotosStore((s) => s.places[placeId]);
  const mine = usePhotosStore((s) => s.mine);
  const hidden = usePhotosStore((s) => s.hidden);
  const reported = usePhotosStore((s) => s.reported);
  const waitingSince = usePhotosStore((s) => (s.pending?.placeId === placeId ? s.pending.at : null));
  const [askSignIn, setAskSignIn] = useState(false);
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<Viewing | null>(null);
  const [reporting, setReporting] = useState<TravellerPhoto | null>(null);

  useEffect(() => {
    if (!focused) return;
    void usePhotosStore.getState().load(placeId);
    if (token) void usePhotosStore.getState().loadMine();
  }, [focused, token, placeId]);

  // Back from signing in to add a photo: carry on from where they were.
  useEffect(() => {
    if (focused && token && waitingSince !== null && usePhotosStore.getState().takePending(placeId)) setAdding(true);
  }, [focused, token, waitingSince, placeId]);

  if (!place?.enabled) return null;

  const here = token ? mine.filter((p) => p.placeId === placeId) : [];
  const ownIds = new Set(here.map((p) => p.id));
  const waiting = here.filter((p) => p.status === "pending" && p.url);
  const turnedDown = here.filter((p) => p.status === "rejected");
  const shown = place.photos.filter((p) => ownIds.has(p.id) || (!hidden.includes(p.uploader) && !reported.includes(p.id)));
  // What "Show" would bring back: a reported photo stays hidden.
  const hiddenHere = place.photos.filter((p) => !ownIds.has(p.id) && hidden.includes(p.uploader) && !reported.includes(p.id));

  const add = () => (token ? setAdding(true) : setAskSignIn(true));

  const remove = async (id: string) => {
    setViewing(null);
    const result = await usePhotosStore.getState().remove(id);
    onMessage(result.ok ? "Your photo has been removed." : result.error);
  };

  return (
    <View style={{ marginTop: 24 }}>
      <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 20, lineHeight: 27, color: c.textPrimary, paddingHorizontal: 20 }}>
        Traveller photos
      </Text>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 13, lineHeight: 19, color: c.textSecondary, paddingHorizontal: 20, marginTop: 2, marginBottom: 10 }}>
        {shown.length + waiting.length > 0 ? "From people who've been here. Our team checks each one." : `Been to ${placeName}? Be the first to share a photo of it.`}
      </Text>

      {waiting.length + shown.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 10, paddingBottom: 10 }}>
          {waiting.map((p) => (
            <Thumb key={p.id} url={p.url!} waiting label="Waiting for review" a11y="Your photo, waiting for review" onPress={() => setViewing({ id: p.id, url: p.url!, waiting: true })} />
          ))}
          {shown.map((p) => (
            <Thumb key={p.id} url={p.url} label={ownIds.has(p.id) ? "Yours" : p.by} a11y={ownIds.has(p.id) ? "Your photo" : `Photo by ${p.by}`} onPress={() => setViewing({ id: p.id, url: p.url, from: ownIds.has(p.id) ? undefined : p })} />
          ))}
        </ScrollView>
      )}

      {turnedDown.map((p) => (
        <View key={p.id} style={{ marginHorizontal: 16, marginBottom: 10, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surfaceAlt, paddingLeft: 14, paddingRight: 6, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_500Medium", fontSize: 13, lineHeight: 19, color: c.textPrimary, paddingVertical: 10 }}>
            Your photo wasn't approved. {p.reason}
          </Text>
          <Pressable onPress={() => void usePhotosStore.getState().remove(p.id)} accessibilityRole="button" accessibilityLabel="OK, dismiss this note" android_ripple={{ color: withOpacity(c.primary, 0.14) }} style={{ minWidth: 48, minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" }}>
            <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, color: c.primary }}>OK</Text>
          </Pressable>
        </View>
      ))}

      <Pressable
        onPress={add}
        accessibilityRole="button"
        android_ripple={{ color: withOpacity(c.primary, 0.14) }}
        style={{ marginHorizontal: 16, minHeight: 48, borderRadius: 12, borderWidth: 1.5, borderColor: withOpacity(c.primary, 0.6), backgroundColor: c.surface, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 8 }}
      >
        <ImagePlus color={c.primary} size={19} />
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, lineHeight: 20, color: c.primary }}>Add your photo</Text>
      </Pressable>

      {hiddenHere.length > 0 && (
        <Pressable onPress={() => usePhotosStore.getState().unhide(hiddenHere.map((p) => p.uploader))} accessibilityRole="button" style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_500Medium", fontSize: 13, color: c.textSecondary }}>
            {hiddenHere.length === 1 ? "1 photo hidden." : `${hiddenHere.length} photos hidden.`} <Text style={{ fontFamily: "Poppins_700Bold", color: c.primary }}>Show</Text>
          </Text>
        </Pressable>
      )}

      <PhotoViewer
        viewing={viewing}
        placeName={placeName}
        onClose={() => setViewing(null)}
        onReport={(photo) => {
          setViewing(null);
          setReporting(photo);
        }}
        onHide={(photo) => {
          setViewing(null);
          usePhotosStore.getState().hide(photo.uploader);
          onMessage(`You won't see photos from ${photo.by} on this phone.`);
        }}
        onRemove={(id) => void remove(id)}
      />
      <ReportPhotoSheet photo={reporting} onClose={() => setReporting(null)} />
      <SignInToAddSheet
        visible={askSignIn}
        onClose={() => setAskSignIn(false)}
        onContinue={() => {
          usePhotosStore.getState().keepForSignIn(placeId);
          setAskSignIn(false);
          router.push("/profile/sign-in");
        }}
      />
      <AddPhotoSheet visible={adding} placeId={placeId} placeName={placeName} onClose={() => setAdding(false)} />
    </View>
  );
}
