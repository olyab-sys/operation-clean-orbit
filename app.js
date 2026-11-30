import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const $ = (id) => document.getElementById(id);
const loginView = $("login-view");
const appView = $("app-view");
const adminPanel = $("admin-panel");
const configError = $("config-error");
const signOutButton = $("sign-out");
const numberFormat = new Intl.NumberFormat("en-US");

let supabase;
let currentProfile = null;
let currentMission = null;

function showMessage(id, message, kind = "") {
  const el = $(id);
  el.textContent = message;
  el.className = `form-message ${kind}`.trim();
}

function setConnection(label, good = false) {
  $("connection-status").innerHTML = `<i></i> ${label}`;
  $("connection-status").classList.toggle("online", good);
}

function showLogin() {
  loginView.classList.remove("hidden");
  appView.classList.add("hidden");
  signOutButton.classList.add("hidden");
  setConnection("SIGN IN REQUIRED");
}

function showApp() {
  loginView.classList.add("hidden");
  appView.classList.remove("hidden");
  signOutButton.classList.remove("hidden");
  adminPanel.classList.toggle("hidden", currentProfile?.role !== "admin");
  setConnection("SECURE CONNECTION", true);
}

function validConfig() {
  return SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("YOUR-PROJECT") &&
    SUPABASE_ANON_KEY.length > 30 &&
    !SUPABASE_ANON_KEY.includes("YOUR_SUPABASE");
}

async function loadProfile(user) {
  const { data, error } = await supabase
    .from("profiles").select("id,email,role").eq("id", user.id).single();
  if (error) throw error;
  currentProfile = data;
}

async function loadMission() {
  showMessage("data-message", "Loading mission telemetry…");
  const { data, error } = await supabase
    .from("mission_state").select("*").eq("id", 1).single();
  if (error) {
    showMessage("data-message", `Could not load mission data: ${error.message}`, "error");
    throw error;
  }
  currentMission = data;
  renderMission(data);
  showMessage("data-message", "Mission telemetry is up to date.", "success");
}

function renderMission(data) {
  const total = Number(data.total_users);
  const processed = Number(data.processed_users);
  const remaining = Math.max(total - processed, 0);
  const percent = total > 0 ? Math.min(processed / total * 100, 100) : 0;

  $("total-value").textContent = numberFormat.format(total);
  $("processed-value").textContent = numberFormat.format(processed);
  $("remaining-value").textContent = numberFormat.format(remaining);
  $("percent-value").textContent = `${percent.toFixed(1)}%`;
  $("progress-fill").style.width = `${percent}%`;
  $("progress-count").textContent = `${numberFormat.format(processed)} of ${numberFormat.format(total)} users processed`;
  $("mission-state-label").textContent = percent >= 100 ? "MISSION COMPLETE" : "MISSION ACTIVE";
  $("ship").style.left = `${Math.min(percent, 100)}%`;
  $("ship").style.transform = `translate(-50%, -50%) rotate(12deg)`;
  document.querySelectorAll(".milestone").forEach((node) => {
    const point = Number(node.dataset.point);
    node.classList.toggle("reached", percent >= point);
  });

  const updated = data.updated_at ? new Date(data.updated_at) : null;
  $("last-updated").textContent = updated
    ? updated.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : "Not updated yet";
  $("updated-by").textContent = data.updated_by_email
    ? `Updated by ${data.updated_by_email}`
    : "Last mission update";

  if (currentProfile?.role === "admin") {
    $("total-input").value = total;
    $("processed-input").value = processed;
  }
}

$("login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const email = $("email").value.trim();
  const button = event.submitter;
  button.disabled = true;
  showMessage("login-message", "Sending your secure sign-in link…");
  try {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: window.location.href.split("#")[0]
      }
    });
    if (error) throw error;
    showMessage("login-message", "If this email belongs to an invited crew member, a sign-in link has been sent. Check your inbox.", "success");
  } catch (error) {
    showMessage("login-message", error.message || "Unable to send sign-in link.", "error");
  } finally {
    button.disabled = false;
  }
});

$("sign-out").addEventListener("click", async () => {
  await supabase.auth.signOut();
  currentProfile = null;
  currentMission = null;
  showLogin();
});

$("refresh-data").addEventListener("click", loadMission);

$("admin-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (currentProfile?.role !== "admin") return;
  const total = Number($("total-input").value);
  const processed = Number($("processed-input").value);
  if (!Number.isInteger(total) || total < 1 ||
      !Number.isInteger(processed) || processed < 0 || processed > total) {
    showMessage("admin-message", "Enter whole numbers. Processed users must be between 0 and the total.", "error");
    return;
  }
  const button = event.submitter;
  button.disabled = true;
  showMessage("admin-message", "Saving mission progress…");
  try {
    const { error } = await supabase.from("mission_state").update({
      total_users: total,
      processed_users: processed,
      updated_at: new Date().toISOString(),
      updated_by: currentProfile.id,
      updated_by_email: currentProfile.email
    }).eq("id", 1);
    if (error) throw error;
    await loadMission();
    showMessage("admin-message", "Mission progress saved successfully.", "success");
  } catch (error) {
    showMessage("admin-message", error.message || "Could not save mission progress.", "error");
  } finally {
    button.disabled = false;
  }
});

async function handleSession(session) {
  if (!session?.user) {
    currentProfile = null;
    showLogin();
    return;
  }
  try {
    await loadProfile(session.user);
    showApp();
    await loadMission();
  } catch (error) {
    showLogin();
    showMessage("login-message", `Your account could not be loaded: ${error.message}`, "error");
  }
}

if (!validConfig()) {
  loginView.classList.add("hidden");
  configError.classList.remove("hidden");
  setConnection("SETUP REQUIRED");
} else {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  supabase.auth.onAuthStateChange((_event, session) => {
    // Defer work out of the auth callback to avoid locking auth state.
    setTimeout(() => handleSession(session), 0);
  });
  supabase.auth.getSession().then(({ data }) => handleSession(data.session));
}
