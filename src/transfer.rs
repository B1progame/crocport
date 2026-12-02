//! Transfer engine: spawns croc, parses its output, packs/unpacks archives.

use crate::croc;
use crate::store::{data_dir, now_ms, rand_hex, slug, Transfer};
use crate::{AppState, Live};
use rand::Rng;
use regex_lite::Regex;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};
use tokio::io::AsyncReadExt;
use tokio::process::Command;
use tokio::sync::{mpsc, oneshot};
use walkdir::WalkDir;

const WORDS: &[&str] = &[
    "amber", "anchor", "arctic", "aspen", "atlas", "aurora", "autumn", "badger", "basil", "beacon", "birch", "bison",
    "bloom", "bramble", "breeze", "bronze", "cactus", "canyon", "cedar", "cherry", "cinder", "cliff", "clover",
    "cobalt", "comet", "copper", "coral", "cosmos", "crane", "crimson", "crystal", "dahlia", "dawn", "delta",
    "desert", "dolphin", "dragon", "dusk", "eagle", "ember", "falcon", "fern", "fjord", "flint", "forest", "fox",
    "frost", "galaxy", "garnet", "gecko", "glacier", "granite", "harbor", "hazel", "heron", "horizon", "indigo",
    "iris", "island", "ivory", "jade", "jasper", "juniper", "kestrel", "lagoon", "lantern", "lemon", "lilac",
    "lotus", "lunar", "maple", "marble", "meadow", "mist", "monsoon", "moss", "nebula", "nectar", "oasis", "ocean",
    "olive", "onyx", "opal", "orchid", "otter", "panda", "pearl", "pebble", "pine", "plum", "polar", "poppy",
    "prairie", "quartz", "quill", "raven", "reef", "ridge", "river", "robin", "saffron", "sage", "sapphire",
    "sequoia", "shadow", "silver", "sky", "solar", "sparrow", "spruce", "stone", "summit", "sunset", "swan",
    "tango", "teal", "thunder", "tiger", "topaz", "tulip", "tundra", "umber", "valley", "velvet", "violet", "walnut",
    "willow", "winter", "wolf", "yarrow", "zephyr", "zinc",
];

pub fn gen_code(packed: bool, handle: &str) -> String {
    let mut rng = rand::thread_rng();
    let w = |r: &mut rand::rngs::ThreadRng| WORDS[r.gen_range(0..WORDS.len())];
    let mut code = format!("{:04}-{}-{}-{}", rng.gen_range(1000..9999), w(&mut rng), w(&mut rng), w(&mut rng));
    if packed {
        code.push_str("~z");
    }
    if !handle.is_empty() {
        code.push('~');
        code.push_str(handle);
    }
    code
}

pub struct CodeInfo {
    pub packed: bool,
    pub peer: String,
}

pub fn parse_code(code: &str) -> CodeInfo {
    let mut parts = code.split('~');
    let _ = parts.next();
    let mut packed = false;
    let mut peer = String::new();
    for p in parts {
        if p == "z" && !packed {
            packed = true;
        } else if !p.is_empty() {
            peer = slug(p);
        }
    }
    CodeInfo { packed, peer }
}

fn strip_ansi(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    let mut chars = s.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '\u{1b}' {
            if chars.peek() == Some(&'[') {
                chars.next();
                while let Some(&n) = chars.peek() {
                    chars.next();
                    if n.is_ascii_alphabetic() {
                        break;
                    }
                }
            }
        } else {
            out.push(c);
        }
    }
    out
}

fn unit_mult(u: &str) -> f64 {
    match u.to_uppercase().as_str() {
        "KB" | "KIB" => 1024.0,
        "MB" | "MIB" => 1024.0 * 1024.0,
        "GB" | "GIB" => 1024.0 * 1024.0 * 1024.0,
        "TB" | "TIB" => 1024.0_f64.powi(4),
        _ => 1.0,
    }
}

fn parse_dur(s: &str) -> Option<u64> {
    let mut total = 0u64;
    let mut num = String::new();
    let mut any = false;
    for c in s.chars() {
        if c.is_ascii_digit() {
            num.push(c);
        } else {
            let n: u64 = num.parse().ok()?;
            num.clear();
            total += match c {
                'h' => n * 3600,
                'm' => n * 60,
                's' => n,
                _ => return None,
            };
            any = true;
        }
    }
    any.then_some(total)
}

struct Patterns {
    pct: Regex,
    bytes: Regex,
    eta: Regex,
    size: Regex,
}

impl Patterns {
    fn new() -> Self {
        Self {
            pct: Regex::new(r"(\d{1,3})%").unwrap(),
            bytes: Regex::new(r"\(([\d.]+)\s*([KMGT]?i?B)?/([\d.]+)\s*([KMGT]?i?B),\s*([\d.]+)\s*([KMGT]?i?B)/s\)").unwrap(),
            eta: Regex::new(r"\[(\w+):(\w+)\]").unwrap(),
            size: Regex::new(r"'[^']*'\s*\(([\d.]+)\s*([KMGT]?i?B)\)").unwrap(),
        }
    }
}

// ---------------------------------------------------------------- live updates

pub fn mutate<F: FnOnce(&mut Transfer)>(app: &AppHandle, id: &str, force: bool, f: F) {
    let st = app.state::<AppState>();
    let mut live = st.live.lock().unwrap();
    if let Some(l) = live.get_mut(id) {
        f(&mut l.t);
        if force || l.last_emit.elapsed() >= Duration::from_millis(80) {
            l.last_emit = Instant::now();
            let _ = app.emit("transfer", &l.t);
        }
    }
}

pub fn log(app: &AppHandle, id: &str, line: &str) {
    let st = app.state::<AppState>();
    let entry = serde_json::json!({ "t": now_ms(), "id": id, "line": line });
    {
        let mut logs = st.logs.lock().unwrap();
        logs.push_back(entry.clone());
        while logs.len() > 800 {
            logs.pop_front();
        }
    }
    let _ = app.emit("log", entry);
}

fn finish(app: &AppHandle, id: &str, status: &str, error: &str) {
    let st = app.state::<AppState>();
    let t = {
        let mut live = st.live.lock().unwrap();
        live.remove(id).map(|mut l| {
            l.t.status = status.into();
            l.t.error = error.into();
            l.t.ended = now_ms();
            l.t.speed_bps = 0.0;
            l.t.eta_secs = None;
            if status == "completed" {
                l.t.percent = 100.0;
                if l.t.bytes_total > 0 {
                    l.t.bytes_done = l.t.bytes_total;
                }
            }
            l.t
        })
    };
    st.cancels.lock().unwrap().remove(id);
    if let Some(t) = t {
        let (open, dest) = {
            let mut store = st.store.lock().unwrap();
            store.push_history(t.clone());
            if t.status == "completed" && t.direction == "receive" {
                store.remember_contact(&t.profile_id, &t.peer);
            }
            (store.settings.auto_open_folder, t.dest.clone())
        };
        let _ = app.emit("transfer", &t);
        let _ = app.emit("profiles-changed", ());
        if open && t.status == "completed" && t.direction == "receive" && !dest.is_empty() {
            crate::reveal(&dest);
        }
    }
}

// ---------------------------------------------------------------- packing

pub struct Scan {
    pub files: u64,
    pub bytes: u64,
    pub has_dir: bool,
}

pub fn scan(paths: &[String]) -> Scan {
    let mut s = Scan { files: 0, bytes: 0, has_dir: false };
    for p in paths {
        let pb = Path::new(p);
        if pb.is_dir() {
            s.has_dir = true;
            for e in WalkDir::new(pb).into_iter().filter_map(|e| e.ok()) {
                if e.file_type().is_file() {
                    s.files += 1;
                    s.bytes += e.metadata().map(|m| m.len()).unwrap_or(0);
                }
            }
        } else if let Ok(m) = std::fs::metadata(pb) {
            s.files += 1;
            s.bytes += m.len();
        }
    }
    s
}

fn pack(paths: &[String], out: &Path, total: u64, mut progress: impl FnMut(u64, u64)) -> Result<(), String> {
    use std::io::{Read, Write};
    use zip::write::SimpleFileOptions;
    let file = std::fs::File::create(out).map_err(|e| e.to_string())?;
    let mut zw = zip::ZipWriter::new(std::io::BufWriter::with_capacity(1 << 20, file));
    let mut done = 0u64;
    let mut buf = vec![0u8; 1 << 20];
    let mut add = |zw: &mut zip::ZipWriter<_>, disk: &Path, name: String| -> Result<(), String> {
        let len = std::fs::metadata(disk).map(|m| m.len()).unwrap_or(0);
        let ext = disk.extension().and_then(|e| e.to_str()).unwrap_or("").to_lowercase();
        let already = ["zip", "7z", "rar", "gz", "xz", "zst", "jpg", "jpeg", "png", "webp", "mp4", "mkv", "mp3", "flac", "m4a", "avif"]
            .contains(&ext.as_str());
        let mut opts = SimpleFileOptions::default().large_file(len >= 3_900_000_000);
        opts = if already {
            opts.compression_method(zip::CompressionMethod::Stored)
        } else {
            opts.compression_method(zip::CompressionMethod::Deflated).compression_level(Some(1))
        };
        zw.start_file(name, opts).map_err(|e| e.to_string())?;
        let mut f = std::fs::File::open(disk).map_err(|e| e.to_string())?;
        loop {
            let n = f.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            zw.write_all(&buf[..n]).map_err(|e| e.to_string())?;
            done += n as u64;
            progress(done, total);
        }
        Ok(())
    };
    for p in paths {
        let pb = PathBuf::from(p);
        let base = pb.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "item".into());
        if pb.is_dir() {
            for e in WalkDir::new(&pb).into_iter().filter_map(|e| e.ok()) {
                if e.file_type().is_file() {
                    let rel = e.path().strip_prefix(&pb).unwrap_or(e.path());
                    let name = format!("{}/{}", base, rel.to_string_lossy().replace('\\', "/"));
                    add(&mut zw, e.path(), name)?;
                }
            }
        } else {
            add(&mut zw, &pb, base)?;
        }
    }
    zw.finish().map_err(|e| e.to_string())?;
    Ok(())
}

fn unique(path: PathBuf) -> PathBuf {
    if !path.exists() {
        return path;
    }
    let stem = path.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default();
    let ext = path.extension().map(|s| format!(".{}", s.to_string_lossy())).unwrap_or_default();
    for i in 1..1000 {
        let c = path.with_file_name(format!("{stem} ({i}){ext}"));
        if !c.exists() {
            return c;
        }
    }
    path
}

fn unpack(archive: &Path, dest: &Path, overwrite: bool, mut progress: impl FnMut(u64, u64)) -> Result<(), String> {
    let f = std::fs::File::open(archive).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipArchive::new(std::io::BufReader::new(f)).map_err(|e| e.to_string())?;
    let total: u64 = (0..zip.len()).filter_map(|i| zip.by_index(i).ok().map(|f| f.size())).sum();
    let mut done = 0u64;
    let mut buf = vec![0u8; 1 << 20];
    for i in 0..zip.len() {
        let mut entry = zip.by_index(i).map_err(|e| e.to_string())?;
        let Some(rel) = entry.enclosed_name() else { continue };
        let mut target = dest.join(rel);
        if entry.is_dir() {
            std::fs::create_dir_all(&target).map_err(|e| e.to_string())?;
            continue;
        }
        if let Some(parent) = target.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        if !overwrite {
            target = unique(target);
        }
        let mut out = std::io::BufWriter::new(std::fs::File::create(&target).map_err(|e| e.to_string())?);
        loop {
            let n = std::io::Read::read(&mut entry, &mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            std::io::Write::write_all(&mut out, &buf[..n]).map_err(|e| e.to_string())?;
            done += n as u64;
            progress(done, total);
        }
    }
    Ok(())
}

// ---------------------------------------------------------------- process

async fn reader<R: tokio::io::AsyncRead + Unpin + Send + 'static>(mut r: R, tx: mpsc::UnboundedSender<String>) {
    let mut buf = [0u8; 8192];
    let mut line: Vec<u8> = vec![];
    loop {
        match r.read(&mut buf).await {
            Ok(0) | Err(_) => break,
            Ok(n) => {
                for &b in &buf[..n] {
                    if b == b'\n' || b == b'\r' {
                        if !line.is_empty() {
                            let _ = tx.send(String::from_utf8_lossy(&line).into_owned());
                            line.clear();
                        }
                    } else {
                        line.push(b);
                    }
                }
            }
        }
    }
    if !line.is_empty() {
        let _ = tx.send(String::from_utf8_lossy(&line).into_owned());
    }
}

fn friendly_error(raw: &str) -> String {
    let l = raw.to_lowercase();
    if l.contains("not ready") || l.contains("peer disconnected") {
        "The other side disconnected or the code is wrong.".into()
    } else if l.contains("could not connect") || l.contains("dial") || l.contains("no such host") {
        "Could not reach the relay. Check your connection or relay setting.".into()
    } else if l.contains("room") && l.contains("full") {
        "That code is already in use.".into()
    } else {
        raw.trim().to_string()
    }
}

async fn run_croc(app: &AppHandle, id: &str, args: Vec<String>, bin: String, cancel: oneshot::Receiver<()>) -> Result<(), String> {
    let mut cmd = Command::new(&bin);
    cmd.args(&args).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped()).kill_on_drop(true);
    if let Some(cache) = dirs::cache_dir() {
        let wd = cache.join("Crocport").join("run");
        let _ = std::fs::create_dir_all(&wd);
        cmd.current_dir(wd);
    }
    croc::hide(&mut cmd);
    log(app, id, &format!("$ croc {}", args.iter().map(|a| if a.contains(' ') { format!("\"{a}\"") } else { a.clone() }).collect::<Vec<_>>().join(" ")));
    let mut child = cmd.spawn().map_err(|e| format!("Could not start croc: {e}"))?;
    let (tx, mut rx) = mpsc::unbounded_channel::<String>();
    tokio::spawn(reader(child.stdout.take().unwrap(), tx.clone()));
    tokio::spawn(reader(child.stderr.take().unwrap(), tx));
    let pat = Patterns::new();
    let mut last_err = String::new();
    let mut started = false;
    let mut cancel = cancel;
    let mut canceled = false;

    loop {
        tokio::select! {
            _ = &mut cancel, if !canceled => {
                canceled = true;
                let _ = child.kill().await;
                return Err("__canceled__".into());
            }
            line = rx.recv() => {
                let Some(raw) = line else { break };
                let line = strip_ansi(&raw);
                let t = line.trim();
                if t.is_empty() { continue; }
                let is_progress = pat.pct.is_match(t) && (t.contains('|') || t.contains("B/s"));
                if !is_progress || !started {
                    log(app, id, t);
                }
                let low = t.to_lowercase();
                if low.contains("error") || low.contains("refusing") || low.contains("not ready") || low.contains("disconnected") || low.contains("panic") || low.contains("could not") {
                    last_err = t.to_string();
                }
                if let Some(c) = pat.size.captures(t) {
                    let size: f64 = c[1].parse().unwrap_or(0.0);
                    let total = (size * unit_mult(&c[2])) as u64;
                    mutate(app, id, true, |tr| if tr.bytes_total == 0 || !tr.packed { tr.bytes_total = tr.bytes_total.max(total); });
                }
                if is_progress {
                    if !started {
                        started = true;
                        mutate(app, id, true, |tr| { tr.status = "running".into(); tr.phase = "transferring".into(); tr.started = now_ms(); });
                    }
                    let pct: f64 = pat.pct.captures(t).and_then(|c| c[1].parse().ok()).unwrap_or(0.0);
                    let b = pat.bytes.captures(t);
                    let eta = pat.eta.captures(t).and_then(|c| parse_dur(&c[2]));
                    mutate(app, id, pct >= 100.0, |tr| {
                        tr.percent = pct.min(100.0);
                        if let Some(c) = &b {
                            let unit = unit_mult(&c[4]);
                            let done_unit = c.get(2).map(|m| unit_mult(m.as_str())).unwrap_or(unit);
                            let done: f64 = c[1].parse().unwrap_or(0.0) * done_unit;
                            let total: f64 = c[3].parse().unwrap_or(0.0) * unit;
                            tr.bytes_done = done as u64;
                            if total > 0.0 && tr.bytes_total == 0 { tr.bytes_total = total as u64; }
                            tr.speed_bps = c[5].parse::<f64>().unwrap_or(0.0) * unit_mult(&c[6]);
                        } else if tr.bytes_total > 0 {
                            tr.bytes_done = (tr.bytes_total as f64 * pct / 100.0) as u64;
                        }
                        tr.eta_secs = eta;
                    });
                } else if !started && (low.starts_with("receiving") || low.starts_with("sending")) {
                    mutate(app, id, true, |tr| if tr.direction == "receive" { tr.phase = "connecting".into(); });
                }
            }
        }
    }
    let status = child.wait().await.map_err(|e| e.to_string())?;
    if status.success() {
        Ok(())
    } else if last_err.is_empty() {
        Err(format!("croc exited with {}", status.code().unwrap_or(-1)))
    } else {
        Err(friendly_error(&last_err))
    }
}

async fn base_args(app: &AppHandle, bin: &str, send: bool) -> Vec<String> {
    let (relay, up, down) = {
        let st = app.state::<AppState>();
        let s = st.store.lock().unwrap();
        let relay = if s.settings.relay_mode == "custom" { s.settings.custom_relay.trim().to_string() } else { String::new() };
        (relay, s.settings.upload_limit_kbps, s.settings.download_limit_kbps)
    };
    let flags = croc::supported_flags(bin).await;
    let has = |f: &str| flags.iter().any(|x| x.eq_ignore_ascii_case(f));
    let mut a: Vec<String> = vec![];
    if !relay.is_empty() {
        a.extend(["--relay".into(), relay]);
    }
    if send && up > 0 && has("throttleUpload") {
        a.extend(["--throttleUpload".into(), format!("{up}k")]);
    }
    if !send && down > 0 && has("throttleDownload") {
        a.extend(["--throttleDownload".into(), format!("{down}k")]);
    }
    for f in ["disable-clipboard", "ignore-stdin", "no-compress"] {
        if has(f) {
            a.push(format!("--{f}"));
        }
    }
    a
}

async fn ensure_bin(app: &AppHandle) -> Result<String, String> {
    let (settings, http) = {
        let st = app.state::<AppState>();
        let s = st.store.lock().unwrap().settings.clone();
        (s, st.http.clone())
    };
    let info = croc::detect(&settings).await;
    if info.found {
        return Ok(info.path);
    }
    if !settings.auto_download_croc {
        return Err("croc is not installed and auto-download is off.".into());
    }
    let info = croc::download(&http).await?;
    Ok(info.path)
}

// ---------------------------------------------------------------- public entry points

pub struct SendRequest {
    pub paths: Vec<String>,
    pub pack_mode: Option<String>,
    pub name: Option<String>,
}

pub fn start_send(app: &AppHandle, req: SendRequest) -> Transfer {
    let id = rand_hex(6);
    let (profile_id, handle, pack_mode) = {
        let st = app.state::<AppState>();
        let s = st.store.lock().unwrap();
        let p = s.active();
        (p.id.clone(), p.handle.clone(), req.pack_mode.clone().unwrap_or_else(|| s.settings.pack_mode.clone()))
    };
    let display = req.name.clone().unwrap_or_else(|| {
        let first = Path::new(&req.paths[0]).file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        if req.paths.len() > 1 { format!("{first} +{}", req.paths.len() - 1) } else { first }
    });
    let t = Transfer {
        id: id.clone(),
        profile_id,
        direction: "send".into(),
        status: "preparing".into(),
        phase: "preparing".into(),
        created: now_ms(),
        name: display,
        paths: req.paths.clone(),
        ..Default::default()
    };
    let (ctx, crx) = oneshot::channel();
    {
        let st = app.state::<AppState>();
        st.live.lock().unwrap().insert(id.clone(), Live { t: t.clone(), last_emit: Instant::now() });
        st.cancels.lock().unwrap().insert(id.clone(), ctx);
    }
    let _ = app.emit("transfer", &t);
    let app2 = app.clone();
    let paths = req.paths;
    tauri::async_runtime::spawn(async move {
        let id = id;
        // 1. scan + optionally pack
        let p2 = paths.clone();
        let sc = tokio::task::spawn_blocking(move || scan(&p2)).await.unwrap_or(Scan { files: 0, bytes: 0, has_dir: false });
        let pack_it = match pack_mode.as_str() {
            "always" => true,
            "never" => false,
            _ => sc.files >= 40 || (sc.has_dir && sc.files > 1) || paths.len() > 1,
        } && sc.files > 0;
        let packed = pack_it && !(paths.len() == 1 && !sc.has_dir);
        let code = gen_code(packed, &handle);
        mutate(&app2, &id, true, |t| {
            t.code = code.clone();
            t.bytes_total = sc.bytes;
            t.packed = packed;
            if packed { t.phase = "packing".into(); }
        });
        let mut send_paths = paths.clone();
        let mut temp: Option<PathBuf> = None;
        if packed {
            let dir = dirs::cache_dir().unwrap_or_else(std::env::temp_dir).join("Crocport").join("pack");
            let _ = std::fs::create_dir_all(&dir);
            let base = Path::new(&paths[0]).file_stem().map(|s| slug(&s.to_string_lossy())).unwrap_or_else(|| "files".into());
            let out = dir.join(format!("crocport-{base}-{}.zip", &id[..4]));
            let out2 = out.clone();
            let (a3, id3, p3) = (app2.clone(), id.clone(), paths.clone());
            let r = tokio::task::spawn_blocking(move || {
                pack(&p3, &out2, sc.bytes, |d, t| {
                    mutate(&a3, &id3, false, |tr| {
                        tr.percent = if t > 0 { d as f64 * 100.0 / t as f64 } else { 0.0 };
                        tr.bytes_done = d;
                    });
                })
            })
            .await
            .map_err(|e| e.to_string())
            .and_then(|r| r);
            if let Err(e) = r {
                let _ = std::fs::remove_file(&out);
                finish(&app2, &id, "failed", &format!("Packing failed: {e}"));
                return;
            }
            let size = std::fs::metadata(&out).map(|m| m.len()).unwrap_or(0);
            mutate(&app2, &id, true, |t| { t.bytes_total = size; t.bytes_done = 0; t.percent = 0.0; });
            send_paths = vec![out.to_string_lossy().into_owned()];
            temp = Some(out);
        }
        // 2. croc
        let bin = match ensure_bin(&app2).await {
            Ok(b) => b,
            Err(e) => {
                if let Some(t) = &temp { let _ = std::fs::remove_file(t); }
                finish(&app2, &id, "failed", &e);
                return;
            }
        };
        let mut args = base_args(&app2, &bin, true).await;
        args.extend(["send".into(), "--code".into(), code.clone()]);
        args.extend(send_paths);
        mutate(&app2, &id, true, |t| { t.status = "waiting".into(); t.phase = "waiting".into(); });
        let result = run_croc(&app2, &id, args, bin, crx).await;
        if let Some(t) = &temp { let _ = std::fs::remove_file(t); }
        match result {
            Ok(()) => finish(&app2, &id, "completed", ""),
            Err(e) if e == "__canceled__" => finish(&app2, &id, "canceled", ""),
            Err(e) => finish(&app2, &id, "failed", &e),
        }
    });
    t
}

pub fn start_receive(app: &AppHandle, code: String, dest: String, overwrite: bool) -> Transfer {
    let id = rand_hex(6);
    let code = code.trim().to_string();
    let info = parse_code(&code);
    let profile_id = app.state::<AppState>().store.lock().unwrap().active().id.clone();
    let t = Transfer {
        id: id.clone(),
        profile_id,
        direction: "receive".into(),
        status: "running".into(),
        phase: "connecting".into(),
        created: now_ms(),
        started: now_ms(),
        name: "Incoming".into(),
        code: code.clone(),
        dest: dest.clone(),
        packed: info.packed,
        peer: info.peer.clone(),
        ..Default::default()
    };
    let (ctx, crx) = oneshot::channel();
    {
        let st = app.state::<AppState>();
        st.live.lock().unwrap().insert(id.clone(), Live { t: t.clone(), last_emit: Instant::now() });
        st.cancels.lock().unwrap().insert(id.clone(), ctx);
    }
    let _ = app.emit("transfer", &t);
    let app2 = app.clone();
    tauri::async_runtime::spawn(async move {
        let started_at = std::time::SystemTime::now();
        let bin = match ensure_bin(&app2).await {
            Ok(b) => b,
            Err(e) => return finish(&app2, &id, "failed", &e),
        };
        let _ = std::fs::create_dir_all(&dest);
        let mut args = base_args(&app2, &bin, false).await;
        args.push("--yes".into());
        if overwrite {
            args.push("--overwrite".into());
        }
        args.extend(["--out".into(), dest.clone(), code.clone()]);
        let result = run_croc(&app2, &id, args, bin, crx).await;
        match result {
            Ok(()) => {
                if info.packed {
                    mutate(&app2, &id, true, |t| { t.phase = "unpacking".into(); t.percent = 0.0; });
                    let (a3, id3, d3) = (app2.clone(), id.clone(), dest.clone());
                    let r = tokio::task::spawn_blocking(move || -> Result<String, String> {
                        let mut newest: Option<(std::time::SystemTime, PathBuf)> = None;
                        for e in std::fs::read_dir(&d3).map_err(|e| e.to_string())?.flatten() {
                            let n = e.file_name().to_string_lossy().to_lowercase();
                            if n.starts_with("crocport-") && n.ends_with(".zip") {
                                if let Ok(m) = e.metadata().and_then(|m| m.modified()) {
                                    if m >= started_at - Duration::from_secs(5) && newest.as_ref().map_or(true, |(t, _)| m > *t) {
                                        newest = Some((m, e.path()));
                                    }
                                }
                            }
                        }
                        let (_, zip) = newest.ok_or("Archive not found after transfer")?;
                        unpack(&zip, Path::new(&d3), overwrite, |d, t| {
                            mutate(&a3, &id3, false, |tr| {
                                tr.percent = if t > 0 { d as f64 * 100.0 / t as f64 } else { 0.0 };
                            });
                        })?;
                        let _ = std::fs::remove_file(&zip);
                        Ok(zip.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default())
                    })
                    .await
                    .map_err(|e| e.to_string())
                    .and_then(|r| r);
                    match r {
                        Ok(_) => finish(&app2, &id, "completed", ""),
                        Err(e) => finish(&app2, &id, "failed", &format!("Unpacking failed: {e}")),
                    }
                } else {
                    finish(&app2, &id, "completed", "");
                }
            }
            Err(e) if e == "__canceled__" => finish(&app2, &id, "canceled", ""),
            Err(e) => finish(&app2, &id, "failed", &e),
        }
    });
    t
}

pub fn cancel(app: &AppHandle, id: &str) {
    let tx = app.state::<AppState>().cancels.lock().unwrap().remove(id);
    if let Some(tx) = tx {
        let _ = tx.send(());
    }
}

pub fn data_cache() -> PathBuf {
    data_dir()
}
