/**
 * The "Gender" dropdown on the email sign-up screens: a pill that opens a short list under itself. It is drawn with
 * plain React Native (no picker package), so it can ship as an app update.
 *
 * The list is drawn inside the form page (wrap the page in GenderMenuHost), not in a pop-up window: screen positions
 * come out wrong when sign-in opens as a sheet, which put the list on top of its own field.
 */
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { View, Text, Pressable, Keyboard, BackHandler } from "react-native";
import { Check, ChevronDown } from "lucide-react-native";

const MAX_FONT = 1.3;
const ROW = 50;

export type Gender = "male" | "female" | "other";

export const GENDER_OPTIONS: { value: Gender; label: string }[] = [
  { value: "male", label: "Male" },
  { value: "female", label: "Female" },
  { value: "other", label: "Others" },
];

type Choose = (v: Gender) => void;
interface Menu { top: number; left: number; width: number; value: Gender | null; onChange: Choose }

const OpenMenu = createContext<(field: View, value: Gender | null, onChange: Choose) => void>(() => {});

/** Wraps a whole form page, so the open list can sit on top of everything below the field. */
export function GenderMenuHost({ children }: { children: ReactNode }) {
  const pageRef = useRef<View>(null);
  const [menu, setMenu] = useState<Menu | null>(null);
  const close = () => setMenu(null);

  // Android's back button closes the list instead of leaving the screen.
  useEffect(() => {
    if (!menu) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { setMenu(null); return true; });
    return () => sub.remove();
  }, [menu]);

  const open = (field: View, value: Gender | null, onChange: Choose) => {
    if (!pageRef.current) return;
    field.measureLayout(pageRef.current, (x, y, width, height) => setMenu({ top: y + height + 6, left: x, width, value, onChange }));
  };

  return (
    <OpenMenu.Provider value={open}>
      <View ref={pageRef} collapsable={false} style={{ flexGrow: 1 }}>
        {/* Screen readers skip the form while the list is open. */}
        <View collapsable={false} accessibilityElementsHidden={!!menu} importantForAccessibility={menu ? "no-hide-descendants" : "auto"}>
          {children}
        </View>
        {menu && (
          <>
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close the list" style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }} />
            <View
              style={{
                position: "absolute", top: menu.top, left: menu.left, width: menu.width, borderRadius: 18, overflow: "hidden",
                backgroundColor: "#232C46", borderWidth: 1, borderColor: "rgba(255,255,255,0.3)",
                shadowColor: "#000000", shadowOpacity: 0.55, shadowRadius: 16, shadowOffset: { width: 0, height: 10 }, elevation: 12,
              }}
            >
              {GENDER_OPTIONS.map((option, i) => {
                const selected = option.value === menu.value;
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => { menu.onChange(option.value); close(); }}
                    accessibilityRole="menuitem"
                    accessibilityState={{ selected }}
                    android_ripple={{ color: "rgba(255,255,255,0.12)" }}
                    style={{
                      height: ROW, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18,
                      borderTopWidth: i === 0 ? 0 : 1, borderTopColor: "rgba(255,255,255,0.09)",
                      backgroundColor: selected ? "rgba(217,182,106,0.18)" : "transparent",
                    }}
                  >
                    <Text maxFontSizeMultiplier={MAX_FONT} style={{ fontFamily: selected ? "Poppins_600SemiBold" : "Poppins_400Regular", fontSize: 14.5, color: selected ? "#E8CC8B" : "#FFFFFF" }}>
                      {option.label}
                    </Text>
                    {selected && <Check color="#E8CC8B" size={16} />}
                  </Pressable>
                );
              })}
            </View>
          </>
        )}
      </View>
    </OpenMenu.Provider>
  );
}

interface Props {
  value: Gender | null;
  onChange: Choose;
  disabled?: boolean;
  invalid?: boolean;
}

export default function GenderSelect({ value, onChange, disabled, invalid }: Props) {
  const fieldRef = useRef<View>(null);
  const openMenu = useContext(OpenMenu);
  const chosen = GENDER_OPTIONS.find((o) => o.value === value)?.label ?? null;

  const open = () => {
    Keyboard.dismiss();
    if (fieldRef.current) openMenu(fieldRef.current, value, onChange);
  };

  return (
    <View ref={fieldRef} collapsable={false}>
      <Pressable
        onPress={open}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`Gender, ${chosen ?? "not chosen"}`}
        accessibilityHint="Opens the list of choices"
        style={{
          height: 52, borderWidth: invalid ? 1.5 : 1, borderColor: invalid ? "#F87171" : "rgba(255,255,255,0.28)", borderRadius: 999,
          paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6, opacity: disabled ? 0.6 : 1,
        }}
      >
        <Text numberOfLines={1} maxFontSizeMultiplier={MAX_FONT} style={{ flex: 1, fontFamily: "Poppins_400Regular", fontSize: 14.5, color: chosen ? "#FFFFFF" : "rgba(255,255,255,0.4)" }}>
          {chosen ?? "Select"}
        </Text>
        <ChevronDown color="#A9B1F5" size={18} />
      </Pressable>
    </View>
  );
}
