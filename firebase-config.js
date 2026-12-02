// Firebase 設定檔。尚未設定時保持 null，網頁會以「開放模式」運作（不需登入，自選存在本機瀏覽器）。
// 要啟用多人帳號登入：到 Firebase 主控台 → 專案設定 → 你的應用程式 → SDK 設定，
// 把 firebaseConfig 的內容貼成下面這樣（取代 null）：
//
// window.FIREBASE_CONFIG = {
//   apiKey: "AIza...",
//   authDomain: "你的專案.firebaseapp.com",
//   projectId: "你的專案",
//   appId: "1:123456789:web:abcdef"
// };
window.FIREBASE_CONFIG = null;
