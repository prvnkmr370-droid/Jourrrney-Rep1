/**
 * "How people actually get there": a short card at the top of a destination's "How to get there" section for
 * places that are far from every airport and station (data/remoteAccess.ts). Plain rows: the gateway city, the
 * shared taxi or bus, a helicopter where one flies, and the permit or registration. A place with no card data
 * shows nothing; a place in a permit state with no written route shows only the permit.
 *
 * Sizes follow the destination page's rules: nothing under 12pt, buttons at least 44pt, text that wraps at 130%.
 * Pressables use a plain style with android_ripple (function styles break on the phone under NativeWind).
 */
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { ExternalLink, Helicopter, IdCard, Plane, Bus, Route, type LucideIcon } from "lucide-react-native";
import { getRemoteCard, PERMIT_CHECKED, type OfficialLink, type PermitInfo } from "@/data/remoteAccess";
import { useThemeColors } from "@/theme/useThemeColors";
import { withOpacity } from "@/components/withOpacity";

const MAX_FONT = 1.3;

function LinkButton({ link, tint }: { link: OfficialLink; tint: string }) {
  const c = useThemeColors();
  const open = async () => {
    try {
      await Linking.openURL(link.url);
    } catch {
      Alert.alert("Couldn't open the site", "Please check that a browser is available, then try again.");
    }
  };
  return (
    <Pressable
      onPress={() => void open()}
      accessibilityRole="link"
      accessibilityLabel={`${link.label}. Opens in your browser.`}
      android_ripple={{ color: withOpacity(tint, 0.2) }}
      style={{ minHeight: 44, marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: withOpacity(tint, 0.5), flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8 }}
    >
      <ExternalLink color={tint} size={16} />
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 13.5, lineHeight: 19, color: c.textPrimary, flexShrink: 1 }}>{link.label}</Text>
    </Pressable>
  );
}

function Row({ Icon, tint, label, text, link, first }: { Icon: LucideIcon; tint: string; label: string; text: string; link?: OfficialLink; first?: boolean }) {
  const c = useThemeColors();
  return (
    <View style={{ paddingTop: first ? 0 : 12, marginTop: first ? 0 : 12, borderTopWidth: first ? 0 : 1, borderTopColor: c.borderSoft }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Icon color={tint} size={18} />
        <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 14, lineHeight: 20, color: c.textPrimary, flex: 1 }}>{label}</Text>
      </View>
      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 21, color: c.textPrimary, marginTop: 3 }}>{text}</Text>
      {link ? <LinkButton link={link} tint={tint} /> : null}
    </View>
  );
}

export default function RemoteAccessCard({ destId, state }: { destId: string; state: string }) {
  const c = useThemeColors();
  const card = getRemoteCard(destId, state);
  if (!card) return null;

  const permit: PermitInfo | undefined = card.permit;
  const full = card.kind === "full" ? card.access : undefined;
  const header = full ? "How people actually get there" : permit?.title ?? "Before you go";
  const HeaderIcon = full ? Route : IdCard;

  return (
    <View
      accessible={false}
      style={{ marginHorizontal: 16, marginBottom: 14, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: withOpacity(c.gold, 0.4), backgroundColor: withOpacity(c.gold, 0.07) }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <HeaderIcon color={c.gold} size={19} />
        <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_700Bold", fontSize: 15.5, lineHeight: 22, color: c.gold, flex: 1 }}>{header}</Text>
      </View>

      {full ? (
        <>
          <Row first Icon={Plane} tint={c.teal} label="Gateway" text={full.gateway} />
          {full.road ? <Row Icon={Bus} tint={c.teal} label="Shared taxi, jeep or bus" text={full.road} /> : null}
          {full.helicopter ? <Row Icon={Helicopter} tint={c.teal} label="Helicopter" text={full.helicopter.text} link={full.helicopter.link} /> : null}
          {permit ? <Row Icon={IdCard} tint={c.gold} label={permit.title} text={permit.text} link={permit.link} /> : null}
        </>
      ) : permit ? (
        <View>
          <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 14, lineHeight: 21, color: c.textPrimary }}>{permit.text}</Text>
          {permit.link ? <LinkButton link={permit.link} tint={c.gold} /> : null}
        </View>
      ) : null}

      <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: "Poppins_400Regular", fontSize: 12.5, lineHeight: 18, color: c.textSecondary, marginTop: 12 }}>
        {full
          ? `Checked ${full.checked} (${full.sources}). Times and rules change, so confirm before you go.`
          : `Checked ${PERMIT_CHECKED} on the official site. Rules and fees change, so confirm before you book.`}
      </Text>
    </View>
  );
}
