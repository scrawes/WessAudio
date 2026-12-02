//! Ön plandaki uygulamanın çalıştırılabilir dosya adını okur (uygulama bazlı otomatik profil için).

/// Ön plandaki pencerenin işlem dosya adı, küçük harfle (ör. "discord.exe").
/// Boveya Audio'nun kendi penceresi öndeyken `None` döner; böylece profil değişmez.
#[cfg(windows)]
pub fn foreground_exe() -> Option<String> {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::{
        OpenProcess, QueryFullProcessImageNameW, PROCESS_QUERY_LIMITED_INFORMATION,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{GetForegroundWindow, GetWindowThreadProcessId};

    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd as usize == 0 {
            return None;
        }
        let mut pid: u32 = 0;
        GetWindowThreadProcessId(hwnd, &mut pid);
        if pid == 0 {
            return None;
        }
        let handle = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if handle as usize == 0 {
            return None;
        }
        let mut buf = [0u16; 520];
        let mut len: u32 = buf.len() as u32;
        let ok = QueryFullProcessImageNameW(handle, 0, buf.as_mut_ptr(), &mut len);
        CloseHandle(handle);
        if ok == 0 {
            return None;
        }
        let path = String::from_utf16_lossy(&buf[..len as usize]);
        let name = path.rsplit(['\\', '/']).next()?.to_lowercase();
        let own = std::env::current_exe()
            .ok()
            .and_then(|p| p.file_name().map(|n| n.to_string_lossy().to_lowercase()));
        if own.as_deref() == Some(name.as_str()) {
            return None;
        }
        Some(name)
    }
}

#[cfg(not(windows))]
pub fn foreground_exe() -> Option<String> {
    None
}
