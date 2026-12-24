// Nạp một thư viện dạng <script> cổ điển (UMD) đúng một lần, khi cần mới tải.

const loading = new Map();

export function loadScript(src) {
  if (!loading.has(src)) {
    loading.set(src, new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        loading.delete(src);
        reject(new Error(`Không tải được ${src}`));
      };
      document.head.appendChild(script);
    }));
  }
  return loading.get(src);
}
