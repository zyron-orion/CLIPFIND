/**
 * Bilingual copy (English / Persian) with RTL support.
 *
 * English source strings double as keys: `tr("Copy")` renders "Copy" in English
 * and the mapped Persian sentence otherwise. That keeps every string readable
 * in the code, guarantees an English fallback for anything not translated yet,
 * and avoids a second parallel key space.
 */
import { create } from "zustand";
import { api } from "./api";

export type Locale = "en" | "fa";

const STORAGE_KEY = "clipfind.locale";

const FA: Record<string, string> = {
  // ── shell / navigation ────────────────────────────────────────────────────
  Library: "کتابخانه",
  System: "سیستم",
  History: "تاریخچه",
  Pinned: "سنجاق‌شده",
  Favorites: "محبوب‌ها",
  Media: "رسانه",
  "Privacy & Storage": "حریم خصوصی و فضا",
  Settings: "تنظیمات",
  Storage: "فضا",
  Monitoring: "پایش",
  Paused: "متوقف",
  "Monitoring error": "خطای پایش",
  Connected: "متصل",
  "Less than 1%": "کمتر از ۱٪",
  "Pause clipboard monitoring": "توقف پایش کلیپ‌بورد",
  "Resume clipboard monitoring": "از سرگیری پایش کلیپ‌بورد",
  "Offline clipboard": "کلیپ‌بورد آفلاین",

  // ── title bar ────────────────────────────────────────────────────────────
  "Search your clipboard…": "جست‌وجو در کلیپ‌بورد…",
  "Search clipboard history": "جست‌وجو در تاریخچهٔ کلیپ‌بورد",
  "Clear search": "پاک کردن جست‌وجو",
  "Switch to dark theme": "تغییر به تم تیره",
  "Switch to light theme": "تغییر به تم روشن",
  Minimise: "کوچک کردن",
  Maximise: "بزرگ کردن",
  Restore: "بازگرداندن",
  Close: "بستن",
  "Interface language": "زبان رابط",
  Language: "زبان",

  // ── filters ──────────────────────────────────────────────────────────────
  All: "همه",
  Text: "متن",
  Code: "کد",
  Images: "تصاویر",
  Files: "فایل‌ها",
  "All time": "همهٔ زمان‌ها",
  "Last 24 hours": "۲۴ ساعت اخیر",
  "Last 7 days": "۷ روز اخیر",
  "Last 30 days": "۳۰ روز اخیر",
  "Newest first": "جدیدترین",
  "Oldest first": "قدیمی‌ترین",
  "Largest first": "بزرگ‌ترین",
  "Filter by date": "فیلتر بر اساس تاریخ",
  "Sort order": "ترتیب نمایش",

  // ── history list ─────────────────────────────────────────────────────────
  "Clipboard History": "تاریخچهٔ کلیپ‌بورد",
  "Media Library": "کتابخانهٔ رسانه",
  "{n} items": "{n} مورد",
  "1 item": "۱ مورد",
  "No results for “{q}”": "نتیجه‌ای برای «{q}» نیست",
  "Try a different word, or clear the filters to see your whole history.":
    "واژهٔ دیگری امتحان کنید یا فیلترها را پاک کنید تا کل تاریخچه را ببینید.",
  "No pinned items": "موردی سنجاق نشده",
  "Pin the things you paste all the time and they will stay at the top of your history.":
    "چیزهایی را که زیاد می‌چسبانید سنجاق کنید تا بالای تاریخچه بمانند.",
  "No favorites yet": "هنوز محبوبی ندارید",
  "Star an item to keep it close. Favorites are never removed by clean-up rules.":
    "با ستاره کردن یک مورد، آن را دم دست نگه دارید. پاک‌سازی‌ها هرگز محبوب‌ها را حذف نمی‌کنند.",
  "Nothing matches these filters": "هیچ موردی با این فیلترها نمی‌خواند",
  "Try another content type or a wider date range.":
    "نوع محتوای دیگر یا بازهٔ زمانی بزرگ‌تری را امتحان کنید.",
  "Your clipboard is empty": "کلیپ‌بورد شما خالی است",
  "Copy text, code, an image or a file anywhere in Windows, CLIPFIND will catch it here.":
    "هر جای ویندوز متن، کد، تصویر یا فایلی را کپی کنید، CLIPFIND همان‌جا نگهش می‌دارد.",
  "{n} selected": "{n} انتخاب‌شده",
  Merge: "ادغام",
  "Merged {n} items": "{n} آیتم ادغام شد",
  "Could not merge items": "ادغام آیتم‌ها انجام نشد",
  Pin: "سنجاق",
  Delete: "حذف",
  Clear: "پاک کردن",
  "Delete {n} items?": "{n} مورد حذف شود؟",
  "This removes the entries from your history. It cannot be undone.":
    "این موارد از تاریخچه حذف می‌شوند و بازگشتی ندارد.",
  "Clear clipboard history?": "تاریخچهٔ کلیپ‌بورد پاک شود؟",
  "Every unpinned, non-favorite entry will be deleted, including stored images. Pinned and favorite items stay.":
    "همهٔ موارد غیرسنجاق‌شده و غیرمحبوب همراه تصاویرشان حذف می‌شوند. موارد سنجاق‌شده و محبوب می‌مانند.",
  "Clear history": "پاک کردن تاریخچه",
  "End of history": "پایان تاریخچه",
  "Compact rows": "ردیف‌های فشرده",
  "Comfortable rows": "ردیف‌های راحت",
  "Pin item": "سنجاق کردن",
  "Unpin item": "برداشتن سنجاق",
  "Add to favorites": "افزودن به محبوب‌ها",
  "Remove from favorites": "حذف از محبوب‌ها",
  "Add to selection": "افزودن به انتخاب",
  "Remove from selection": "حذف از انتخاب",
  "Clipboard items": "موارد کلیپ‌بورد",
  "{n} min ago": "{n} دقیقه پیش",
  "{n} hours ago": "{n} ساعت پیش",
  "1 hour ago": "۱ ساعت پیش",
  "Yesterday": "دیروز",
  "{n} days ago": "{n} روز پیش",
  "Just now": "همین حالا",
  "2 items": "۲ مورد",

  // ── detail panel ─────────────────────────────────────────────────────────
  "Code Snippet": "قطعه‌کد",
  Link: "پیوند",
  Image: "تصویر",
  File: "فایل",
  "Nothing selected": "چیزی انتخاب نشده",
  "Pick an item to preview its content.": "برای پیش‌نمایش، یک مورد را انتخاب کنید.",
  "Delete item": "حذف مورد",
  "Clear selection": "برداشتن انتخاب",
  "Open link": "باز کردن پیوند",
  "Show in Explorer": "نمایش در اکسپلورر",
  Type: "نوع",
  Copied: "کپی شده",
  "Usage count": "تعداد استفاده",
  Size: "حجم",
  Dimensions: "ابعاد",
  "{n} times": "{n} بار",
  "1 time": "۱ بار",
  "{n} chars": "{n} نویسه",
  "This entry was very large and has been truncated to keep CLIPFIND fast.":
    "این مورد بسیار بزرگ بود و برای سرعت CLIPFIND کوتاه شده است.",
  "Plain text": "متن ساده",
  "missing": "موجود نیست",
  "archived copy": "کپی آرشیوی",
  "+{n} more": "{n} مورد دیگر",
  "Copied!": "کپی شد!",
  Copy: "کپی",
  Favorited: "محبوب",
  Favorite: "محبوب",

  // ── toasts / confirmations ───────────────────────────────────────────────
  "Copied to clipboard": "در کلیپ‌بورد کپی شد",
  "Pinned to top": "به بالا سنجاق شد",
  "{n} items pinned": "{n} مورد سنجاق شد",
  Unpinned: "سنجاق برداشته شد",
  "Clipboard error": "خطای کلیپ‌بورد",
  "CLIPFIND error": "خطای CLIPFIND",
  "CLIPFIND is still running": "CLIPFIND همچنان فعال است",
  "Clipboard monitoring continues. Reopen it from the tray icon.":
    "پایش کلیپ‌بورد ادامه دارد. از آیکون سینی دوباره بازش کنید.",
  "Could not load history": "بارگذاری تاریخچه ناموفق بود",
  "Could not load more items": "بارگذاری موارد بیشتر ناموفق بود",
  "Could not open item": "باز کردن مورد ناموفق بود",
  "Could not copy item": "کپی مورد ناموفق بود",
  "Could not update pin": "تغییر سنجاق ناموفق بود",
  "Could not update favorite": "تغییر محبوب ناموفق بود",
  "Could not delete items": "حذف موارد ناموفق بود",
  "Could not clear the history": "پاک کردن تاریخچه ناموفق بود",
  "Delete this item?": "این مورد حذف شود؟",
  "Item deleted": "مورد حذف شد",
  "{n} items deleted": "{n} مورد حذف شد",
  "History cleared ({n} items)": "تاریخچه پاک شد ({n} مورد)",
  "Nothing to delete": "چیزی برای حذف نبود",
  "Clipboard monitoring resumed": "پایش کلیپ‌بورد از سر گرفته شد",
  "Clipboard monitoring paused": "پایش کلیپ‌بورد متوقف شد",
  "Added to favorites": "به محبوب‌ها اضافه شد",
  "Removed from favorites": "از محبوب‌ها حذف شد",
  "Could not load settings": "بارگذاری تنظیمات ناموفق بود",
  "Something went wrong": "خطایی رخ داد",
  "Unexpected error": "خطای نامشخص",
  "The interface hit an unexpected error. Reloading usually fixes it.":
    "خطای غیرمنتظره‌ای در رابط رخ داد. بارگذاری دوباره معمولاً درستش می‌کند.",
  Reload: "بارگذاری دوباره",
  "It will be removed from your clipboard history.": "از تاریخچهٔ کلیپ‌بورد حذف می‌شود.",

  // ── quick panel ──────────────────────────────────────────────────────────
  "Search clipboard…": "جست‌وجو در کلیپ‌بورد…",
  Live: "فعال",
  navigate: "جابه‌جایی",
  paste: "چسباندن",
  close: "بستن",
  "{n} shown": "{n} نمایش",
  "Nothing found": "چیزی پیدا نشد",
  "Try another word.": "واژهٔ دیگری امتحان کنید.",
  "Copy something and it appears here.": "چیزی کپی کنید تا اینجا ظاهر شود.",

  // ── settings ─────────────────────────────────────────────────────────────
  "Capture, shortcuts and storage for this Windows account.":
    "ضبط، میانبرها و فضا برای این حساب ویندوز.",
  Appearance: "ظاهر",
  Theme: "تم",
  "System follows the Windows light or dark setting.":
    "«سیستم» از تنظیم روشن/تیرهٔ ویندوز پیروی می‌کند.",
  Dark: "تیره",
  Light: "روشن",
  "Reduce motion": "کاهش انیمیشن",
  "Stops interface animations and transitions.": "انیمیشن‌ها و گذارهای رابط را متوقف می‌کند.",
  "Text and code": "متن و کد",
  "Plain text, code snippets, links and file paths copied as text.":
    "متن ساده، قطعه‌کد، پیوند و مسیر فایل که به‌صورت متن کپی می‌شوند.",
  "Screenshots and copied images, saved as PNG files next to the database.":
    "اسکرین‌شات و تصاویر کپی‌شده، به‌صورت PNG کنار پایگاه‌داده ذخیره می‌شوند.",
  "File lists copied from Explorer, stored as a list of paths.":
    "فهرست فایل‌های کپی‌شده از اکسپلورر، به‌صورت لیست مسیرها ذخیره می‌شود.",
  "Global hotkey": "میانبر سراسری",
  "A shortcut needs Ctrl or Alt. Press Escape while recording to keep the current one.":
    "میانبر باید Ctrl یا Alt داشته باشد. هنگام ثبت، Escape را بزنید تا میانبر فعلی بماند.",
  "Quick search shortcut": "میانبر جست‌وجوی سریع",
  "Opens the quick search window from any application.":
    "پنجرهٔ جست‌وجوی سریع را از هر برنامه‌ای باز می‌کند.",
  "Press keys…": "کلیدها را بزنید…",
  Recording: "در حال ثبت",
  Cancel: "لغو",
  Change: "تغییر",
  "History and retention": "تاریخچه و نگهداری",
  "Pinned and favorite items are never removed by the age limit, the item limit or the storage limit.":
    "موارد سنجاق‌شده و محبوب هرگز با محدودیت زمان، تعداد یا فضا حذف نمی‌شوند.",
  "Keep history for": "نگه‌داشتن تاریخچه برای",
  "Older unpinned, non-favorite entries are removed immediately and again at startup.":
    "موارد قدیمی‌ترِ غیرسنجاق‌شده و غیرمحبوب همان لحظه و دوباره در اجرای بعدی حذف می‌شوند.",
  Forever: "همیشه",
  "1 day": "۱ روز",
  "7 days": "۷ روز",
  "30 days": "۳۰ روز",
  "90 days": "۹۰ روز",
  "1 year": "۱ سال",
  "Maximum items": "حداکثر موارد",
  "Unpinned, non-favorite entries beyond this number are dropped, oldest first. Between 100 and 200,000.":
    "موارد غیرسنجاق‌شده و غیرمحبوب بیش از این تعداد، از قدیمی‌ترین حذف می‌شوند. بین ۱۰۰ تا ۲۰۰٬۰۰۰.",
  "Passing the limit removes the oldest unpinned, non-favorite entries and their images until there is room again.":
    "با عبور از حد، قدیمی‌ترین موارد غیرسنجاق‌شده و غیرمحبوب و تصاویرشان حذف می‌شوند تا فضا باز شود.",
  "Storage limit": "محدودیت فضا",
  "Space the database, images and archived files may use together.":
    "فضایی که پایگاه‌داده، تصاویر و فایل‌های آرشیوی با هم می‌توانند استفاده کنند.",
  "Used on this device": "مصرف‌شده روی این دستگاه",
  "{a} of {b}": "{a} از {b}",
  "Reading usage…": "خواندن مصرف…",
  "Storage used": "فضای مصرف‌شده",
  "{n} items, {b} of images": "{n} مورد، {b} تصویر",
  "Usage appears once the database responds.": "مصرف پس از پاسخ پایگاه‌داده نمایش داده می‌شود.",
  Window: "پنجره",
  "When I close the window": "وقتی پنجره را می‌بندم",
  "Minimising keeps the app watching the clipboard from the tray.":
    "کوچک کردن، برنامه را در سینی نگه می‌دارد تا کلیپ‌بورد را بپاید.",
  "Close button behaviour": "رفتار دکمهٔ بستن",
  "Minimise to tray": "کوچک شدن به سینی",
  "Quit completely": "بستن کامل",
  "Start minimised": "شروع کوچک‌شده",
  "Launch in the tray without opening the main window.":
    "اجرا در سینی بدون باز کردن پنجرهٔ اصلی.",
  "Quick window follows the cursor": "پنجرهٔ سریع دنبال نشانگر",
  "Open the quick search beside the pointer instead of the screen centre.":
    "جست‌وجوی سریع را کنار نشانگر باز کن، نه وسط صفحه.",
  "Archived copies are only made while this is on. Folders and files above the size limit are skipped.":
    "کپی آرشیوی فقط وقتی روشن باشد ساخته می‌شود. پوشه‌ها و فایل‌های بزرگ‌تر از حد رد می‌شوند.",
  "Archive copied files": "آرشیو فایل‌های کپی‌شده",
  "Keep a copy of each copied file so the history entry survives a move or delete.":
    "از هر فایل کپی‌شده نسخه‌ای نگه دار تا تاریخچه با جابه‌جایی یا حذف از بین نرود.",
  "Largest file to archive": "بزرگ‌ترین فایل برای آرشیو",
  "Bigger files stay in the history as paths only, without an archived copy.":
    "فایل‌های بزرگ‌تر فقط به‌صورت مسیر در تاریخچه می‌مانند، بدون کپی آرشیوی.",
  About: "درباره",
  Version: "نسخه",
  Platform: "پلتفرم",
  "Data folder": "پوشهٔ داده",
  "Not loaded": "بارگذاری نشده",
  "Open data folder": "باز کردن پوشهٔ داده",
  "Open database folder": "باز کردن پوشهٔ پایگاه‌داده",
  "Both open Windows Explorer. The database button selects clipfind.db in its folder.":
    "هر دو ویندوز اکسپلورر را باز می‌کنند. دکمهٔ پایگاه‌داده فایل clipfind.db را انتخاب می‌کند.",
  "Check for updates": "بررسی به‌روزرسانی",
  "Updates are checked only when you click the button. Nothing downloads automatically.":
    "به‌روزرسانی فقط وقتی بررسی می‌شود که خودتان دکمه را بزنید. هیچ‌چیز به‌صورت خودکار دانلود نمی‌شود.",
  "You are on the latest version": "شما آخرین نسخه را دارید",
  "Version {latest} is available": "نسخه {latest} در دسترس است",
  "Open the download page in your browser?": "صفحه دانلود در مرورگر باز شود؟",
  "Open download page": "باز کردن صفحه دانلود",
  "Could not check for updates": "بررسی آپدیت انجام نشد",
  "Internet connection is required for this check.": "برای این بررسی، اینترنت لازم است.",
  "Loading…": "در حال بارگذاری…",
  "Shortcut updated": "میانبر به‌روزرسانی شد",
  "Shortcut error: {message}": "خطای میانبر: {message}",
  "Could not save the shortcut": "ذخیرهٔ میانبر ناموفق بود",
  "Settings were not saved": "تنظیمات ذخیره نشد",
  "Could not change clipboard monitoring": "تغییر پایش کلیپ‌بورد ناموفق بود",
  "Could not open the folder": "باز کردن پوشه ناموفق بود",
  "Theme set to {label}": "تم روی «{label}» تنظیم شد",
  "Reduce motion on": "کاهش انیمیشن روشن شد",
  "Reduce motion off": "کاهش انیمیشن خاموش شد",
  "History retention updated": "نگه‌داری تاریخچه به‌روزرسانی شد",
  "Item limit set to {n}": "حد موارد روی {n} تنظیم شد",
  "Storage limit updated": "محدودیت فضا به‌روزرسانی شد",
  "Close button will minimise to the tray": "دکمهٔ بستن به سینی کوچک می‌کند",
  "Close button will quit CLIPFIND": "دکمهٔ بستن CLIPFIND را می‌بندد",
  "Startup in tray on": "شروع در سینی روشن شد",
  "Startup window on": "شروع با پنجره روشن شد",
  "Quick window stays centred": "پنجرهٔ سریع وسط می‌ماند",
  "File archiving on": "آرشیو فایل روشن شد",
  "File archiving off": "آرشیو فایل خاموش شد",
  "Archive size limit set to {n} MB": "حد حجم آرشیو روی {n} مگابایت تنظیم شد",
  "At least one content type must stay enabled": "حداقل یک نوع محتوا باید فعال بماند",
  "{title} capture enabled": "ضبط {title} فعال شد",
  "{title} capture paused": "ضبط {title} متوقف شد",
  "Clipboard": "کلیپ‌بورد",
  "Clipboard monitoring": "پایش کلیپ‌بورد",
  "Record every new copy while CLIPFIND runs in the background.":
    "هر کپی جدید را تا وقتی CLIPFIND در پس‌زمینه اجراست ثبت کن.",
  "Last error: {message}": "آخرین خطا: {message}",
  "Capture {title}": "ضبط {title}",
  "MB": "مگابایت",
  "Applies to the whole interface, right to left for Persian.":
    "کل رابط را تغییر می‌دهد؛ فارسی راست‌به‌چپ نمایش داده می‌شود.",

  // ── privacy & storage ────────────────────────────────────────────────────
  "Everything stays on this device.": "همه‌چیز روی همین دستگاه می‌ماند.",
  "Your history never leaves this PC": "تاریخچهٔ شما هرگز از این رایانه خارج نمی‌شود",
  "CLIPFIND has no server to talk to. The database, the images and the backups sit in a folder you own and can delete at any time.":
    "CLIPFIND هیچ سروری ندارد. پایگاه‌داده، تصاویر و پشتیبان‌ها در پوشه‌ای هستند که مالک آن شمایید و هر زمان می‌توانید حذفش کنید.",
  "100% offline": "۱۰۰٪ آفلاین",
  "The app makes no network requests, so nothing can be uploaded.":
    "برنامه هیچ درخواست شبکه‌ای نمی‌فرستد، پس چیزی آپلود نمی‌شود.",
  "No account": "بدون حساب کاربری",
  "There is no sign-in, no license server and no sync.":
    "ورود، سرور لایسنس و همگام‌سازی وجود ندارد.",
  "No telemetry or analytics": "بدون تله‌متری یا تحلیل",
  "Usage is never measured, collected or sent anywhere.":
    "استفاده هرگز اندازه‌گیری، جمع‌آوری یا ارسال نمی‌شود.",
  "Local SQLite database": "پایگاه‌دادهٔ SQLite محلی",
  "Every clip is a row in clipfind.db inside your user data folder.":
    "هر کلیپ یک ردیف در clipfind.db داخل پوشهٔ دادهٔ کاربر است.",
  "Local media folder": "پوشهٔ رسانهٔ محلی",
  "Images are written as PNG files beside the database, never in the cloud.":
    "تصاویر به‌صورت PNG کنار پایگاه‌داده ذخیره می‌شوند، نه در ابر.",
  "Storage breakdown": "تفکیک فضا",
  "{n} clips stored": "{n} کلیپ ذخیره شده",
  Database: "پایگاه‌داده",
  "Images and media": "تصاویر و رسانه",
  "Archived files": "فایل‌های آرشیوی",
  Backups: "پشتیبان‌ها",
  Total: "مجموع",
  "{a} free on this drive. Backups and archived files count toward the total.":
    "{a} فضای آزاد روی این درایو. پشتیبان‌ها و فایل‌های آرشیوی در مجموع حساب می‌شوند.",
  "Data location": "محل داده",
  "Copy path": "کپی مسیر",
  "Open folder": "باز کردن پوشه",
  "clipfind.db, media, archive and backups live in this folder. Deleting it removes every clip, image and backup.":
    "clipfind.db، media، archive و backups در این پوشه‌اند. حذف آن همهٔ کلیپ‌ها، تصاویر و پشتیبان‌ها را پاک می‌کند.",
  "Clean-up": "پاک‌سازی",
  "Delete items older than": "حذف موارد قدیمی‌تر از",
  Maintenance: "نگهداری",
  "Reclaim orphaned files and refresh the search index.": "فایلهای بیصاحب را بازپس بگیر و ایندکس جستوجو را تازه کن.",
  "Clean orphaned files": "پاکسازی فایلهای بیصاحب",
  "Clean-up finished": "پاکسازی تمام شد",
  "{a} reclaimed": "{a} بازپس گرفته شد",
  "Clean-up failed": "پاکسازی ناموفق بود",
  "Rebuild search index": "بازسازی ایندکس جستوجو",
  "Search index rebuilt": "ایندکس جستوجو بازسازی شد",
  "Could not rebuild the search index": "بازسازی ایندکس جستوجو ناموفق بود",
  "Restore from file…": "بازیابی از فایل…",
  "Restore this backup file?": "این فایل پشتیبان بازگردانی شود؟",
  "The current clip history will be replaced with the contents of the selected .zip. This cannot be undone.":
    "تاریخچهٔ فعلی با محتوای فایل .zip انتخابشده جایگزین میشود. بازگشتی ندارد.",
  "Could not open the file picker": "باز کردن انتخابگر فایل ناموفق بود",
  "Unpinned, non-favorite clips only. Their images are removed with them.":
    "فقط کلیپ‌های غیرسنجاق‌شده و غیرمحبوب. تصاویرشان هم با آن‌ها حذف می‌شوند.",
  "Delete old items": "حذف موارد قدیمی",
  "Clear entire history": "پاک کردن کل تاریخچه",
  "Start again from an empty history. Pinned items can be kept.":
    "از تاریخچهٔ خالی شروع کنید. می‌توان موارد سنجاق‌شده را نگه داشت.",
  "Create backup": "ساخت پشتیبان",
  "Reading the backups folder…": "خواندن پوشهٔ پشتیبان‌ها…",
  "Reading storage details…": "خواندن جزئیات فضا…",
  "Could not read the backups folder": "خواندن پوشهٔ پشتیبان‌ها ناموفق بود",
  "{n} items, {a}": "{n} مورد، {a}",
  "1 item, {a}, created {d}": "۱ مورد، {a}، ساخته‌شده {d}",
  "{n} days": "{n} روز",
  "Archive": "آرشیو",
  "Could not load more images": "بارگذاری تصاویر بیشتر ناموفق بود",
  "Image removed": "تصویر حذف شد",
  "Open {label}": "باز کردن {label}",
  "Copied once": "یک بار کپی شده",
  "No backups yet": "هنوز پشتیبانی نیست",
  "Create a backup before a clean-up or a Windows reinstall. The .zip stays in the backups folder until you delete it.":
    "قبل از پاک‌سازی یا نصب دوبارهٔ ویندوز یک پشتیبان بسازید. فایل .zip تا وقتی حذفش نکنید در پوشهٔ پشتیبان‌ها می‌ماند.",
  "Open backups folder": "باز کردن پوشهٔ پشتیبان‌ها",
  "Delete old items?": "موارد قدیمی حذف شوند؟",
  "Every unpinned, non-favorite clip older than {n} days will be removed from this device, together with its images. This cannot be undone.":
    "هر کلیپ غیرسنجاق‌شده و غیرمحبوب قدیمی‌تر از {n} روز همراه تصاویرش از این دستگاه حذف می‌شود. بازگشتی ندارد.",
  "Delete items": "حذف موارد",
  "Keep them": "نگه‌شان دار",
  "Clear entire history?": "کل تاریخچه پاک شود؟",
  "Every clip in the history will be removed from this device. This cannot be undone.":
    "همهٔ کلیپ‌های تاریخچه از این دستگاه حذف می‌شوند. بازگشتی ندارد.",
  "Keep pinned and favorite items": "نگه‌داشتن موارد سنجاق‌شده و محبوب",
  "Pinned and favorite clips stay in the history after the reset.":
    "کلیپ‌های سنجاق‌شده و محبوب پس از بازنشانی در تاریخچه می‌مانند.",
  "Restore this backup?": "این پشتیبان بازگردانی شود؟",
  "The current clip history will be replaced with the contents of the backup. This cannot be undone.":
    "تاریخچهٔ فعلی با محتوای پشتیبان جایگزین می‌شود. بازگشتی ندارد.",
  "Replace history": "جایگزینی تاریخچه",
  "Delete this backup?": "این پشتیبان حذف شود؟",
  "The .zip file will be removed from the backups folder. The clip history itself is not affected.":
    "فایل .zip از پوشهٔ پشتیبان‌ها حذف می‌شود. تاریخچهٔ کلیپ‌ها دست‌نخورده می‌ماند.",
  "Delete backup": "حذف پشتیبان",
  "Data folder path copied": "مسیر پوشهٔ داده کپی شد",
  "Could not copy the path": "کپی مسیر ناموفق بود",
  "Could not open the data folder": "باز کردن پوشهٔ داده ناموفق بود",
  "Could not open the backups folder": "باز کردن پوشهٔ پشتیبان‌ها ناموفق بود",
  "Backup created": "پشتیبان ساخته شد",
  "Could not create a backup": "ساخت پشتیبان ناموفق بود",
  "No items were that old": "موردی قدیمی‌تر از این نبود",
  "{n} old items deleted": "{n} مورد قدیمی حذف شد",
  "{a} freed": "{a} آزاد شد",
  "Could not delete old items": "حذف موارد قدیمی ناموفق بود",
  "Backup restored": "پشتیبان بازگردانی شد",
  "{n} items and {m} images recovered": "{n} مورد و {m} تصویر بازیابی شد",
  "Could not restore the backup": "بازگردانی پشتیبان ناموفق بود",
  "Backup deleted": "پشتیبان حذف شد",
  "Could not delete the backup": "حذف پشتیبان ناموفق بود",
  "{n} items, {a}, created {d}": "{n} مورد، {a}، ساخته‌شده {d}",
  "{a}, created {d}": "{a}، ساخته‌شده {d}",

  // ── media library ────────────────────────────────────────────────────────
  "1 image": "۱ تصویر",
  "{n} images": "{n} تصویر",
  "Loading images…": "بارگذاری تصاویر…",
  "0 images": "۰ تصویر",
  Newest: "جدیدترین",
  Oldest: "قدیمی‌ترین",
  Largest: "بزرگ‌ترین",
  "Sort images": "ترتیب تصاویر",
  "Refresh images": "تازه‌سازی تصاویر",
  "No images yet": "هنوز تصویری نیست",
  "Copy an image and CLIPFIND will keep it here, ready to paste again.":
    "یک تصویر کپی کنید تا CLIPFIND اینجا نگهش دارد، آماده برای چسباندن دوباره.",
  "Load more": "بیشتر",
  "{a} of {b} shown": "{a} از {b} نمایش",
  "Could not copy image": "کپی تصویر ناموفق بود",
  "The image file could not be located": "فایل تصویر پیدا نشد",
  "Could not open the media folder": "باز کردن پوشهٔ رسانه ناموفق بود",
  "Image deleted": "تصویر حذف شد",
  "Could not delete the image": "حذف تصویر ناموفق بود",
  "Delete this image?": "این تصویر حذف شود؟",
  "The image is removed from the library and its file is deleted from disk. This cannot be undone.":
    "تصویر از کتابخانه حذف و فایلش از دیسک پاک می‌شود. بازگشتی ندارد.",
  "Copy image": "کپی تصویر",
  "Show in folder": "نمایش در پوشه",
  "This image could not be displayed.": "این تصویر نمایش داده نشد.",
  "Images could not be loaded": "بارگذاری تصاویر ناموفق بود",
  "Try again": "تلاش دوباره",
  "Unknown size": "اندازهٔ نامشخص",
};

function readLocale(): Locale {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "fa" || stored === "en") return stored;
  } catch {
    /* localStorage may be unavailable under a hardened webview */
  }
  return "en";
}

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggle: () => void;
}

export const useLocaleStore = create<LocaleState>((set, get) => ({
  locale: readLocale(),
  setLocale: (locale) => {
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      /* ignore */
    }
    set({ locale });
    // Mirror into the database so native surfaces (tray, window titles) can
    // follow the same language.
    void api.updateSettings({ language: locale }).catch(() => undefined);
  },
  toggle: () => get().setLocale(get().locale === "fa" ? "en" : "fa"),
}));

export function getLocale(): Locale {
  return useLocaleStore.getState().locale;
}

export function isRtl(locale: Locale = getLocale()): boolean {
  return locale === "fa";
}

/** Re-reads the persisted locale; the quick window shares localStorage but not the store. */
export function refreshLocaleFromStorage(): void {
  const stored = readLocale();
  const { locale, setLocale } = useLocaleStore.getState();
  if (stored !== locale) setLocale(stored);
}

/** Translate an English source string into the active locale. */
export function tr(source: string, vars?: Record<string, string | number>): string {
  const locale = getLocale();
  let out = locale === "fa" ? (FA[source] ?? source) : source;
  if (vars) {
    for (const [key, value] of Object.entries(vars)) {
      out = out.split(`{${key}}`).join(String(value));
    }
  }
  return out;
}

/** Subscribe a component to the active locale and get the translator back. */
export function useTr(): typeof tr {
  useLocaleStore((state) => state.locale);
  return tr;
}

let installed = false;

/** Applies `lang` + `dir` to <html> and keeps it in sync with the store. */
export function installLocaleSync(): void {
  if (installed) return;
  installed = true;
  const apply = (locale: Locale) => {
    const root = document.documentElement;
    root.lang = locale === "fa" ? "fa" : "en";
    root.dir = locale === "fa" ? "rtl" : "ltr";
  };
  apply(useLocaleStore.getState().locale);
  useLocaleStore.subscribe((state) => apply(state.locale));
}
