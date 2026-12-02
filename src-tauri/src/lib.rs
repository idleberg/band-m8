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
    ]
}

/// Shows a notification about new orders. The webview decides what's new; a click opens the Orders tab.
#[tauri::command]
fn notify(app: tauri::AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification()
        .builder()
        .title(title)
        .body(body)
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

    // ponytail: the app icon in the menu bar too; a template image like Rinse M8's once Band M8 has a real icon
    let icon = app.default_window_icon().ok_or("no app icon")?.clone();

    // macOS opens the menu on left-click, Windows and Linux show the window and keep the menu on right-click
    TrayIconBuilder::with_id("main")
        .icon(icon)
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
        // Opens links with target="_blank", such as tracking URLs, in the default browser
        .plugin(tauri_plugin_opener::init())
        // Dev mode's fixtures get a database of their own, so they never mix with real orders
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

                if let Err(e) = handle.emit("open-orders", ()) {
                    eprintln!("opening the Orders tab failed: {e}");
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
            set_keep_running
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
