# Office TV Kiosk Setup Guide

This guide configures the office TV so the **Ammar Academy Live Sales Leaderboard** launches full-screen automatically after any power cut, stays awake all day, hides the mouse cursor, and refreshes itself nightly at **04:00 Cairo time**.

- **Private TV URL to save:** `https://board.ammar-academy.com/#key=<LEADERBOARD_API_KEY>`
- **Built-in browser safeguards already active in the page:**
  - Hides the cursor via CSS (`cursor: none`) and disables scrollbars (`overflow: hidden`).
  - Automatically reloads cleanly every night at **04:00 `Africa/Cairo`** so the browser never drifts over weeks.
  - Survives Wi-Fi / CRM outages by keeping the last standings on screen (and in browser storage across reloads), showing the stale banner after 3 missed polls and clearing it automatically on recovery.

---

## Hardware Recommendation

1. **Best choice — Mini-PC (Windows 11 or Ubuntu/Raspberry Pi) connected via HDMI:** Most reliable, modern Chromium engine, smooth 60 fps animations, full power-cut auto-boot.
2. **Good alternative — Android TV box / Fire TV / Google TV:** Works well with **Fully Kiosk Browser** (free kiosk/autostart features).
3. **Avoid if possible — Built-in Smart-TV browsers (WebOS, Tizen, VIDAA):** Often run outdated engines that throttle animations, ignore auto-launch on power-on, or kill tabs after a few hours. If a smart TV is the only device available, test the private URL first; if animations stutter or it won't auto-launch, plug in an inexpensive mini-PC or Android box over HDMI.

---

## Option 1 — Windows Mini-PC (Recommended)

### 1. Auto-power-on after a power cut (BIOS)
1. Power on the mini-PC and press `Del` / `F2` / `F10` to enter BIOS/UEFI.
2. Locate **Power Management → Restore on AC Power Loss** (or **After Power Loss**).
3. Set it to **Power On** (or **Always On**), then save and exit.

### 2. Auto-login without typing a password
1. Press `Win + R`, run `netplwiz`.
2. Select the dedicated TV display user account, uncheck **Users must enter a user name and password to use this computer**, click **Apply**, and enter the account password once.

### 3. Disable sleep, screen timeout, and screensaver
1. Open **Settings → System → Power & battery → Screen and sleep**:
   - **When plugged in, turn off my screen after:** `Never`
   - **When plugged in, put my device to sleep after:** `Never`
2. Open **Control Panel → Appearance and Personalization → Change screen saver**: set Screen saver to `(None)`.
3. On the TV remote itself, disable **Eco Mode / Auto Power Off / Sleep Timer** in the TV's own settings menu.

### 4. Auto-launch Chrome full-screen in Kiosk Mode at startup
1. Press `Win + R`, type `shell:startup`, and press Enter.
2. Right-click inside the Startup folder → **New → Shortcut**.
3. Set the Target to (replace `<LEADERBOARD_API_KEY>` with the real key):
   ```text
   "C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble --autoplay-policy=no-user-gesture-required --check-for-update-interval=31536000 "https://board.ammar-academy.com/#key=<LEADERBOARD_API_KEY>"
   ```
4. Name the shortcut `Ammar Leaderboard` and click **Finish**.
5. To hide the Windows cursor on idle even before mouse motion enters the page, move the mouse to the bottom-right corner (or unplug the mouse/keyboard once configured). The page itself enforces `cursor: none`.

### 5. Verify power-cut recovery
1. Unplug power (or reboot the mini-PC).
2. Confirm Windows signs in automatically, Chrome opens full-screen with no address bar or scrollbars, and the live leaderboard appears with **zero keyboard or remote input**.

---

## Option 2 — Linux / Raspberry Pi Mini-PC

1. Set BIOS **Restore on AC Power Loss → Power On** (Raspberry Pi boots automatically on power).
2. Install Chromium and `unclutter` (hides cursor completely at the OS level):
   ```bash
   sudo apt update && sudo apt install -y chromium-browser unclutter
   ```
3. Disable screen blanking and launch Chromium kiosk on desktop login by adding to `~/.config/lxsession/LXDE-pi/autostart` (or your desktop's autostart file):
   ```text
   @xset s off
   @xset -dpms
   @xset s noblank
   @unclutter -idle 0.1 -root
   @chromium-browser --kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble --check-for-update-interval=31536000 "https://board.ammar-academy.com/#key=<LEADERBOARD_API_KEY>"
   ```
4. Reboot and verify the leaderboard opens full-screen unattended.

---

## Option 3 — Android TV / Android Box

1. Install **Fully Kiosk Browser** (from Google Play Store or official APK) and ensure **Android System WebView** / Chrome is updated to the latest version.
2. In Fully Kiosk Browser settings:
   - **Start URL:** `https://board.ammar-academy.com/#key=<LEADERBOARD_API_KEY>`
   - **Web Auto Reload:** Leave OFF (the page already polls every 15 s and reloads itself at 04:00 Cairo).
   - **Keep Screen On:** `ON`
   - **Launch on Boot:** `ON`
   - **Fullscreen Mode / Kiosk Mode:** `ON`
   - **Hide Navigation & Status Bars:** `ON`
3. In Android **Settings → Device Preferences → Screen saver / Energy saver**, set both to `Never` / `Off`.
4. Power-cycle the Android box and confirm it boots directly into the full-screen leaderboard.

---

## Updating the Saved URL After a Key Rotation

If `LEADERBOARD_API_KEY` is ever rotated in the CRM (see [deploy.md](file:///c:/Users/Ammar%20Adel/Desktop/sales-leaderboard-ammaracademy/Sales-Leaderboard-Ammar-Academy/docs/deploy.md)):
- **Windows:** Open `shell:startup` → right-click `Ammar Leaderboard` → **Properties** → replace the key after `#key=` → reboot.
- **Linux / Raspberry Pi:** Update `#key=` in the autostart line → reboot.
- **Android Box:** Open Fully Kiosk settings → update **Start URL** → restart app.
