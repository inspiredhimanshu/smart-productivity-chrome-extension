# Smart Productivity & Screen Time Engine (Manifest V3)

A high-performance, privacy-focused Chrome Extension that puts time-tracking control entirely in the user's hands. It bypasses background AI classifiers to ensure 100% manual control over website tracking rules.

Built with **Vite**, **Vue 3 (Composition API)**, **@crxjs/vite-plugin**, **Pinia**, **Tailwind CSS**, and **ApexCharts**.

---

## 🚀 Key Features

*   **100% Manual Control:** No background AI categories. You configure rules for your domains.
*   **Three-Bucket Domain Rules:**
    1.  **Full Study:** Silently logs all time spent as "Study".
    2.  **Full Distraction:** Silently logs all time spent as "Distraction".
    3.  **Partial / Grey Area:** Logs the specific URL & page title (e.g. particular YouTube videos or LinkedIn profiles) for manual triage.
*   **Unclassified Triage Inbox:** Sort logged URLs from Partial domains into Study or Distraction with a single click.
*   **Event-Driven Tracker:** Smart service worker detects switches between tabs, minimizes, locks, or idle periods (minimum 15-second threshold) to guarantee battery efficiency and zero tracking leakage.
*   **Live Ticking Popup UI:** Watch your productivity numbers rise in real-time inside the extension popup card.
*   **Interactive Analytics:** Interactive ApexCharts donut reports showing today's category split alongside detailed domain tables.

---

## 📦 Loading the Extension in Google Chrome

To install the extension in your browser without any developer tools, follow these simple steps:

1.  Download the **`smart-productivity-engine.zip`** file provided.
2.  Extract (unzip) the file to a folder on your computer.
3.  Open **Google Chrome** and navigate to:
    ```
    chrome://extensions/
    ```
    *(Alternatively, click the Chrome Menu ➔ **Extensions** ➔ **Manage Extensions**)*.
4.  Enable **Developer mode** by toggling the switch in the **top-right corner** of the page.
5.  Click the **Load unpacked** button in the **top-left corner**.
6.  In the file selection window, select the **extracted folder** from step 2.
7.  The extension is now installed! You can pin it to your toolbar by clicking the puzzle piece icon (Extensions) next to your address bar and clicking the pin icon next to **Smart Productivity & Screen Time Engine**.


## ⚙️ Development & Hot-Reloading

For a live development flow where code edits are updated in the browser in real-time:
```bash
npm run dev
```
Vite and the `@crxjs/vite-plugin` will watch your files and hot-reload components directly inside your Chrome browser.
