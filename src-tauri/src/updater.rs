//! Manual, user-initiated update check against the GitHub latest release.
//!
//! This is the only network use in the app, and it runs only when the user
//! clicks "Check for updates" in Settings. Nothing here runs on a timer and
//! nothing is ever downloaded automatically: the UI only opens the release
//! page in the browser. scripts/check-offline.ps1 enforces that this module
//! is the sole exception and that it may only contact GitHub hosts.

use std::time::Duration;

use serde::{Deserialize, Serialize};

const LATEST_RELEASE_API: &str =
    "https://api.github.com/repos/zyron-orion/CLIPFIND/releases/latest";
const RELEASES_PREFIX: &str = "https://github.com/zyron-orion/CLIPFIND/releases/";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheck {
    pub update_available: bool,
    pub current_version: String,
    pub latest_version: String,
    pub release_url: String,
}

#[derive(Debug, Deserialize)]
struct GithubRelease {
    tag_name: String,
    html_url: String,
}

fn parse_version(version: &str) -> Vec<u64> {
    version
        .trim()
        .trim_start_matches('v')
        .split(|c: char| !c.is_ascii_digit())
        .filter(|part| !part.is_empty())
        .filter_map(|part| part.parse::<u64>().ok())
        .collect()
}

fn is_newer(latest: &str, current: &str) -> bool {
    let latest_parts = parse_version(latest);
    let current_parts = parse_version(current);
    let len = latest_parts.len().max(current_parts.len());
    for index in 0..len {
        let latest_part = latest_parts.get(index).copied().unwrap_or(0);
        let current_part = current_parts.get(index).copied().unwrap_or(0);
        match latest_part.cmp(&current_part) {
            std::cmp::Ordering::Greater => return true,
            std::cmp::Ordering::Less => return false,
            std::cmp::Ordering::Equal => continue,
        }
    }
    false
}

async fn check() -> Result<UpdateCheck, String> {
    let current = env!("CARGO_PKG_VERSION").to_string();
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(10))
        .user_agent(format!("CLIPFIND/{current}"))
        .build()
        .map_err(|error| error.to_string())?;
    let release: GithubRelease = client
        .get(LATEST_RELEASE_API)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|error| error.to_string())?
        .error_for_status()
        .map_err(|error| error.to_string())?
        .json()
        .await
        .map_err(|error| error.to_string())?;

    if !release.html_url.starts_with(RELEASES_PREFIX) {
        return Err("Unexpected release URL from GitHub.".to_string());
    }
    let latest = release.tag_name.trim().trim_start_matches('v').to_string();
    Ok(UpdateCheck {
        update_available: is_newer(&latest, &current),
        current_version: current,
        latest_version: latest,
        release_url: release.html_url,
    })
}

/// Ask GitHub for the latest CLIPFIND release. Called only from the manual
/// "Check for updates" button in Settings.
#[tauri::command]
pub async fn check_for_updates() -> Result<UpdateCheck, String> {
    check().await
}

#[cfg(test)]
mod tests {
    use super::is_newer;

    #[test]
    fn compares_versions_numerically() {
        assert!(is_newer("1.0.10", "1.0.9"));
        assert!(is_newer("v1.10.0", "1.9.9"));
        assert!(is_newer("2.0.0", "1.9.9"));
        assert!(!is_newer("1.0.9", "1.0.9"));
        assert!(!is_newer("v1.0.9", "1.0.9"));
        assert!(!is_newer("1.0.8", "1.0.9"));
    }
}
