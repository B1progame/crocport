#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod croc;
mod store;
mod transfer;
mod update;

use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, VecDeque};
use std::sync::Mutex;
use std::time::{Duration, Instant};
use store::{Profile, Settings, Store, Transfer};
use tauri::{AppHandle, Emitter, Manager, State, WebviewWindow};
use tokio::sync::oneshot;

pub struct Live {
    pub t: Transfer,
    pub last_emit: Instant,
}

pub struct AppState {
    pub store: Mutex<Store>,
    pub live: Mutex<HashMap<String, Live>>,
    pub cancels: Mutex<HashMap<String, oneshot::Sender<()>>>,
    pub logs: Mutex<VecDeque<Value>>,
    pub http: reqwest::Client,
}

pub fn reveal(path: &str) {
    let p = std::path::Path::new(path);
    let mut cmd = std::process::Command::new("explorer");
    if p.is_file() {
        cmd.arg(format!("/select,{}", path.replace('/', "\\")));
    } else {
        cmd.arg(path.replace('/', "\\"));
    }
    let _ = cmd.spawn();
}

#[derive(Serialize)]
struct Snapshot {
    settings: Settings,
    profiles: Vec<Profile>,
    active: String,
    history: Vec<Transfer>,
    live: Vec<Transfer>,
    version: String,
}

fn snapshot(st: &AppState) -> Snapshot {
    let s = st.store.lock().unwrap();
    let live: Vec<Transfer> = st.live.lock().unwrap().values().map(|l| l.t.clone()).collect();
    Snapshot {
        settings: s.settings.clone(),
        profiles: s.profiles.clone(),
        active: s.settings.active_profile.clone(),
        history: s.history.clone(),
        live,
        version: update::VERSION.to_string(),
    }
}

#[tauri::command]
fn get_state(st: State<AppState>) -> Snapshot {
    snapshot(&st)
}

#[tauri::command]
fn save_settings(st: State<AppState>, settings: Settings) {
    let mut s = st.store.lock().unwrap();
    let active = s.settings.active_profile.clone();
    s.settings = settings;
    s.settings.active_profile = active;
    s.save_settings();
}

#[tauri::command]
fn save_profile(st: State<AppState>, profile: Profile) {
    let mut s = st.store.lock().unwrap();
    if let Some(p) = s.profiles.iter_mut().find(|p| p.id == profile.id) {
        let mut np = profile;
        np.handle = store::slug(&np.handle);
        if np.name.trim().is_empty() {
            np.name = p.name.clone();
        }
        *p = np;
        s.save_profiles();
    }
}

#[tauri::command]
fn create_profile(st: State<AppState>, name: String) -> Profile {
    let mut s = st.store.lock().unwrap();
    let mut p = Profile::new(&name);
    // New profiles inherit the current look so switching stays calm.
    let cur = s.active().clone();
    p.theme = cur.theme;
    p.accent = cur.accent;
    s.profiles.push(p.clone());
    s.settings.active_profile = p.id.clone();
    s.save_all();
    p
}

#[tauri::command]
fn switch_profile(st: State<AppState>, id: String) {
    let mut s = st.store.lock().unwrap();
    if s.profiles.iter().any(|p| p.id == id) {
        s.settings.active_profile = id;
        s.save_settings();
    }
}

#[tauri::command]
fn delete_profile(st: State<AppState>, id: String) -> Result<(), String> {
    let mut s = st.store.lock().unwrap();
    if s.profiles.len() <= 1 {
        return Err("At least one profile is required.".into());
    }
    s.profiles.retain(|p| p.id != id);
    s.history.retain(|h| h.profile_id != id);
    if s.settings.active_profile == id {
        s.settings.active_profile = s.profiles[0].id.clone();
    }
    s.save_all();
    Ok(())
}

#[derive(Deserialize)]
struct SendArgs {
    paths: Vec<String>,
    pack: Option<String>,
}

#[tauri::command]
fn start_send(app: AppHandle, args: SendArgs) -> Result<Transfer, String> {
    if args.paths.is_empty() {
        return Err("Nothing selected".into());
    }
    {
        let st = app.state::<AppState>();
        let mut s = st.store.lock().unwrap();
        if let Some(parent) = std::path::Path::new(&args.paths[0]).parent() {
            s.settings.last_send_dir = parent.to_string_lossy().into_owned();
            s.save_settings();
        }
    }
    Ok(transfer::start_send(&app, transfer::SendRequest { paths: args.paths, pack_mode: args.pack, name: None }))
}

#[derive(Deserialize)]
struct RecvArgs {
    code: String,
    dest: Option<String>,
    overwrite: Option<bool>,
}

#[tauri::command]
fn start_receive(app: AppHandle, args: RecvArgs) -> Result<Transfer, String> {
    let code = args.code.trim().to_string();
    if code.len() < 6 {
        return Err("That code looks too short.".into());
    }
    let dest = {
        let st = app.state::<AppState>();
        let mut s = st.store.lock().unwrap();
        let d = args.dest.filter(|d| !d.is_empty()).unwrap_or_else(|| s.active().download_folder.clone());
        s.settings.last_recv_dir = d.clone();
        s.save_settings();
        d
    };
    Ok(transfer::start_receive(&app, code, dest, args.overwrite.unwrap_or(false)))
}

#[tauri::command]
fn cancel_transfer(app: AppHandle, id: String) {
    transfer::cancel(&app, &id);
}

#[tauri::command]
fn remove_history(st: State<AppState>, id: Option<String>) {
    let mut s = st.store.lock().unwrap();
    let active = s.settings.active_profile.clone();
    match id {
        Some(id) => s.history.retain(|h| h.id != id),
        None => s.history.retain(|h| h.profile_id != active),
    }
    s.save_history();
}

#[tauri::command]
fn open_path(path: String) {
    reveal(&path);
}

/// Opens a GitHub link in the default browser. Only github.com https links are allowed.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://github.com/") || url.chars().any(|c| c.is_whitespace() || c == '"') {
        return Err("Only GitHub links can be opened".into());
    }
    std::process::Command::new("explorer").arg(&url).spawn().map(|_| ()).map_err(|e| e.to_string())
}

#[derive(Serialize)]
struct FileInfo {
    path: String,
    name: String,
    is_dir: bool,
    files: u64,
    bytes: u64,
}

#[tauri::command]
async fn file_info(paths: Vec<String>) -> Vec<FileInfo> {
    tokio::task::spawn_blocking(move || {
        paths
            .into_iter()
            .map(|p| {
                let pb = std::path::Path::new(&p);
                let sc = transfer::scan(std::slice::from_ref(&p));
                FileInfo {
                    name: pb.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| p.clone()),
                    is_dir: pb.is_dir(),
                    files: sc.files,
                    bytes: sc.bytes,
                    path: p,
                }
            })
            .collect()
    })
    .await
    .unwrap_or_default()
}

#[tauri::command]
async fn croc_status(st: State<'_, AppState>) -> Result<croc::CrocInfo, ()> {
    let s = st.store.lock().unwrap().settings.clone();
    Ok(croc::detect(&s).await)
}

#[tauri::command]
async fn croc_install(st: State<'_, AppState>) -> Result<croc::CrocInfo, String> {
    let http = st.http.clone();
    croc::download(&http).await
}

#[tauri::command]
async fn croc_check_update(st: State<'_, AppState>) -> Result<croc::CrocUpdate, ()> {
    let s = st.store.lock().unwrap().settings.clone();
    let http = st.http.clone();
    Ok(croc::check_update(&http, &s).await)
}

#[tauri::command]
async fn app_check_update(st: State<'_, AppState>) -> Result<update::UpdateInfo, ()> {
    let http = st.http.clone();
    Ok(update::check(&http).await)
}

#[tauri::command]
async fn app_install_update(app: AppHandle, url: String, name: String) -> Result<(), String> {
    let http = app.state::<AppState>().http.clone();
    let path = update::download(&http, &url, &name).await?;
    std::process::Command::new(&path).spawn().map_err(|e| e.to_string())?;
    app.exit(0);
    Ok(())
}

#[tauri::command]
fn get_logs(st: State<AppState>) -> Vec<Value> {
    st.logs.lock().unwrap().iter().cloned().collect()
}

#[tauri::command]
fn clear_logs(st: State<AppState>) {
    st.logs.lock().unwrap().clear();
}

#[tauri::command]
fn set_window_effect(window: WebviewWindow, effect: String) -> bool {
    use tauri::utils::config::WindowEffectsConfig;
    use tauri::window::{Color, Effect};
    let cfg = match effect.as_str() {
        "acrylic" => Some(WindowEffectsConfig {
            effects: vec![Effect::Acrylic],
            state: None,
            radius: None,
            color: Some(Color(14, 16, 22, 120)),
            interactive: false,
        }),
        "mica" => Some(WindowEffectsConfig { effects: vec![Effect::Mica], state: None, radius: None, color: None, interactive: false }),
        _ => None,
    };
    window.set_effects(cfg).is_ok()
}

/// Imports profiles and look from the old Python CrocDrop, if present.
#[tauri::command]
fn import_crocdrop(st: State<AppState>) -> Result<u32, String> {
    let path = dirs::config_dir().ok_or("no config dir")?.join("CrocDrop").join("state").join("settings.json");
    let text = std::fs::read_to_string(&path).map_err(|_| "No CrocDrop data found".to_string())?;
    let v: Value = serde_json::from_str(text.trim_start_matches('\u{feff}')).map_err(|e| e.to_string())?;
    let mut s = st.store.lock().unwrap();
    let mut n = 0;
    let accent = v["accent_color"].as_str().unwrap_or("#36e2a8").to_string();
    let folder = v["default_download_folder"].as_str().unwrap_or("").to_string();
    if let Some(list) = v["profiles"].as_array() {
        for name in list.iter().filter_map(|x| x.as_str()) {
            if s.profiles.iter().any(|p| p.name.eq_ignore_ascii_case(name)) {
                continue;
            }
            let mut p = Profile::new(name);
            p.accent = accent.clone();
            if !folder.is_empty() {
                p.download_folder = folder.clone();
            }
            s.profiles.push(p);
            n += 1;
        }
    }
    if let Some(map) = v["trusted_devices"].as_object() {
        let p = s.active_mut();
        for (k, val) in map {
            if !p.contacts.iter().any(|c| &c.id == k) {
                p.contacts.push(store::Contact { id: k.clone(), name: val.as_str().unwrap_or(k).to_string(), trusted: true, ..Default::default() });
            }
        }
    }
    s.save_all();
    Ok(n)
}

/// Sends a small file to ourselves through the relay to prove the full path works.
#[tauri::command]
async fn selftest(app: AppHandle) -> Result<Value, String> {
    let dir = std::env::temp_dir().join(format!("crocport-selftest-{}", store::rand_hex(3)));
    let out = dir.join("out");
    std::fs::create_dir_all(&out).map_err(|e| e.to_string())?;
    let file = dir.join("selftest.bin");
    std::fs::write(&file, vec![0x5Au8; 512 * 1024]).map_err(|e| e.to_string())?;
    let started = Instant::now();
    let sent = transfer::start_send(&app, transfer::SendRequest {
        paths: vec![file.to_string_lossy().into_owned()],
        pack_mode: Some("never".into()),
        name: Some("Self-test".into()),
    });
    let wait_for = |app: &AppHandle, id: &str| {
        let app = app.clone();
        let id = id.to_string();
        async move {
            for _ in 0..600 {
                tokio::time::sleep(Duration::from_millis(100)).await;
                if !app.state::<AppState>().live.lock().unwrap().contains_key(&id) {
                    break;
                }
            }
        }
    };
    // Wait until the sender is listening.
    for _ in 0..300 {
        tokio::time::sleep(Duration::from_millis(100)).await;
        let st = app.state::<AppState>();
        let live = st.live.lock().unwrap();
        match live.get(&sent.id) {
            Some(l) if l.t.status == "waiting" || l.t.status == "running" => break,
            None => break,
            _ => {}
        }
    }
    let recv = transfer::start_receive(&app, sent.code.clone(), out.to_string_lossy().into_owned(), true);
    wait_for(&app, &recv.id).await;
    wait_for(&app, &sent.id).await;
    let st = app.state::<AppState>();
    let (send_ok, recv_ok, err) = {
        let s = st.store.lock().unwrap();
        let a = s.history.iter().find(|h| h.id == sent.id);
        let b = s.history.iter().find(|h| h.id == recv.id);
        (
            a.map_or(false, |t| t.status == "completed"),
            b.map_or(false, |t| t.status == "completed"),
            b.map(|t| t.error.clone()).filter(|e| !e.is_empty()).or_else(|| a.map(|t| t.error.clone())).unwrap_or_default(),
        )
    };
    let size_ok = std::fs::metadata(out.join("selftest.bin")).map(|m| m.len() == 512 * 1024).unwrap_or(false);
    let _ = std::fs::remove_dir_all(&dir);
    Ok(json!({ "ok": send_ok && recv_ok && size_ok, "send": send_ok, "receive": recv_ok, "size_ok": size_ok, "error": err, "ms": started.elapsed().as_millis() as u64 }))
}

fn main() {
    let http = reqwest::Client::builder()
        .user_agent(concat!("Crocport/", env!("CARGO_PKG_VERSION")))
        .timeout(Duration::from_secs(120))
        .build()
        .expect("http client");
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(AppState {
            store: Mutex::new(Store::load()),
            live: Mutex::new(HashMap::new()),
            cancels: Mutex::new(HashMap::new()),
            logs: Mutex::new(VecDeque::new()),
            http,
        })
        .setup(|app| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
            }
            let _ = app.emit("ready", ());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_state, save_settings, save_profile, create_profile, switch_profile, delete_profile,
            start_send, start_receive, cancel_transfer, remove_history, open_path, open_url, file_info,
            croc_status, croc_install, croc_check_update, app_check_update, app_install_update,
            get_logs, clear_logs, set_window_effect, import_crocdrop, selftest
        ])
        .run(tauri::generate_context!())
        .expect("error while running Crocport");
}
