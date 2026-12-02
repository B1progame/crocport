//! Locating, verifying and downloading the official croc binary.

use crate::store::{data_dir, Settings};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use tokio::process::Command;

pub const RELEASE_API: &str = "https://api.github.com/repos/schollz/croc/releases/latest";
pub const RELEASE_PREFIX: &str = "https://github.com/schollz/croc/releases/download/";

#[derive(Serialize, Clone, Debug, Default)]
pub struct CrocInfo {
    pub found: bool,
    pub path: String,
    pub version: String,
    pub source: String,
}

pub fn hide(cmd: &mut Command) -> &mut Command {
    #[cfg(windows)]
    {
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    cmd
}

fn path_lookup() -> Option<PathBuf> {
    let name = if cfg!(windows) { "croc.exe" } else { "croc" };
    std::env::var_os("PATH").and_then(|paths| {
        std::env::split_paths(&paths).map(|d| d.join(name)).find(|p| p.is_file())
    })
}

fn candidates(settings: &Settings) -> Vec<(&'static str, PathBuf)> {
    let mut v = vec![];
    if !settings.croc_path.is_empty() {
        v.push(("manual", PathBuf::from(&settings.croc_path)));
    }
    v.push(("managed", data_dir().join("tools").join("croc").join("croc.exe")));
    if let Some(cfg) = dirs::config_dir() {
        v.push(("crocdrop", cfg.join("CrocDrop").join("tools").join("croc").join("croc.exe")));
    }
    if let Some(p) = path_lookup() {
        v.push(("system", p));
    }
    v
}

pub async fn version_of(path: &Path) -> String {
    let mut cmd = Command::new(path);
    cmd.arg("--version");
    hide(&mut cmd);
    match tokio::time::timeout(std::time::Duration::from_secs(6), cmd.output()).await {
        Ok(Ok(out)) => {
            let text = format!(
                "{}{}",
                String::from_utf8_lossy(&out.stdout),
                String::from_utf8_lossy(&out.stderr)
            );
            // croc prints "croc version 11.6.8" (some builds add a "v").
            text.split_whitespace()
                .map(|w| w.trim_start_matches('v'))
                .find(|w| w.contains('.') && w.chars().next().map_or(false, |c| c.is_ascii_digit()))
                .map(|w| format!("v{w}"))
                .unwrap_or_default()
        }
        _ => String::new(),
    }
}

pub async fn detect(settings: &Settings) -> CrocInfo {
    for (source, path) in candidates(settings) {
        if path.is_file() {
            let version = version_of(&path).await;
            return CrocInfo {
                found: true,
                path: path.to_string_lossy().into_owned(),
                version,
                source: source.into(),
            };
        }
    }
    CrocInfo::default()
}

/// Flags the installed croc understands (so optional ones are skipped safely).
pub async fn supported_flags(path: &str) -> Vec<String> {
    let mut cmd = Command::new(path);
    cmd.arg("--help");
    hide(&mut cmd);
    let Ok(Ok(out)) = tokio::time::timeout(std::time::Duration::from_secs(6), cmd.output()).await else {
        return vec![];
    };
    let text = format!("{}{}", String::from_utf8_lossy(&out.stdout), String::from_utf8_lossy(&out.stderr));
    let mut flags = vec![];
    for tok in text.split(|c: char| c.is_whitespace() || c == ',') {
        if let Some(f) = tok.strip_prefix("--") {
            let f: String = f.chars().take_while(|c| c.is_ascii_alphanumeric() || *c == '-').collect();
            if !f.is_empty() {
                flags.push(f);
            }
        }
    }
    flags
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct CrocUpdate {
    pub installed: String,
    pub latest: String,
    pub available: bool,
    pub error: String,
}

fn ver_parts(v: &str) -> Vec<u32> {
    v.trim_start_matches(|c: char| !c.is_ascii_digit())
        .split(|c: char| !c.is_ascii_digit())
        .filter_map(|p| p.parse().ok())
        .collect()
}

/// Compares the installed croc against the latest official release.
pub async fn check_update(http: &reqwest::Client, settings: &Settings) -> CrocUpdate {
    let info = detect(settings).await;
    let mut out = CrocUpdate { installed: info.version.clone(), ..Default::default() };
    match http.get(RELEASE_API).send().await.and_then(|r| r.error_for_status()) {
        Ok(r) => match r.json::<serde_json::Value>().await {
            Ok(j) => {
                out.latest = j["tag_name"].as_str().unwrap_or("").to_string();
                out.available = !info.found || ver_parts(&out.latest) > ver_parts(&info.version);
            }
            Err(e) => out.error = e.to_string(),
        },
        Err(e) => out.error = e.to_string(),
    }
    out
}

pub async fn download(http: &reqwest::Client) -> Result<CrocInfo, String> {
    let meta: serde_json::Value = http
        .get(RELEASE_API)
        .send()
        .await
        .map_err(|e| format!("Could not reach GitHub: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Bad release metadata: {e}"))?;
    let html = meta["html_url"].as_str().unwrap_or("");
    if !html.starts_with("https://github.com/schollz/croc/releases/") {
        return Err("Release metadata did not point to the official schollz/croc repository".into());
    }
    let token = if cfg!(target_arch = "aarch64") { "Windows-ARM64" } else { "Windows-64bit" };
    let assets = meta["assets"].as_array().cloned().unwrap_or_default();
    let asset = assets
        .iter()
        .find(|a| a["name"].as_str().map_or(false, |n| n.contains(token) && n.ends_with(".zip")))
        .ok_or("No matching Windows asset in the latest croc release")?;
    let url = asset["browser_download_url"].as_str().unwrap_or("");
    let name = asset["name"].as_str().unwrap_or("croc.zip").to_string();
    if !url.starts_with(RELEASE_PREFIX) {
        return Err("Refusing to download from a non-official URL".into());
    }
    let bytes = http
        .get(url)
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| format!("Download failed: {e}"))?
        .bytes()
        .await
        .map_err(|e| format!("Download failed: {e}"))?;

    // Verify against the published checksums when available.
    if let Some(sums) = assets.iter().find(|a| a["name"].as_str().map_or(false, |n| n.contains("checksums"))) {
        let surl = sums["browser_download_url"].as_str().unwrap_or("");
        if surl.starts_with(RELEASE_PREFIX) {
            if let Ok(text) = http.get(surl).send().await.and_then(|r| r.error_for_status()) {
                if let Ok(text) = text.text().await {
                    let mut hasher = Sha256::new();
                    hasher.update(&bytes);
                    let local: String = hasher.finalize().iter().map(|b| format!("{b:02x}")).collect();
                    let expected = text.lines().find_map(|l| {
                        let mut p = l.split_whitespace();
                        let sum = p.next()?;
                        let file = p.last()?.trim_start_matches('*');
                        (file == name).then(|| sum.to_lowercase())
                    });
                    if let Some(exp) = expected {
                        if exp != local {
                            return Err("Checksum mismatch - download discarded".into());
                        }
                    }
                }
            }
        }
    }

    let dir = data_dir().join("tools").join("croc");
    let out = dir.join("croc.exe");
    let out2 = out.clone();
    tokio::task::spawn_blocking(move || -> Result<(), String> {
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let mut zip = zip::ZipArchive::new(std::io::Cursor::new(bytes)).map_err(|e| e.to_string())?;
        for i in 0..zip.len() {
            let mut f = zip.by_index(i).map_err(|e| e.to_string())?;
            if f.name().to_lowercase().ends_with("croc.exe") {
                let mut o = std::fs::File::create(&out2).map_err(|e| e.to_string())?;
                std::io::copy(&mut f, &mut o).map_err(|e| e.to_string())?;
                return Ok(());
            }
        }
        Err("croc.exe not found in archive".into())
    })
    .await
    .map_err(|e| e.to_string())??;

    let version = version_of(&out).await;
    Ok(CrocInfo { found: true, path: out.to_string_lossy().into_owned(), version, source: "managed".into() })
}
