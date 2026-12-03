/** Shows the page in the print dialog. */
export async function print() {
	// On macOS Tauri swaps window.print() for a command that returns a promise; Windows' WebView2 prints itself
	await Promise.resolve(window.print());
}
