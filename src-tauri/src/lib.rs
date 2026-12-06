use std::fs;
use std::path::{Path, PathBuf};
use std::time::Duration;

use keyring::{Entry, Error};
use serde::{Deserialize, Serialize};
use tauri::menu::MenuBuilder;
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};
use tauri_plugin_notification::NotificationExt;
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

/// A `YYYY-MM-DD` day from the webview, which knows the local date. Checked, since it goes into a file name.
fn checked_day(day: &str) -> Result<&str, String> {
    let valid = day.len() == 10
        && day.bytes().enumerate().all(|(i, b)| match i {
            4 | 7 => b == b'-',
            _ => b.is_ascii_digit(),
        });

    if valid {
        Ok(day)
    } else {
        Err(format!("Not a day: {day}"))
    }
}

/// Backups kept, today's included.
const BACKUPS: usize = 7;

/// Today's backup in `dir`, or `None` when it's there already. Deletes the oldest first, so with today's there are seven.
/// Their names hold their day, so they sort by age.
fn backup_target(dir: &Path, day: &str) -> Result<Option<PathBuf>, String> {
    let target = dir.join(format!("band-m8-{}.db", checked_day(day)?));

    if target.exists() {
        return Ok(None);
    }

    fs::create_dir_all(dir).map_err(|e| e.to_string())?;

    let mut backups: Vec<PathBuf> = fs::read_dir(dir)
        .map_err(|e| e.to_string())?
        .filter_map(|entry| entry.ok().map(|entry| entry.path()))
        .filter(|path| {
            path.file_name()
                .and_then(|name| name.to_str())
                .is_some_and(|name| name.starts_with("band-m8-") && name.ends_with(".db"))
        })
        .collect();

    backups.sort();

    for old in &backups[..backups.len().saturating_sub(BACKUPS - 1)] {
        fs::remove_file(old).map_err(|e| e.to_string())?;
    }

    Ok(Some(target))
}

/// Where the webview copies the database with `VACUUM INTO` on launch, next to the database, or `None` when today's
/// copy exists. SQLite itself does the copying, so it's consistent even while the app writes.
#[tauri::command]
fn backup_path(app: tauri::AppHandle, day: String) -> Result<Option<PathBuf>, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| e.to_string())?
        .join("backups");

    backup_target(&dir, &day)
}

/// An export's file name from the webview. Only a bare name starting with `band-m8-`, so nothing lands outside Downloads.
fn checked_name(name: &str) -> Result<&str, String> {
    if name.starts_with("band-m8-") && !name.contains(['/', '\\']) && !name.contains("..") {
        Ok(name)
    } else {
        Err(format!("Not an export name: {name}"))
    }
}

/// Saves an export to the Downloads folder. The body is the file's raw bytes and the `name` header its file name, which
/// the webview derives from the bytes, so saving the same export again replaces the same file.
#[tauri::command]
fn save_export(app: tauri::AppHandle, request: tauri::ipc::Request) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("An export must be raw bytes".to_string());
    };
    let name = request
        .headers()
        .get("name")
        .ok_or("An export needs a name")?
        .to_str()
        .map_err(|e| e.to_string())?;
    let path = app
        .path()
        .download_dir()
        .map_err(|e| e.to_string())?
        .join(checked_name(name)?);

    fs::write(path, bytes).map_err(|e| e.to_string())
}

/// Where seller address logos live, in the app's data folder.
fn logo_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("logos"))
}

/// Saves a seller address's logo, which the webview checked, under a new name, and returns its path. `ext` is `png` or
/// `svg`, since it goes into a file name.
#[tauri::command]
fn save_logo(app: tauri::AppHandle, bytes: Vec<u8>, ext: String) -> Result<PathBuf, String> {
    if ext != "png" && ext != "svg" {
        return Err(format!("Not a logo format: {ext}"));
    }

    let dir = logo_dir(&app)?;
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_nanos();
    let path = dir.join(format!("{nanos}.{ext}"));

    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    fs::write(&path, bytes).map_err(|e| e.to_string())?;

    Ok(path)
}

/// Deletes a logo's file. Only files in the logo folder, and already gone counts as done.
#[tauri::command]
fn delete_logo(app: tauri::AppHandle, path: PathBuf) -> Result<(), String> {
    if path.parent() != Some(logo_dir(&app)?.as_path()) {
        return Err("Not a logo file".to_string());
    }

    match fs::remove_file(path) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

/// The schema, shared with the webview's tests, which run the same SQL in Node.
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "orders",
            sql: include_str!("../migrations/0001_orders.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "merch",
            sql: include_str!("../migrations/0002_merch.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "palette",
            sql: include_str!("../migrations/0003_palette.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "digital sales",
            sql: include_str!("../migrations/0004_digital_sales.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 5,
            description: "seller details",
            sql: include_str!("../migrations/0005_seller_details.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 6,
            description: "seller addresses",
            sql: include_str!("../migrations/0006_seller_addresses.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 7,
            description: "seller address logo",
            sql: include_str!("../migrations/0007_seller_address_logo.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 8,
            description: "sticker templates",
            sql: include_str!("../migrations/0008_sticker_templates.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 9,
            description: "seller address fine print",
            sql: include_str!("../migrations/0009_seller_address_fine_print.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 10,
            description: "seller address note",
            sql: include_str!("../migrations/0010_seller_address_note.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

/// Shows a notification about new orders. The webview decides what's new; a click opens the order of `payment_id`, or
/// the Orders tab without one.
#[tauri::command]
fn notify(
    app: tauri::AppHandle,
    title: String,
    body: String,
    payment_id: Option<i64>,
) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
        .extra("paymentId", payment_id)
        .show()
        .map_err(|e| e.to_string())
}

/// Keep running, from Settings: adds the menu bar or tray icon, whose presence makes closing the window hide it, or
/// removes it again.
#[tauri::command]
fn set_keep_running(app: tauri::AppHandle, enable: bool) -> Result<(), String> {
    if !enable {
        app.remove_tray_by_id("main");

        return Ok(());
    }

    if app.tray_by_id("main").is_some() {
        return Ok(());
    }

    let menu = MenuBuilder::new(&app)
        .text("show", "Show Window")
        .text("quit", "Quit")
        .build()
        .map_err(|e| e.to_string())?;

    // macOS tints the logo to suit the menu bar, which Windows and Linux can't, so they get the app icon
    let icon = if cfg!(target_os = "macos") {
        tauri::image::Image::from_bytes(include_bytes!("../icons/tray.png"))
            .map_err(|e| e.to_string())?
    } else {
        app.default_window_icon().ok_or("no app icon")?.clone()
    };

    // macOS opens the menu on left-click, Windows and Linux show the window and keep the menu on right-click
    TrayIconBuilder::with_id("main")
        .icon(icon)
        .icon_as_template(true)
        .tooltip("Band M8")
        .menu(&menu)
        .show_menu_on_left_click(cfg!(target_os = "macos"))
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show" => show_window(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                if !cfg!(target_os = "macos") {
                    show_window(tray.app_handle());
                }
            }
        })
        .build(&app)
        .map_err(|e| e.to_string())?;

    Ok(())
}

/// Brings the hidden or minimised window back to the front.
fn show_window(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        return;
    };

    // Only a hidden window took the Dock icon along, and a needless show makes macOS ignore a hide in the next second
    #[cfg(target_os = "macos")]
    if !window.is_visible().unwrap_or(false) {
        if let Err(e) = app.set_dock_visibility(true) {
            eprintln!("showing the Dock icon failed: {e}");
        }
    }

    if let Err(e) = window
        .unminimize()
        .and_then(|()| window.show())
        .and_then(|()| window.set_focus())
    {
        eprintln!("showing the window failed: {e}");
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        // Opens links with target="_blank", such as tracking URLs, in the default browser
        .plugin(tauri_plugin_opener::init())
        // Dev and demo mode's sample data gets a database of its own, so it never mixes with real orders
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:band-m8.db", migrations())
                .add_migrations("sqlite:band-m8-fixtures.db", migrations())
                .build(),
        )
        .setup(|app| {
            // Registered before any check, since notifications shown without a handler report no click
            let handle = app.handle().clone();
            app.notification().on_action(move |action| {
                if action.action_id() != "tap" {
                    return;
                }

                show_window(&handle);

                let payment_id = action
                    .notification()
                    .and_then(|notification| notification.extra().get("paymentId"))
                    .and_then(|id| id.as_i64());

                if let Err(e) = handle.emit("open-orders", payment_id) {
                    eprintln!("opening the order failed: {e}");
                }
            })?;

            // The webview decides whether an order check is due, since a hidden window's webview still handles events
            // while its own timers may be throttled (issue 02). Its clock, unlike this sleep, counts time asleep, so
            // an overdue check runs within a minute of waking.
            let handle = app.handle().clone();
            std::thread::spawn(move || loop {
                std::thread::sleep(Duration::from_secs(60));

                if let Err(e) = handle.emit("order-check", ()) {
                    eprintln!("starting an order check failed: {e}");
                }
            });

            Ok(())
        })
        // While the icon is there, closing only hides the window, so order checks carry on
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.app_handle().tray_by_id("main").is_some() {
                    api.prevent_close();

                    if let Err(e) = window.hide() {
                        eprintln!("hiding the window failed: {e}");
                    }

                    // Without the Dock icon the app lives only in the menu bar, and drops out of Cmd+Tab too
                    #[cfg(target_os = "macos")]
                    if let Err(e) = window.app_handle().set_dock_visibility(false) {
                        eprintln!("hiding the Dock icon failed: {e}");
                    }
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            load_credentials,
            save_credentials,
            delete_credentials,
            notify,
            set_keep_running,
            backup_path,
            save_export,
            save_logo,
            delete_logo
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app, _event| {
            // Clicking the Dock icon brings a hidden window back
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = _event {
                show_window(_app);
            }
        });
}

#[cfg(test)]
mod tests {
    use super::*;

    /// An empty directory of its own for each test.
    fn empty_dir(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("band-m8-test-{}-{name}", std::process::id()));
        let _ = fs::remove_dir_all(&dir);

        dir
    }

    fn names(dir: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(dir)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().into_string().unwrap())
            .collect();

        names.sort();

        names
    }

    #[test]
    fn keeps_the_newest_six_backups_before_todays() {
        let dir = empty_dir("prune");

        fs::create_dir_all(&dir).unwrap();

        for day in 1..=8 {
            fs::write(dir.join(format!("band-m8-2026-11-0{day}.db")), "").unwrap();
        }

        fs::write(dir.join("notes.txt"), "").unwrap();

        let target = backup_target(&dir, "2026-12-02").unwrap();

        assert_eq!(target, Some(dir.join("band-m8-2026-12-02.db")));
        assert_eq!(
            names(&dir),
            [3, 4, 5, 6, 7, 8]
                .map(|day| format!("band-m8-2026-11-0{day}.db"))
                .into_iter()
                .chain(["notes.txt".to_string()])
                .collect::<Vec<_>>()
        );
    }

    #[test]
    fn makes_no_second_backup_on_the_same_day() {
        let dir = empty_dir("same-day");

        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("band-m8-2026-12-02.db"), "").unwrap();

        assert_eq!(backup_target(&dir, "2026-12-02").unwrap(), None);
    }

    #[test]
    fn creates_the_folder_for_the_first_backup() {
        let dir = empty_dir("first");

        assert!(backup_target(&dir, "2026-12-02").unwrap().is_some());
        assert!(dir.is_dir());
    }

    #[test]
    fn refuses_a_day_that_could_leave_the_folder() {
        assert!(backup_target(&empty_dir("day"), "../../x").is_err());
        assert!(checked_day("2026-1-002").is_err());
    }

    #[test]
    fn takes_a_bare_export_name() {
        assert_eq!(
            checked_name("band-m8-settings-e3b0c44.json"),
            Ok("band-m8-settings-e3b0c44.json")
        );
    }

    #[test]
    fn refuses_an_export_name_that_could_leave_the_folder() {
        assert!(checked_name("band-m8-x/../../evil.json").is_err());
        assert!(checked_name("band-m8-x\\evil.json").is_err());
        assert!(checked_name("band-m8-..").is_err());
        assert!(checked_name("settings.json").is_err());
        assert!(checked_name("/band-m8-x.json").is_err());
    }
}
