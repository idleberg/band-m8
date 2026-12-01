use keyring::{Entry, Error};
use serde::{Deserialize, Serialize};
use tauri_plugin_sql::{Migration, MigrationKind};

/// The Bandcamp API client and its refresh token. The access token stays in the webview's memory.
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Credentials {
    id: String,
    secret: String,
    refresh_token: String,
}

/// All three in one keychain entry, so they're saved and removed together.
fn entry() -> Result<Entry, String> {
    Entry::new("com.idleberg.band-m8", "bandcamp").map_err(|e| e.to_string())
}

#[tauri::command]
fn load_credentials() -> Result<Option<Credentials>, String> {
    match entry()?.get_password() {
        Ok(json) => serde_json::from_str(&json)
            .map(Some)
            .map_err(|e| e.to_string()),
        Err(Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
fn save_credentials(credentials: Credentials) -> Result<(), String> {
    let json = serde_json::to_string(&credentials).map_err(|e| e.to_string())?;

    entry()?.set_password(&json).map_err(|e| e.to_string())
}

/// Already gone counts as done.
#[tauri::command]
fn delete_credentials() -> Result<(), String> {
    match entry()?.delete_credential() {
        Ok(()) | Err(Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}

/// The schema, shared with the webview's tests, which run the same SQL in Node.
fn migrations() -> Vec<Migration> {
    vec![Migration {
        version: 1,
        description: "orders",
        sql: include_str!("../migrations/0001_orders.sql"),
        kind: MigrationKind::Up,
    }]
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        // Dev mode's fixtures get a database of their own, so they never mix with real orders
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:band-m8.db", migrations())
                .add_migrations("sqlite:band-m8-fixtures.db", migrations())
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            load_credentials,
            save_credentials,
            delete_credentials
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
