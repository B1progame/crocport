//! In-app updates from GitHub releases of B1progame/crocport.

use serde::Serialize;

pub const REPO: &str = "B1progame/crocport";
pub const VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Serialize, Default, Clone)]
pub struct UpdateInfo {
    pub available: bool,
    pub current: String,
    pub latest: String,
    pub notes: String,
    pub asset_url: String,
    pub asset_name: String,
    pub size: u64,
    pub error: String,
}

fn parse(v: &str) -> Vec<u32> {
    v.trim_start_matches(|c: char| !c.is_ascii_digit())
        .split(|c: char| !c.is_ascii_digit())
        .filter_map(|p| p.parse().ok())
        .collect()
}

pub async fn check(http: &reqwest::Client) -> UpdateInfo {
    let mut info = UpdateInfo { current: VERSION.into(), ..Default::default() };
    let url = format!("https://api.github.com/repos/{REPO}/releases/latest");
    let meta: serde_json::Value = match http.get(&url).send().await.and_then(|r| r.error_for_status()) {
        Ok(r) => match r.json().await {
            Ok(j) => j,
            Err(e) => { info.error = e.to_string(); return info; }
        },
        Err(e) => { info.error = if e.status().map_or(false, |s| s.as_u16() == 404) { "No release published yet".into() } else { e.to_string() }; return info; }
    };
    info.latest = meta["tag_name"].as_str().unwrap_or("").trim_start_matches('v').to_string();
    info.notes = meta["body"].as_str().unwrap_or("").to_string();
    info.available = parse(&info.latest) > parse(VERSION);
    let prefix = format!("https://github.com/{REPO}/releases/download/");
    if let Some(a) = meta["assets"].as_array().and_then(|assets| {
        assets.iter().find(|a| {
            let n = a["name"].as_str().unwrap_or("").to_lowercase();
            n.ends_with(".exe") && a["browser_download_url"].as_str().map_or(false, |u| u.starts_with(&prefix))
        })
    }) {
        info.asset_url = a["browser_download_url"].as_str().unwrap_or("").into();
        info.asset_name = a["name"].as_str().unwrap_or("").into();
        info.size = a["size"].as_u64().unwrap_or(0);
    }
    info
}

pub async fn download(http: &reqwest::Client, url: &str, name: &str) -> Result<std::path::PathBuf, String> {
    if !url.starts_with(&format!("https://github.com/{REPO}/releases/download/")) {
        return Err("Refusing to download from an unofficial URL".into());
    }
    let bytes = http
        .get(url)
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| e.to_string())?
        .bytes()
        .await
        .map_err(|e| e.to_string())?;
    let dir = std::env::temp_dir().join("crocport-update");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let safe: String = name.chars().filter(|c| c.is_ascii_alphanumeric() || ".-_".contains(*c)).collect();
    let path = dir.join(safe);
    std::fs::write(&path, &bytes).map_err(|e| e.to_string())?;
    Ok(path)
}
