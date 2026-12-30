import * as Linking from "expo-linking";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { countries } from "./countries";
import { supabase } from "./session";
import { colors } from "./theme";
import { Busy, Button, Chip, Field, Muted, Progress, Screen, Title } from "./ui";

const REMEMBER = "settlingin.remember";

export type AuthMode = "login" | "register" | "forgot" | "verify" | "reset";

export function AuthScreen({ mode, onMode, onSignedIn }: { mode: AuthMode; onMode: (mode: AuthMode) => void; onSignedIn: () => Promise<void> }) {
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [firstName, setFirstName] = useState("");
  const [otherName, setOtherName] = useState("");
  const [lastName, setLastName] = useState("");
  const [countryIso, setCountryIso] = useState("GB");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [postcode, setPostcode] = useState("");
  const [terms, setTerms] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const [remember, setRemember] = useState(true);
  const [countryQuery, setCountryQuery] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const country = countries.find((item) => item.iso === countryIso) ?? countries[0];
  const matches = useMemo(() => countries.filter((item) => `${item.name} ${item.dial}`.toLowerCase().includes(countryQuery.toLowerCase())).slice(0, 8), [countryQuery]);

  useEffect(() => { void SecureStore.getItemAsync(REMEMBER).then((value) => { if (value) setEmail(value); }).catch(() => undefined); }, []);

  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
        if (error) throw new Error(error.message);
        if (remember) await SecureStore.setItemAsync(REMEMBER, email.trim().toLowerCase()).catch(() => undefined);
        else await SecureStore.deleteItemAsync(REMEMBER).catch(() => undefined);
        await onSignedIn();
      } else if (mode === "register") {
        if (password.length < 8) throw new Error("Use at least 8 characters.");
        if (password !== confirm) throw new Error("Passwords do not match.");
        if (!terms) throw new Error("Agree to the Terms and Privacy Policy to continue.");
        const digits = phone.replace(/\D/g, "");
        if (digits.length < 7 || digits.length > 15) throw new Error("Enter a phone number with 7 to 15 digits.");
        const { data, error } = await supabase.auth.signUp({
          email: email.trim().toLowerCase(),
          password,
          options: { data: { first_name: firstName.trim(), other_name: otherName.trim(), last_name: lastName.trim(), phone: `${country.dial} ${digits}`, country_iso: country.iso, account_type: "individual", marketing, city: city.trim(), postcode: postcode.trim() } },
        });
        if (error) throw new Error(error.message);
        if (data.session && data.user && (city.trim() || postcode.trim())) {
          await supabase.from("profiles").update({ city: city.trim(), postcode: postcode.trim() }).eq("id", data.user.id);
        }
        setMessage("Check your email to confirm the account, then sign in.");
        onMode("verify");
      } else if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
        if (error) throw new Error(error.message);
        setMessage("If that email has an account, a reset link is on its way.");
      } else if (mode === "verify") {
        const { error } = await supabase.auth.resend({ type: "signup", email: email.trim().toLowerCase() });
        if (error) throw new Error(error.message);
        setMessage("Verification email sent.");
      } else {
        if (password.length < 8) throw new Error("Use at least 8 characters.");
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw new Error(error.message);
        setMessage("Password updated. Sign in with the new password.");
        onMode("login");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "That did not work.");
    }
    setBusy(false);
  }

  async function google() {
    setBusy(true);
    const redirect = Linking.createURL("auth");
    const { data, error } = await supabase.auth.signInWithOAuth({ provider: "custom:google" as "google", options: { redirectTo: redirect, skipBrowserRedirect: true } });
    if (error || !data.url) {
      setMessage(error?.message || "Google sign-in could not start.");
      setBusy(false);
      return;
    }
    const result = await WebBrowser.openAuthSessionAsync(data.url, redirect);
    if (result.type === "success" && result.url) {
      const url = new URL(result.url);
      const code = url.searchParams.get("code");
      if (code) await supabase.auth.exchangeCodeForSession(code);
      await onSignedIn();
    }
    setBusy(false);
  }

  if (mode === "register") {
    return (
      <Screen>
        <Text style={styles.brand}>SettlingIN</Text>
        <Muted>Step {step + 1} of 5</Muted>
        <Progress step={step + 1} total={5} />
        {step === 0 ? <><Title>Personal information</Title><Field label="First name" value={firstName} onChange={setFirstName} /><Field label="Other name" value={otherName} onChange={setOtherName} placeholder="Optional" /><Field label="Last name" value={lastName} onChange={setLastName} /></> : null}
        {step === 1 ? <><Title>Contact details</Title><Field label="Email" value={email} onChange={setEmail} keyboard="email-address" /><Field label="Country" value={countryQuery} onChange={setCountryQuery} placeholder={country.name} /><View style={styles.wrap}>{matches.map((item) => <Chip key={item.iso} label={`${item.name} ${item.dial}`} selected={countryIso === item.iso} onPress={() => { setCountryIso(item.iso); setCountryQuery(item.name); }} />)}</View><Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" placeholder={`${country.dial} phone number`} /></> : null}
        {step === 2 ? <><Title>Address</Title><Muted>Add the city and postcode you are settling in. You can change these later.</Muted><Field label="City" value={city} onChange={setCity} /><Field label="Postcode" value={postcode} onChange={setPostcode} /></> : null}
        {step === 3 ? <><Title>Verification</Title><Field label="Password" value={password} onChange={setPassword} secure /><Field label="Confirm password" value={confirm} onChange={setConfirm} secure /><Pressable onPress={() => setTerms((value) => !value)}><Text style={styles.link}>{terms ? "Terms and Privacy Policy agreed" : "Agree to the Terms and Privacy Policy"}</Text></Pressable><Pressable onPress={() => setMarketing((value) => !value)}><Text style={styles.link}>{marketing ? "SettlingIN updates are on" : "Send me SettlingIN updates"}</Text></Pressable></> : null}
        {step === 4 ? <><Title>Ready to create your account</Title><Muted>{firstName} {lastName}</Muted><Muted>{email}</Muted><Muted>{country.dial} {phone}</Muted><Muted>{[city, postcode].filter(Boolean).join(" · ") || "Address can be added later"}</Muted></> : null}
        {message ? <Muted>{message}</Muted> : null}
        <Busy show={busy} />
        {step < 4 ? <Button label="Continue" onPress={() => setStep(step + 1)} /> : <Button label="Create account" onPress={() => void submit()} disabled={busy} />}
        {step > 0 ? <Button label="Back" tone="ghost" onPress={() => setStep(step - 1)} /> : <Button label="Back to sign in" tone="ghost" onPress={() => onMode("login")} />}
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={styles.brand}>SettlingIN</Text>
      <Title>{mode === "forgot" ? "Forgot password" : mode === "verify" ? "Confirm your email" : mode === "reset" ? "Reset password" : "Welcome back"}</Title>
      <Muted>{mode === "verify" ? "Open the confirmation link in your email, then sign in. You can resend the email here." : mode === "forgot" ? "We will send a reset link to the email on your account." : "Use the same account as the SettlingIN website."}</Muted>
      {mode !== "reset" ? <Field label="Email" value={email} onChange={setEmail} keyboard="email-address" /> : null}
      {mode === "login" || mode === "reset" ? <Field label={mode === "reset" ? "New password" : "Password"} value={password} onChange={setPassword} secure /> : null}
      {mode === "login" ? <Pressable onPress={() => setRemember((value) => !value)}><Text style={styles.link}>{remember ? "Remember me is on" : "Remember me is off"}</Text></Pressable> : null}
      {message ? <Muted>{message}</Muted> : null}
      <Busy show={busy} />
      <Button label={mode === "login" ? "Sign in" : mode === "forgot" ? "Send reset link" : mode === "verify" ? "Resend email" : "Save password"} onPress={() => void submit()} disabled={busy} />
      {mode === "login" ? <Button label="Continue with Google" tone="ghost" onPress={() => void google()} /> : null}
      {mode === "login" ? <Button label="Forgot password" tone="ghost" onPress={() => onMode("forgot")} /> : null}
      {mode === "login" ? <Button label="Create an account" tone="ghost" onPress={() => onMode("register")} /> : null}
      {mode !== "login" ? <Button label="Back to sign in" tone="ghost" onPress={() => onMode("login")} /> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { color: colors.primary, fontSize: 18, fontWeight: "800", letterSpacing: -0.3 },
  link: { color: colors.primary, fontWeight: "700", fontSize: 15 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
