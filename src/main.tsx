import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// يجعل التطبيق يعمل دون اتصال: يحفظ هيكل التطبيق ونص القرآن وصوت التلاوة محليًا.
// لا يُسجَّل إلا في نسخة الإنتاج حتى لا يتعارض مع خادم التطوير.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // المتصفح قد يمنع Service Worker (وضع التصفح الخاص أو WebView) — نتجاهل الخطأ.
    });
  });
}
