//! Persistent state: settings, profiles (with contacts) and transfer history.

use rand::Rng;
use serde::{Deserialize, Serialize};
use std::path::PathBuf;

pub fn data_dir() -> PathBuf {
    dirs::config_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("Crocport")
}

pub fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

pub fn rand_hex(bytes: usize) -> String {
    let mut rng = rand::thread_rng();
    (0..bytes).map(|_| format!("{:02x}", rng.gen::<u8>())).collect()
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct Settings {
    pub relay_mode: String, // public | custom
    pub custom_relay: String,
    pub croc_path: String,
    pub auto_download_croc: bool,
    pub pack_mode: String, // auto | always | never
    pub upload_limit_kbps: u32,
    pub download_limit_kbps: u32,
    pub ask_before_receive: bool,
    pub auto_open_folder: bool,
    pub startup_animation: bool,
    pub reduce_motion: bool,
    pub check_updates: bool,
    pub debug: bool,
    pub active_profile: String,
    pub last_send_dir: String,
    pub last_recv_dir: String,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            relay_mode: "public".into(),
            custom_relay: String::new(),
            croc_path: String::new(),
            auto_download_croc: true,
            pack_mode: "auto".into(),
            upload_limit_kbps: 0,
            download_limit_kbps: 0,
            ask_before_receive: true,
            auto_open_folder: false,
            startup_animation: true,
            reduce_motion: false,
            check_updates: true,
            debug: false,
            active_profile: String::new(),
            last_send_dir: String::new(),
            last_recv_dir: String::new(),
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct Contact {
    pub id: String,
    pub name: String,
    pub note: String,
    pub trusted: bool,
    pub transfers: u32,
    pub last_seen: u64,
}

#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(default)]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub handle: String,
    pub color: String, // avatar gradient key
    pub avatar: String, // optional small data URL
    pub device_id: String,
    pub created: u64,
    pub download_folder: String,
    pub theme: String,
    pub accent: String,
    pub contacts: Vec<Contact>,
}

impl Default for Profile {
    fn default() -> Self {
        Self {
            id: String::new(),
            name: "Guest".into(),
            handle: "guest".into(),
            color: "lagoon".into(),
            avatar: String::new(),
            device_id: String::new(),
            created: 0,
            download_folder: dirs::download_dir()
                .map(|p| p.to_string_lossy().into_owned())
                .unwrap_or_default(),
            theme: "obsidian".into(),
            accent: "#36e2a8".into(),
            contacts: vec![],
        }
    }
}

pub fn slug(name: &str) -> String {
    let s: String = name
        .to_lowercase()
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() { c } else { '-' })
        .collect();
    let s = s.split('-').filter(|p| !p.is_empty()).collect::<Vec<_>>().join("-");
    let s: String = s.chars().take(14).collect();
    if s.is_empty() { "guest".into() } else { s }
}

impl Profile {
    pub fn new(name: &str) -> Self {
        let name = name.trim();
        let name = if name.is_empty() { "Guest" } else { name };
        let colors = ["lagoon", "ember", "orchid", "meadow", "sky", "rose"];
        let color = colors[rand::thread_rng().gen_range(0..colors.len())];
        Self {
            id: rand_hex(6),
            name: name.to_string(),
            handle: slug(name),
            color: color.into(),
            device_id: rand_hex(8),
            created: now_ms(),
            ..Default::default()
        }
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct Transfer {
    pub id: String,
    pub profile_id: String,
    pub direction: String, // send | receive
    pub status: String,    // preparing | waiting | running | completed | failed | canceled
    pub phase: String,     // connecting | packing | waiting | transferring | unpacking
    pub created: u64,
    pub started: u64,
    pub ended: u64,
    pub code: String,
    pub name: String,
    pub paths: Vec<String>,
    pub dest: String,
    pub bytes_total: u64,
    pub bytes_done: u64,
    pub percent: f64,
    pub speed_bps: f64,
    pub eta_secs: Option<u64>,
    pub packed: bool,
    pub peer: String,
    pub error: String,
}

#[derive(Serialize, Deserialize, Default)]
struct HistoryFile {
    items: Vec<Transfer>,
}

#[derive(Serialize, Deserialize, Default)]
struct ProfilesFile {
    profiles: Vec<Profile>,
}

pub struct Store {
    pub settings: Settings,
    pub profiles: Vec<Profile>,
    pub history: Vec<Transfer>,
}

fn read_json<T: for<'de> Deserialize<'de> + Default>(name: &str) -> T {
    std::fs::read_to_string(data_dir().join(name))
        .ok()
        .and_then(|s| serde_json::from_str(s.trim_start_matches('\u{feff}')).ok())
        .unwrap_or_default()
}

fn write_json<T: Serialize>(name: &str, value: &T) {
    let dir = data_dir();
    let _ = std::fs::create_dir_all(&dir);
    let tmp = dir.join(format!("{name}.tmp"));
    if let Ok(text) = serde_json::to_string_pretty(value) {
        if std::fs::write(&tmp, text).is_ok() {
            let _ = std::fs::rename(&tmp, dir.join(name));
        }
    }
}

impl Store {
    pub fn load() -> Self {
        let settings: Settings = read_json("settings.json");
        let pf: ProfilesFile = read_json("profiles.json");
        let hf: HistoryFile = read_json("history.json");
        let mut s = Self { settings, profiles: pf.profiles, history: hf.items };
        if s.profiles.is_empty() {
            let p = Profile::new("Guest");
            s.settings.active_profile = p.id.clone();
            s.profiles.push(p);
            s.save_all();
        }
        if !s.profiles.iter().any(|p| p.id == s.settings.active_profile) {
            s.settings.active_profile = s.profiles[0].id.clone();
        }
        s
    }

    pub fn save_settings(&self) { write_json("settings.json", &self.settings); }
    pub fn save_profiles(&self) { write_json("profiles.json", &ProfilesFile { profiles: self.profiles.clone() }); }
    pub fn save_history(&self) { write_json("history.json", &HistoryFile { items: self.history.clone() }); }
    pub fn save_all(&self) { self.save_settings(); self.save_profiles(); self.save_history(); }

    pub fn active(&self) -> &Profile {
        self.profiles
            .iter()
            .find(|p| p.id == self.settings.active_profile)
            .unwrap_or(&self.profiles[0])
    }

    pub fn active_mut(&mut self) -> &mut Profile {
        let id = self.settings.active_profile.clone();
        let idx = self.profiles.iter().position(|p| p.id == id).unwrap_or(0);
        &mut self.profiles[idx]
    }

    pub fn push_history(&mut self, t: Transfer) {
        self.history.retain(|h| h.id != t.id);
        self.history.insert(0, t);
        self.history.truncate(500);
        self.save_history();
    }

    pub fn remember_contact(&mut self, profile_id: &str, handle: &str) {
        if handle.is_empty() { return; }
        if let Some(p) = self.profiles.iter_mut().find(|p| p.id == profile_id) {
            if p.handle == handle { return; }
            if let Some(c) = p.contacts.iter_mut().find(|c| c.id == handle) {
                c.transfers += 1;
                c.last_seen = now_ms();
            } else {
                p.contacts.push(Contact {
                    id: handle.to_string(),
                    name: handle.to_string(),
                    transfers: 1,
                    last_seen: now_ms(),
                    ..Default::default()
                });
            }
            self.save_profiles();
        }
    }
}
